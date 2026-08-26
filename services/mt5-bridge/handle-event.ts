import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import type {
  FullClosePayload,
  Mt5WebhookPayload,
  ModifyPayload,
  OpenPayload,
  PartialClosePayload,
} from "@/lib/validations/mt5-webhook";

export type HandleResult = {
  status: 200 | 404 | 500;
  body: { ok: boolean; detail?: string; error?: string };
};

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
    .select("id")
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
      return handleOpen(supabase, strategy.id, payload);
    case "modify":
      return handleModify(supabase, strategy.id, payload);
    case "partial_close":
      return handleClose(supabase, strategy.id, payload, "partial_close");
    case "full_close":
      return handleClose(supabase, strategy.id, payload, "full_close");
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
  strategyId: string,
  payload: OpenPayload
): Promise<HandleResult> {
  const { data: inserted, error: insertError } = await supabase
    .from("signals")
    .insert({
      strategy_id: strategyId,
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

  if (insertError) {
    if (insertError.code !== UNIQUE_VIOLATION) {
      return { status: 500, body: { ok: false, error: insertError.message } };
    }
    // Reintento del EA: la señal ya existe. Se recupera su id para poder
    // asegurar (best-effort) que el trade "open" también quede logueado.
    const { data: existing, error: fetchError } = await findSignal(
      supabase,
      strategyId,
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

  return { status: 200, body: { ok: true, detail: "open aplicado" } };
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
  strategyId: string,
  payload: PartialClosePayload | FullClosePayload,
  eventType: "partial_close" | "full_close"
): Promise<HandleResult> {
  const { data: signal, error: findError } = await findSignal(
    supabase,
    strategyId,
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
      // en la curva de equity). 200 igual: el estado deseado ya está
      // aplicado, que es lo que le importa al EA.
      return { status: 200, body: { ok: true, detail: `${eventType} ya estaba aplicado (reintento)` } };
    }
    return { status: 500, body: { ok: false, error: tradeError.message } };
  }

  if (eventType === "partial_close") {
    const closedVolume = (payload as PartialClosePayload).volume;
    const remaining = Math.max(0, Number(signal.volume) - closedVolume);
    const { error: updateError } = await supabase
      .from("signals")
      .update({ volume: remaining, status: "partial", updated_at: new Date().toISOString() })
      .eq("id", signal.id);
    if (updateError) return { status: 500, body: { ok: false, error: updateError.message } };
  } else {
    const { error: updateError } = await supabase
      .from("signals")
      .update({ status: "closed", closed_at: payload.time, updated_at: new Date().toISOString() })
      .eq("id", signal.id);
    if (updateError) return { status: 500, body: { ok: false, error: updateError.message } };
  }

  // Solo se llega acá tras un INSERT realmente nuevo en `trades` (ver el
  // 23505 de arriba) -- mt5_apply_close() es seguro de llamar una única
  // vez por evento real.
  const { error: rpcError } = await supabase.rpc("mt5_apply_close", {
    p_strategy_id: strategyId,
    p_realized_profit: payload.profit,
    p_at: payload.time,
  });
  if (rpcError) {
    // La señal y el trade ya quedaron guardados -- lo que le importa al
    // EA para no reintentar. Un fallo acá degrada a "métricas
    // desactualizadas para esta estrategia", no pierde el evento de
    // trading. Se reporta 200 igual; el detail queda en logs para
    // detectarlo (ver reporte de Fase 4, Riesgos).
    return {
      status: 200,
      body: {
        ok: true,
        detail: `${eventType} aplicado; recálculo de métricas falló: ${rpcError.message}`,
      },
    };
  }

  return { status: 200, body: { ok: true, detail: `${eventType} aplicado` } };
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
