import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StatusBadge } from "@/components/shared/StatusBadge";
import { StrategyMetricsLive } from "@/components/shared/StrategyMetricsLive";
import {
  getStrategyBySlug,
  getStrategyEquityCurve,
  getStrategyRecentTrades,
} from "@/features/strategies/queries";
import { formatDateTimeShortEs, formatPrice, formatSignedCurrency } from "@/lib/utils/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const strategy = await getStrategyBySlug(slug);
  return { title: strategy ? `${strategy.name} — Quantum Signals` : "Estrategia — Quantum Signals" };
}

// Réplica de wireframes/Strategy.dc.html.
export default async function StrategyDetailPage({ params }: Props) {
  const { slug } = await params;
  const strategy = await getStrategyBySlug(slug);
  if (!strategy) notFound();

  const [equityCurve, recentTrades] = await Promise.all([
    getStrategyEquityCurve(strategy.id),
    getStrategyRecentTrades(strategy.id),
  ]);

  const isActive = strategy.status === "active";

  return (
    <>
      <div className="text-[12.5px] text-muted-foreground">
        <Link href="/strategies" className="text-primary hover:underline">
          Estrategias
        </Link>{" "}
        &nbsp;/&nbsp; {strategy.name}
      </div>

      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{strategy.name}</h1>
            <StatusBadge variant={isActive ? "active" : "paused"} />
            <span className="rounded-md border border-[var(--border-soft)] bg-popover px-[9px] py-[3px] font-mono text-xs text-muted-foreground">
              {strategy.symbol}
            </span>
            <span className="rounded-md border border-[var(--border-soft)] bg-popover px-[9px] py-[3px] font-mono text-xs text-muted-foreground">
              {strategy.timeframe}
            </span>
          </div>
          {strategy.description && (
            <p className="mt-2 max-w-[640px] text-[13.5px] leading-relaxed text-muted-foreground">
              {strategy.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2.5">
          <button
            type="button"
            className="rounded-[9px] border border-[var(--border-soft)] bg-card px-4 py-[9px] text-[13px] font-semibold"
          >
            Compartir
          </button>
          <button
            type="button"
            className="rounded-[9px] bg-primary px-4 py-[9px] text-[13px] font-semibold text-primary-foreground"
          >
            Activar alertas
          </button>
        </div>
      </div>

      <StrategyMetricsLive
        strategyId={strategy.id}
        initialMetrics={strategy.metrics}
        initialEquityCurve={equityCurve}
      />

      <div className="rounded-[14px] border border-[var(--border-soft)] bg-card p-[22px]">
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold">Operaciones recientes</h2>
        </div>
        {recentTrades.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Todavía no hay operaciones registradas para esta estrategia.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {["Ticket", "Tipo", "Entrada", "Salida", "Profit", "Fecha"].map((label) => (
                    <th
                      key={label}
                      className="px-2.5 pb-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--text-faint)] first:pl-0.5"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentTrades.map((trade) => (
                  <tr key={trade.signalId} className="border-t border-[var(--border-soft)]">
                    <td className="px-2.5 py-[11px] font-mono text-[13px] first:pl-0.5">{trade.ticket}</td>
                    <td className="px-2.5 py-[11px]">
                      <StatusBadge variant={trade.type === "BUY" ? "buy" : "sell"} />
                    </td>
                    <td className="px-2.5 py-[11px] font-mono text-[13px]">
                      {formatPrice(trade.entry, strategy.symbol)}
                    </td>
                    <td className="px-2.5 py-[11px] font-mono text-[13px]">
                      {trade.exitPrice !== null ? formatPrice(trade.exitPrice, strategy.symbol) : "—"}
                    </td>
                    <td
                      className={
                        "px-2.5 py-[11px] font-mono text-[13px] " +
                        (trade.profit === null
                          ? "text-muted-foreground"
                          : trade.profit >= 0
                            ? "text-success"
                            : "text-destructive")
                      }
                    >
                      {trade.profit !== null ? formatSignedCurrency(trade.profit) : "Abierta"}
                    </td>
                    <td className="px-2.5 py-[11px] font-mono text-[13px]">
                      {formatDateTimeShortEs(trade.occurredAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
