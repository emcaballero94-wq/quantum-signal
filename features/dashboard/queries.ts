import { createClient } from "@/lib/supabase/server";
import type { DashboardKpis, SignalWithStrategy, StrategyCardData } from "@/types/domain";

const SPARKLINE_POINTS = 14;

/**
 * KPIs agregados del Dashboard. No existe una tabla "kpis del dashboard":
 * son un rollup liviano sobre strategy_equity_snapshots / strategy_metrics
 * / signals (decisión 06 de Fase 1 — las métricas caras ya vienen
 * cacheadas por estrategia, así que este rollup es O(estrategias), no
 * O(trades)). El punto "de ayer" se busca con >=20h de antigüedad en vez
 * de exactamente 24h, para tolerar que el snapshot diario no corra a una
 * hora exacta.
 */
export async function getDashboardKpis(): Promise<DashboardKpis> {
  const supabase = await createClient();

  const [{ data: snapshots }, { data: metrics }, { data: signals }] = await Promise.all([
    supabase
      .from("strategy_equity_snapshots")
      .select("strategy_id, equity, snapshot_at")
      .order("snapshot_at", { ascending: false }),
    supabase.from("strategy_metrics").select("strategy_id, win_rate, total_trades"),
    supabase.from("signals").select("strategy_id, status"),
  ]);

  const byStrategy = new Map<string, { latest?: number; previous?: number }>();
  const cutoff = Date.now() - 20 * 60 * 60 * 1000;
  for (const row of snapshots ?? []) {
    const entry = byStrategy.get(row.strategy_id) ?? {};
    const ts = new Date(row.snapshot_at).getTime();
    if (entry.latest === undefined) entry.latest = row.equity;
    else if (entry.previous === undefined && ts <= cutoff) entry.previous = row.equity;
    byStrategy.set(row.strategy_id, entry);
  }

  let equityTotal = 0;
  let equityYesterday = 0;
  let strategiesInGreenToday = 0;
  for (const { latest, previous } of byStrategy.values()) {
    if (latest === undefined) continue;
    equityTotal += latest;
    if (previous !== undefined) {
      equityYesterday += previous;
      if (latest > previous) strategiesInGreenToday += 1;
    }
  }
  const dailyPnl = equityTotal - equityYesterday;
  const equityChangePctToday = equityYesterday > 0 ? (dailyPnl / equityYesterday) * 100 : 0;

  const activeSignals = (signals ?? []).filter(
    (s) => s.status === "open" || s.status === "partial"
  );
  const strategiesOperating = new Set(activeSignals.map((s) => s.strategy_id));

  const totalTrades = (metrics ?? []).reduce((sum, m) => sum + (m.total_trades ?? 0), 0);
  const weightedWinRate = (metrics ?? []).reduce(
    (sum, m) => sum + (m.win_rate ?? 0) * (m.total_trades ?? 0),
    0
  );
  const aggregateWinRate = totalTrades > 0 ? weightedWinRate / totalTrades : 0;

  return {
    equityTotal,
    equityChangePctToday,
    dailyPnl,
    strategiesInGreenToday,
    activeStrategiesCount: (metrics ?? []).length,
    activeSignalsCount: activeSignals.length,
    strategiesOperatingCount: strategiesOperating.size,
    aggregateWinRate,
  };
}

/** Las N señales activas (open/partial) más recientes — sección "Señales
 * activas" del Dashboard. */
export async function getActiveSignalsPreview(limit = 3): Promise<SignalWithStrategy[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signals")
    .select("*, strategy:strategies(id, name, slug, symbol, timeframe)")
    .in("status", ["open", "partial"])
    .order("opened_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as unknown as SignalWithStrategy[];
}

/** Las 4 estrategias con sus métricas y un sparkline reciente — se reusa
 * en el Dashboard (grilla de 4) y en /strategies (grilla completa). */
export async function getStrategiesOverview(): Promise<StrategyCardData[]> {
  const supabase = await createClient();
  const [
    { data: strategies, error: strategiesError },
    { data: metrics, error: metricsError },
    { data: snapshots, error: snapshotsError },
  ] = await Promise.all([
    supabase.from("strategies").select("*").order("name"),
    supabase.from("strategy_metrics").select("*"),
    supabase
      .from("strategy_equity_snapshots")
      .select("strategy_id, equity, snapshot_at")
      .order("snapshot_at", { ascending: true }),
  ]);
  if (strategiesError) throw strategiesError;
  if (metricsError) throw metricsError;
  if (snapshotsError) throw snapshotsError;

  const metricsByStrategy = new Map((metrics ?? []).map((m) => [m.strategy_id, m]));
  const equityByStrategy = new Map<string, number[]>();
  for (const row of snapshots ?? []) {
    const arr = equityByStrategy.get(row.strategy_id) ?? [];
    arr.push(row.equity);
    equityByStrategy.set(row.strategy_id, arr);
  }

  return (strategies ?? []).map((strategy) => {
    const series = equityByStrategy.get(strategy.id) ?? [];
    return {
      ...strategy,
      metrics: metricsByStrategy.get(strategy.id) ?? null,
      sparkline: series.slice(-SPARKLINE_POINTS),
    };
  });
}
