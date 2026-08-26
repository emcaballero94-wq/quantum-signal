"use client";

import { useStrategyMetrics } from "@/hooks/useStrategyMetrics";
import { DrawdownChart, computeDrawdownRange } from "./DrawdownChart";
import { EquityChart } from "./EquityChart";
import { PerformanceWidget } from "./PerformanceWidget";
import { formatPercent, formatSignedCurrency } from "@/lib/utils/format";
import type { EquityCurvePoint, StrategyMetricsRow } from "@/types/domain";

/** Los 5 stats + Equity Curve + Drawdown de /strategies/[slug], en vivo.
 * El resto de la página (header, descripción, operaciones recientes)
 * sigue siendo server-rendered -- ver 07-fase5-realtime.md, decisión 5,
 * para el alcance deliberado de qué sí/no se hizo en vivo en esta fase. */
export function StrategyMetricsLive({
  strategyId,
  initialMetrics,
  initialEquityCurve,
}: {
  strategyId: string;
  initialMetrics: StrategyMetricsRow | null;
  initialEquityCurve: EquityCurvePoint[];
}) {
  const { metrics, equityCurve } = useStrategyMetrics(
    strategyId,
    initialMetrics,
    initialEquityCurve
  );
  const drawdownRange = computeDrawdownRange(equityCurve);
  const maxDrawdownPct =
    metrics?.max_drawdown_pct != null ? -Math.abs(metrics.max_drawdown_pct) : drawdownRange.maxPct;

  return (
    <>
      <div className="grid grid-cols-5 gap-3.5">
        <PerformanceWidget
          size="sm"
          label="Profit Factor"
          value={metrics?.profit_factor?.toFixed(2) ?? "—"}
        />
        <PerformanceWidget
          size="sm"
          label="Win Rate"
          value={metrics?.win_rate != null ? formatPercent(metrics.win_rate, { decimals: 1 }) : "—"}
        />
        <PerformanceWidget
          size="sm"
          label="Max Drawdown"
          value={
            metrics?.max_drawdown_pct != null
              ? formatPercent(metrics.max_drawdown_pct, { decimals: 1 })
              : "—"
          }
          valueClassName="text-destructive"
        />
        <PerformanceWidget
          size="sm"
          label="Expectancy"
          value={metrics?.expectancy != null ? formatSignedCurrency(metrics.expectancy) : "—"}
          valueClassName={
            metrics?.expectancy != null && metrics.expectancy < 0 ? "text-destructive" : "text-success"
          }
        />
        <PerformanceWidget size="sm" label="Trades Totales" value={metrics?.total_trades ?? 0} />
      </div>

      <div className="grid grid-cols-[2fr_1fr] gap-3.5">
        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card p-[22px]">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="text-[14.5px] font-bold">Equity Curve</h2>
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
              <span className="size-[7px] rounded-full bg-primary" />
              Equity
            </div>
          </div>
          {equityCurve.length > 0 ? <EquityChart data={equityCurve} /> : <EmptyChartState />}
        </div>

        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card p-[22px]">
          <div className="mb-3.5">
            <h2 className="text-[14.5px] font-bold">Drawdown</h2>
          </div>
          {equityCurve.length > 0 ? (
            <>
              <DrawdownChart data={equityCurve} />
              <div className="mt-1.5 flex justify-between text-[10.5px] text-[var(--text-faint)]">
                <span>Mín. {formatPercent(drawdownRange.minPct, { decimals: 1 })}</span>
                <span>Máx. {formatPercent(maxDrawdownPct, { decimals: 1 })}</span>
              </div>
            </>
          ) : (
            <EmptyChartState />
          )}
        </div>
      </div>
    </>
  );
}

function EmptyChartState() {
  return (
    <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
      Todavía no hay historial suficiente.
    </div>
  );
}
