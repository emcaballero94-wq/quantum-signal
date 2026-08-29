import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import type {
  FullClosePayload,
  Mt5WebhookPayload,
  ModifyPayload,
  OpenPayload,
  PartialClosePayload,
} from "@/lib/validations/mt5-webhook";
import type { SignalNotificationJob } from "@/services/notifications/dispatch";

export type HandleResult = {
  status: 200 | 404 | 500;
  body: { ok: boolean; detail?: string; error?: string };
  /**
   * Presente SOLO cuando esta llamada aplicó un evento genuinamente nuevo
   * (nunca en un reintento idempotente del EA, ver el 23505 más abajo).
   * app/api/mt5/webhook/route.ts lo despacha vía after() -- este archivo
   * sigue sin importar nada de next/server a propósito (Fase 1: services/
   * libre de imports específicos del framework; ver 09-fase7-telegram.md).
   */
  notify?: SignalNotificationJob;
};

type StrategyRef = { id: string; name: string; symbol: string };

const UNIQUE_VIOLATION = "23505";

/**
 * Aplica un payload ya validado del puente MT5. Cada rama espeja un
 * desenlace del árbol de decisión de 03-flujo-mt5-bridge.md.
 *
 * Idempotencia (Fase 1, decisión 04): nunca se decide "¿ya procesé esto?"
 * con lógica de aplicación -- se intenta el INSERT y se lee el resultado.
 * Un 23505 (unique_violation) en `signals` o `trades` significa "ya está
 * aplicado", no un error real. Importante -- este es el detalle que hace
 * que la idempotencia sea real y no solo de la tabla de auditoría:
 * mt5_apply_close() (equity + métricas) SOLO se llama cuando el INSERT en
 * `trades` fue realmente nuevo. Si se llamara también en un reintento
 * duplicado, el profit se contaría dos veces en la curva de equity.
 */
export async function handleMt5Event(
  supabase: SupabaseClient<Database>,
  payload: Mt5WebhookPayload
): Promise<HandleResult> {
  const { data: strategy, error: strategyError } = await supabase
    .from("strategies")
    .select("id, name, symbol")
    .eq("name", payload.strategy)
    .maybeSingle();

  if (strategyError) {
    return { status: 500, body: { ok: false, error: "No se pudo resolver la estrategia." } };
  }
  if (!strategy) {
    return {
      status: 404,
      body: { ok: false, error: `No existe una estrategia con name = "${payload.strategy}".` },
    };
  }

  switch (payload.action) {
    case "open":
      return handleOpen(supabase, strategy, payload);
    case "modify":
      return handleModify(supabase, strategy.id, payload);
    case "partial_close":
      return handleClose(supabase, strategy, payload, "partial_close");
    case "full_close":
      return handleClose(supabase, strategy, payload, "full_close");
  }
}

async function findSignal(
  supabase: SupabaseClient<Database>,
  strategyId: string,
  positionTicket: number
) {
  return supabase
    .from("signals")
    .select("id, entry, volume")
    .eq("strategy_id", strategyId)
    .eq("mt5_position_ticket", positionTicket)
    .maybeSingle();
}

async function handleOpen(
  supabase: SupabaseClient<Database>,
  strategy: StrategyRef,
  payload: OpenPayload
): Promise<HandleResult> {
  const { data: inserted, error: insertError } = await supabase
    .from("signals")
    .insert({
      strategy_id: strategy.id,
      mt5_position_ticket: payload.position_ticket,
      type: payload.type,
      entry: payload.entry,
      sl: payload.sl,
      tp: payload.tp,
      volume: payload.volume,
      status: "open",
      opened_at: payload.time,
    })
    .select("id")
    .single();

  let signalId: string;
  // Notificar solo cuando ESTE insert fue el que creó la fila -- la rama
  // de abajo (23505) es un reintento del EA sobre una señal que ya existía
  // y ya generó su notificación la primera vez.
  const isNewSignal = !insertError;

  if (insertError) {
    if (insertError.code !== UNIQUE_VIOLATION) {
      return { status: 500, body: { ok: false, error: insertError.message } };
    }
    // Reintento del EA: la señal ya existe. Se recupera su id para poder
    // asegurar (best-effort) que el trade "open" también quede logueado.
    const { data: existing, error: fetchError } = await findSignal(
      supabase,
      strategy.id,
      payload.position_ticket
    );
    if (fetchError || !existing) {
      return { status: 500, body: { ok: false, error: "Conflicto de duplicado sin fila existente." } };
    }
    signalId = existing.id;
  } else {
    signalId = inserted.id;
  }

  const { error: tradeError } = await supabase.from("trades").insert({
    signal_id: signalId,
    event_type: "open",
    mt5_deal_ticket: payload.deal_ticket,
    price: payload.entry,
    volume: payload.volume,
    profit: null,
    raw_payload: payload,
    occurred_at: payload.time,
  });

  if (tradeError && tradeError.code !== UNIQUE_VIOLATION) {
    return { status: 500, body: { ok: false, error: tradeError.message } };
  }

  const notify: SignalNotificationJob | undefined = isNewSignal
    ? {
        kind: "open",
        signalId,
        strategyId: strategy.id,
        strategyName: strategy.name,
        symbol: strategy.symbol,
        side: payload.type,
        entry: payload.entry,
        sl: payload.sl,
        tp: payload.tp,
        volume: payload.volume,
      }
    : undefined;

  return { status: 200, body: { ok: true, detail: "open aplicado" }, notify };
}

async function handleModify(
  supabase: SupabaseClient<Database>,
  strategyId: string,
  payload: ModifyPayload
): Promise<HandleResult> {
  const { data: signal, error: findError } = await findSignal(
    supabase,
    strategyId,
    payload.position_ticket
  );
  if (findError) return { status: 500, body: { ok: false, error: findError.message } };
  if (!signal) return notFoundSignal(payload.position_ticket);

  const { error: updateError } = await supabase
    .from("signals")
    .update({ sl: payload.sl, tp: payload.tp, updated_at: new Date().toISOString() })
    .eq("id", signal.id);
  if (updateError) return { status: 500, body: { ok: false, error: updateError.message } };

  // trades.price es NOT NULL pero un modify no tiene precio de ejecución
  // (no hubo deal, MqlTradeTransaction.deal no aplica a
  // TRADE_TRANSACTION_POSITION): se guarda el entry vigente de la señal,
  // un hecho real y sin cambios en un modify -- no un valor inventado.
  // Nota de idempotencia: sin deal_ticket, este evento no queda protegido
  // por una constraint UNIQUE fuerte contra duplicados (gap aceptado, de
  // bajo impacto -- ver reporte de Fase 4, Riesgos).
  const { error: tradeError } = await supabase.from("trades").insert({
    signal_id: signal.id,
    event_type: "modify",
    mt5_deal_ticket: null,
    price: signal.entry,
    volume: null,
    profit: null,
    raw_payload: payload,
    occurred_at: payload.time,
  });
  if (tradeError) return { status: 500, body: { ok: false, error: tradeError.message } };

  return { status: 200, body: { ok: true, detail: "modify aplicado" } };
}

async function handleClose(
  supabase: SupabaseClient<Database>,
  strategy: StrategyRef,
  payload: PartialClosePayload | FullClosePayload,
  eventType: "partial_close" | "full_close"
): Promise<HandleResult> {
  const { data: signal, error: findError } = await findSignal(
    supabase,
    strategy.id,
    payload.position_ticket
  );
  if (findError) return { status: 500, body: { ok: false, error: findError.message } };
  if (!signal) return notFoundSignal(payload.position_ticket);

  const { error: tradeError } = await supabase.from("trades").insert({
    signal_id: signal.id,
    event_type: eventType,
    mt5_deal_ticket: payload.deal_ticket,
    price: payload.price,
    volume: eventType === "partial_close" ? (payload as PartialClosePayload).volume : null,
    profit: payload.profit,
    raw_payload: payload,
    occurred_at: payload.time,
  });

  if (tradeError) {
    if (tradeError.code === UNIQUE_VIOLATION) {
      // Reintento exacto de un cierre ya procesado: no se vuelve a tocar
      // `signals` ni a llamar mt5_apply_close (eso duplicaría el profit
      // en la curva de equity), y tampoco se notifica de nuevo -- ya se
      // notificó cuando este cierre se aplicó por primera vez. 200 igual:
      // el estado deseado ya está aplicado, que es lo que le importa al EA.
      return { status: 200, body: { ok: true, detail: `${eventType} ya estaba aplicado (reintento)` } };
    }
    return { status: 500, body: { ok: false, error: tradeError.message } };
  }

  let notify: SignalNotificationJob;

  if (eventType === "partial_close") {
    const closedVolume = (payload as PartialClosePayload).volume;
    const remaining = Math.max(0, Number(signal.volume) - closedVolume);
    const { error: updateError } = await supabase
      .from("signals")
      .update({ volume: remaining, status: "partial", updated_at: new Date().toISOString() })
      .eq("id", signal.id);
    if (updateError) return { status: 500, body: { ok: false, error: updateError.message } };

    notify = {
      kind: "partial_close",
      signalId: signal.id,
      strategyId: strategy.id,
      strategyName: strategy.name,
      symbol: strategy.symbol,
      closedVolume,
      remainingVolume: remaining,
      price: payload.price,
      profit: payload.profit,
    };
  } else {
    const { error: updateError } = await supabase
      .from("signals")
      .update({ status: "closed", closed_at: payload.time, updated_at: new Date().toISOString() })
      .eq("id", signal.id);
    if (updateError) return { status: 500, body: { ok: false, error: updateError.message } };

    notify = {
      kind: "full_close",
      signalId: signal.id,
      strategyId: strategy.id,
      strategyName: strategy.name,
      symbol: strategy.symbol,
      price: payload.price,
      profit: payload.profit,
    };
  }

  // Solo se llega acá tras un INSERT realmente nuevo en `trades` (ver el
  // 23505 de arriba) -- mt5_apply_close() es seguro de llamar una única
  // vez por evento real.
  const { error: rpcError } = await supabase.rpc("mt5_apply_close", {
    p_strategy_id: strategy.id,
    p_realized_profit: payload.profit,
    p_at: payload.time,
  });
  if (rpcError) {
    // La señal y el trade ya quedaron guardados -- lo que le importa al
    // EA para no reintentar. Un fallo acá degrada a "métricas
    // desactualizadas para esta estrategia", no pierde el evento de
    // trading. Se reporta 200 igual; el detail queda en logs para
    // detectarlo (ver reporte de Fase 4, Riesgos). La notificación sigue
    // saliendo -- el usuario se enteró de un cierre real, que es lo que
    // pasó, aunque las métricas cacheadas tarden en reflejarlo.
    return {
      status: 200,
      body: {
        ok: true,
        detail: `${eventType} aplicado; recálculo de métricas falló: ${rpcError.message}`,
      },
      notify,
    };
  }

  return { status: 200, body: { ok: true, detail: `${eventType} aplicado` }, notify };
}

function notFoundSignal(positionTicket: number): HandleResult {
  return {
    status: 404,
    body: {
      ok: false,
      error: `No hay signal abierta con position_ticket = ${positionTicket} para esta estrategia (¿se perdió el evento "open"?).`,
    },
  };
}
