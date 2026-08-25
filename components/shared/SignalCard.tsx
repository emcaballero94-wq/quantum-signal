import Link from "next/link";

import { cn } from "@/lib/utils";
import { formatPrice, formatSignalTimeEs, pointsBetween } from "@/lib/utils/format";
import type { SignalWithStrategy } from "@/types/domain";

function statusLabel(status: string): string {
  if (status === "open") return "Abierta";
  if (status === "partial") return "Parcial";
  return "Cerrada";
}

// Réplica del panel ".feature" de wireframes/Signal.dc.html — la señal
// destacada (la más reciente) en /signals, y el bloque principal de
// /signals/[id].
export function SignalCard({ signal }: { signal: SignalWithStrategy }) {
  const side = signal.type as "BUY" | "SELL";
  const isBuy = side === "BUY";
  const symbol = signal.strategy.symbol;

  const hasRiskReward = signal.sl !== null && signal.tp !== null;
  const riskPts = hasRiskReward ? pointsBetween(signal.entry, signal.sl!, symbol) : 0;
  const rewardPts = hasRiskReward ? pointsBetween(signal.tp!, signal.entry, symbol) : 0;
  const totalPts = riskPts + rewardPts;
  const riskPct = totalPts > 0 ? (riskPts / totalPts) * 100 : 50;
  const rewardPct = 100 - riskPct;
  const ratio = riskPts > 0 ? (rewardPts / riskPts).toFixed(1).replace(/\.0$/, "") : "—";

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[var(--border-soft)] bg-card p-[26px]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "rounded-[9px] px-4 py-2 font-heading text-[15px] font-bold tracking-[0.03em]",
              isBuy ? "bg-success/[0.14] text-success" : "bg-destructive/[0.14] text-destructive"
            )}
          >
            {side}
          </span>
          <div>
            <div className="text-[15px] font-semibold">{signal.strategy.name}</div>
            <div className="font-mono text-xs text-muted-foreground">
              {symbol} · ticket #{signal.mt5_position_ticket}
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-[7px] bg-primary/[0.14] px-[11px] py-[5px] text-[11.5px] font-bold text-primary">
          ● {statusLabel(signal.status)}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Entrada
          </span>
          <span className="font-mono text-[26px] font-medium">
            {formatPrice(signal.entry, symbol)}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Stop Loss
          </span>
          <span className="font-mono text-[26px] font-medium text-destructive">
            {formatPrice(signal.sl, symbol)}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Take Profit
          </span>
          <span className="font-mono text-[26px] font-medium text-success">
            {formatPrice(signal.tp, symbol)}
          </span>
        </div>
      </div>

      {hasRiskReward && (
        <div>
          <div className="flex h-2 overflow-hidden rounded-[5px] bg-popover">
            <div className="bg-destructive" style={{ width: `${riskPct}%` }} />
            <div className="bg-success" style={{ width: `${rewardPct}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>Riesgo {riskPts} pts</span>
            <span>Ratio 1:{ratio}</span>
            <span>Beneficio {rewardPts} pts</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-7 border-t border-[var(--border-soft)] pt-4">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Hora
          </span>
          <span className="font-mono text-[13px] font-semibold">
            {formatSignalTimeEs(signal.opened_at)}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Estrategia
          </span>
          <Link
            href={`/strategies/${signal.strategy.slug}`}
            className="text-[13px] font-semibold text-primary hover:underline"
          >
            {signal.strategy.name} →
          </Link>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Estado
          </span>
          <span className="text-[13px] font-semibold">{statusLabel(signal.status)}</span>
        </div>
      </div>
    </div>
  );
}
