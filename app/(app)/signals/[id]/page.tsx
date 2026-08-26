import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SignalDetailLive } from "@/components/shared/SignalDetailLive";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getSignalById } from "@/features/signals/queries";
import { getStrategyRecentTrades } from "@/features/strategies/queries";
import { formatDateTimeShortEs, formatPrice, formatSignedCurrency } from "@/lib/utils/format";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const signal = await getSignalById(id);
  return {
    title: signal
      ? `${signal.strategy.name} #${signal.mt5_position_ticket} — Quantum Signals`
      : "Señal — Quantum Signals",
  };
}

// No hay wireframe dedicado para /signals/[id] — Fase 1 lo lista en la
// estructura de carpetas pero Signal.dc.html solo muestra el patrón
// ".feature" embebido en la lista (ver 00-brief-original.md /
// 01-fase1-arquitectura-y-decisiones.md). Esta página reusa ese mismo
// patrón a pantalla completa vía SignalCard y agrega el historial
// reciente de la estrategia como contexto adicional.
export default async function SignalDetailPage({ params }: Props) {
  const { id } = await params;
  const signal = await getSignalById(id);
  if (!signal) notFound();

  const recentTrades = (await getStrategyRecentTrades(signal.strategy_id, 5)).filter(
    (trade) => trade.signalId !== signal.id
  );

  return (
    <>
      <div className="text-[12.5px] text-muted-foreground">
        <Link href="/signals" className="text-primary hover:underline">
          Señales
        </Link>{" "}
        &nbsp;/&nbsp; {signal.strategy.name} #{signal.mt5_position_ticket}
      </div>

      <SignalDetailLive initialSignal={signal} />

      {recentTrades.length > 0 && (
        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card p-[22px]">
          <h2 className="mb-3.5 text-[14.5px] font-bold">
            Otras operaciones recientes de {signal.strategy.name}
          </h2>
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
                    <td className="px-2.5 py-[11px] font-mono text-[13px] first:pl-0.5">
                      <Link href={`/signals/${trade.signalId}`} className="hover:underline">
                        {trade.ticket}
                      </Link>
                    </td>
                    <td className="px-2.5 py-[11px]">
                      <StatusBadge variant={trade.type === "BUY" ? "buy" : "sell"} />
                    </td>
                    <td className="px-2.5 py-[11px] font-mono text-[13px]">
                      {formatPrice(trade.entry, signal.strategy.symbol)}
                    </td>
                    <td className="px-2.5 py-[11px] font-mono text-[13px]">
                      {trade.exitPrice !== null ? formatPrice(trade.exitPrice, signal.strategy.symbol) : "—"}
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
        </div>
      )}
    </>
  );
}
