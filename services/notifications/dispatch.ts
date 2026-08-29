import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { sendTelegramMessage } from "@/lib/telegram/client";
import { formatPrice, formatSignedCurrency } from "@/lib/utils/format";

/**
 * Job de notificación armado por services/mt5-bridge/handle-event.ts (solo
 * en las ramas de evento genuinamente nuevo, nunca en un reintento
 * idempotente del EA -- ver el 23505 en ese archivo). Lleva ya resueltos
 * los datos que dispatchSignalNotification necesita para el mensaje, para
 * que este archivo no tenga que volver a golpear `strategies`/`signals`.
 *
 * `signalId` viaja en las tres variantes porque notification_log.signal_id
 * (nullable en el esquema) es más útil poblado -- deja trazar "a quién se
 * le avisó de esta señal puntual" en vez de solo "a quién se le avisó de
 * telegram alguna vez".
 */
export type SignalNotificationJob =
  | {
      kind: "open";
      signalId: string;
      strategyId: string;
      strategyName: string;
      symbol: string;
      side: "BUY" | "SELL";
      entry: number;
      sl: number | null;
      tp: number | null;
      volume: number;
    }
  | {
      kind: "partial_close";
      signalId: string;
      strategyId: string;
      strategyName: string;
      symbol: string;
      closedVolume: number;
      remainingVolume: number;
      price: number;
      profit: number;
    }
  | {
      kind: "full_close";
      signalId: string;
      strategyId: string;
      strategyName: string;
      symbol: string;
      price: number;
      profit: number;
    };

type Recipient = { userId: string; chatId: string };

/**
 * Reimplementa en JS el mismo criterio de "entitled" que ya vive en la
 * policy RLS `signals_read_if_entitled` (verificado contra la definición
 * real en Postgres, no contra la versión ilustrativa de
 * 01-fase1-arquitectura-y-decisiones.md): suscripción `active`, y o bien
 * plan `elite` (todas las estrategias) o una fila en
 * `subscription_strategies` para esta estrategia puntual.
 *
 * Decisión deliberada: NO se replica la rama `private.is_admin()` de esa
 * policy. Esa rama existe para que el Admin Panel pueda leer cualquier
 * señal con fines de soporte/supervisión -- no significa "todo admin
 * quiere que le avisen por Telegram de cada señal de cada estrategia".
 * Tratarla igual mandaría notificaciones no pedidas a cada admin en cada
 * evento de trading. Las notificaciones son para quien paga una
 * suscripción, que es el flujo que este archivo modela.
 *
 * Compone dos consultas simples (mismo estilo que features/admin/queries.ts)
 * en vez de una función RPC nueva -- no hay necesidad de SECURITY DEFINER
 * acá, el cliente ya es service-role (bypassa RLS a propósito, igual que
 * el resto del puente MT5).
 */
async function getEntitledTelegramRecipients(
  supabase: SupabaseClient<Database>,
  strategyId: string
): Promise<Recipient[]> {
  const { data: activeSubs, error: subsError } = await supabase
    .from("subscriptions")
    .select("id, user_id, plan")
    .eq("status", "active");

  if (subsError || !activeSubs || activeSubs.length === 0) return [];

  const eliteUserIds = activeSubs
    .filter((s) => s.plan === "elite")
    .map((s) => s.user_id);

  const scopedCandidates = activeSubs.filter((s) => s.plan !== "elite");
  let scopedUserIds: string[] = [];

  if (scopedCandidates.length > 0) {
    const { data: scoped, error: scopedError } = await supabase
      .from("subscription_strategies")
      .select("subscription_id")
      .eq("strategy_id", strategyId)
      .in(
        "subscription_id",
        scopedCandidates.map((s) => s.id)
      );

    if (scopedError) return [];

    const scopedSubIds = new Set((scoped ?? []).map((row) => row.subscription_id));
    scopedUserIds = scopedCandidates
      .filter((s) => scopedSubIds.has(s.id))
      .map((s) => s.user_id);
  }

  const entitledUserIds = Array.from(new Set([...eliteUserIds, ...scopedUserIds]));
  if (entitledUserIds.length === 0) return [];

  // Solo quienes ya vincularon Telegram (profiles.telegram_chat_id, Fase 2
  // / services/telegram/link-account.ts). ".not(col, 'is', null)" es la
  // forma documentada de PostgREST/supabase-js para IS NOT NULL.
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, telegram_chat_id")
    .in("id", entitledUserIds)
    .not("telegram_chat_id", "is", null);

  if (profilesError || !profiles) return [];

  return profiles
    .filter(
      (p): p is { id: string; telegram_chat_id: string } => p.telegram_chat_id !== null
    )
    .map((p) => ({ userId: p.id, chatId: p.telegram_chat_id }));
}

/**
 * Formatea el mensaje de texto plano (sin parse_mode, ver lib/telegram/client.ts)
 * para cada tipo de evento. Reusa formatPrice/formatSignedCurrency de
 * lib/utils/format.ts -- mismo formato de precio/moneda que ya se ve en el
 * Dashboard/Estrategias/Señales, no una convención nueva solo para Telegram.
 *
 * Un emoji líder por tipo de evento (📈 abre / 📊 cierre parcial / ✅ cierre
 * total) es la única concesión de "formato": con parse_mode deliberadamente
 * fuera de alcance (ver client.ts) no hay negrita/encabezados disponibles,
 * y es el patrón estándar de bots de Telegram para permitir triage visual
 * instantáneo en la lista de chats sin abrir el mensaje.
 */
function buildMessage(job: SignalNotificationJob): string {
  switch (job.kind) {
    case "open": {
      const sideLabel = job.side === "BUY" ? "COMPRA" : "VENTA";
      const lines = [
        `📈 ${job.strategyName} — nueva señal (${sideLabel})`,
        `Símbolo: ${job.symbol}`,
        `Entrada: ${formatPrice(job.entry, job.symbol)}`,
      ];
      if (job.sl !== null) lines.push(`SL: ${formatPrice(job.sl, job.symbol)}`);
      if (job.tp !== null) lines.push(`TP: ${formatPrice(job.tp, job.symbol)}`);
      lines.push(`Volumen: ${job.volume.toFixed(2)} lotes`);
      return lines.join("\n");
    }
    case "partial_close":
      return [
        `📊 ${job.strategyName} — cierre parcial`,
        `Símbolo: ${job.symbol}`,
        `Precio: ${formatPrice(job.price, job.symbol)}`,
        `Volumen cerrado: ${job.closedVolume.toFixed(2)} lotes (resta ${job.remainingVolume.toFixed(2)})`,
        `Resultado: ${formatSignedCurrency(job.profit)}`,
      ].join("\n");
    case "full_close":
      return [
        `✅ ${job.strategyName} — señal cerrada`,
        `Símbolo: ${job.symbol}`,
        `Precio: ${formatPrice(job.price, job.symbol)}`,
        `Resultado: ${formatSignedCurrency(job.profit)}`,
      ].join("\n");
  }
}

/**
 * Punto de entrada llamado desde app/api/mt5/webhook/route.ts dentro de un
 * after() (Fase 1, decisión 07: nunca bloquea la respuesta 200 al EA). No
 * lanza excepción -- un fallo de notificación es un problema de "alguien no
 * se enteró a tiempo por Telegram", nunca debe volver a tocar el estado de
 * `signals`/`trades` que el webhook ya confirmó.
 *
 * Promise.all para enviar en paralelo a todos los destinatarios: al volumen
 * actual (0 usuarios reales) está lejísimos del límite de broadcast de
 * Telegram (~30 msg/seg, ver lib/telegram/client.ts); revisar si el número
 * de suscriptores por estrategia crece mucho (mismo criterio que el techo
 * de "revisitar en Fase 9" ya usado para Realtime).
 */
export async function dispatchSignalNotification(
  supabase: SupabaseClient<Database>,
  job: SignalNotificationJob
): Promise<void> {
  try {
    const recipients = await getEntitledTelegramRecipients(supabase, job.strategyId);
    if (recipients.length === 0) return;

    const text = buildMessage(job);

    await Promise.all(
      recipients.map(async (recipient) => {
        const result = await sendTelegramMessage(recipient.chatId, text);

        if (!result.ok) {
          console.error(
            `[notifications] Telegram a user_id=${recipient.userId} falló: ${result.error}`
          );
        }

        const { error: logError } = await supabase.from("notification_log").insert({
          user_id: recipient.userId,
          signal_id: job.signalId,
          channel: "telegram",
          status: result.ok ? "sent" : "failed",
        });
        if (logError) {
          console.error(
            `[notifications] no se pudo escribir notification_log para user_id=${recipient.userId}: ${logError.message}`
          );
        }
      })
    );
  } catch (error) {
    // Red/caída de fetch no atrapada por sendTelegramMessage (ese ya
    // atrapa su propio try/catch) -- defensa final para que after() nunca
    // deje una excepción sin manejar en el runtime de Next.js.
    console.error(
      "[notifications] dispatchSignalNotification falló de forma inesperada:",
      error instanceof Error ? error.message : error
    );
  }
}
