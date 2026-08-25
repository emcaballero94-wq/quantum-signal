import Link from "next/link";

import { cn } from "@/lib/utils";
import { formatPercent } from "@/lib/utils/format";
import { buildSparklinePoints } from "@/lib/utils/sparkline";
import { StrategyStatusDot } from "./StatusBadge";
import type { StrategyCardData } from "@/types/domain";

// Réplica de .strat-card (wireframes/Main.dc.html): usada tanto en el
// Dashboard (grilla de 4) como en /strategies (grilla completa).
export function StrategyCard({ strategy }: { strategy: StrategyCardData }) {
  const isPaused = strategy.status !== "active";
  const points = buildSparklinePoints(strategy.sparkline);
  const m = strategy.metrics;

  return (
    <Link
      href={`/strategies/${strategy.slug}`}
      className={cn(
        "flex flex-col gap-3.5 rounded-[14px] border border-[var(--border-soft)] bg-card p-[18px] transition-colors hover:border-[var(--border)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        isPaused && "opacity-60"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{strategy.name}</div>
          <div className="mt-0.5 text-[11.5px] text-muted-foreground">
            {strategy.symbol} · {strategy.timeframe}
          </div>
        </div>
        <StrategyStatusDot
          status={strategy.status as "active" | "paused" | "stopped"}
        />
      </div>

      <svg
        className="h-11 w-full"
        viewBox="0 0 220 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polyline
          points={points}
          fill="none"
          stroke={isPaused ? "var(--text-faint)" : "var(--success)"}
          strokeWidth={1.6}
        />
      </svg>

      <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-soft)] pt-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.05em] text-[var(--text-faint)]">
            Profit F.
          </span>
          <span className="font-mono text-[13px] font-medium">
            {m?.profit_factor?.toFixed(2) ?? "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.05em] text-[var(--text-faint)]">
            Win Rate
          </span>
          <span className="font-mono text-[13px] font-medium">
            {m?.win_rate != null ? formatPercent(m.win_rate, { decimals: 0 }) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.05em] text-[var(--text-faint)]">
            Drawdown
          </span>
          <span className="font-mono text-[13px] font-medium text-destructive">
            {m?.max_drawdown_pct != null
              ? formatPercent(m.max_drawdown_pct, { decimals: 1 })
              : "—"}
          </span>
        </div>
      </div>
    </Link>
  );
}
