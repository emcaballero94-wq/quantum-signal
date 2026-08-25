import { createClient } from "@/lib/supabase/server";
import type {
  EquityCurvePoint,
  SignalSide,
  StrategyRecentTrade,
  StrategyWithMetrics,
} from "@/types/domain";

export async function getStrategyBySlug(
  slug: string
): Promise<StrategyWithMetrics | null> {
  const supabase = await createClient();
  const { data: strategy, error } = await supabase
    .from("strategies")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!strategy) return null;

  const { data: metrics } = await supabase
    .from("strategy_metrics")
    .select("*")
    .eq("strategy_id", strategy.id)
    .maybeSingle();

  return { ...strategy, metrics: metrics ?? null };
}

export async function getStrategyEquityCurve(
  strategyId: string
): Promise<EquityCurvePoint[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strategy_equity_snapshots")
    .select("equity, drawdown_pct, snapshot_at")
    .eq("strategy_id", strategyId)
    .order("snapshot_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((row) => ({
    date: row.snapshot_at,
    equity: row.equity,
    drawdownPct: row.drawdown_pct,
  }));
}

/**
 * Últimas N señales de la estrategia, con precio de salida y profit
 * tomados del evento full_close en trades. signals no guarda un precio de
 * salida propio — a propósito: signals es el estado de la posición,
 * trades es el historial inmutable de eventos (decisiones 02/03 de
 * Fase 1) — así que el "Salida"/"Profit" de la tabla "Operaciones
 * recientes" sale de ahí.
 */
export async function getStrategyRecentTrades(
  strategyId: string,
  limit = 6
): Promise<StrategyRecentTrade[]> {
  const supabase = await createClient();
  const { data: signals, error } = await supabase
    .from("signals")
    .select("id, mt5_position_ticket, type, entry, status, opened_at, closed_at")
    .eq("strategy_id", strategyId)
    .order("opened_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  if (!signals || signals.length === 0) return [];

  const { data: closes } = await supabase
    .from("trades")
    .select("signal_id, price, profit")
    .eq("event_type", "full_close")
    .in("signal_id", signals.map((s) => s.id));

  const closeBySignal = new Map((closes ?? []).map((c) => [c.signal_id, c]));

  return signals.map((s) => {
    const close = closeBySignal.get(s.id);
    return {
      signalId: s.id,
      ticket: s.mt5_position_ticket,
      type: s.type as SignalSide,
      entry: s.entry,
      exitPrice: close?.price ?? null,
      profit: close?.profit ?? null,
      status: s.status as StrategyRecentTrade["status"],
      occurredAt: s.closed_at ?? s.opened_at,
    };
  });
}
