import type { Metadata } from "next";
import Link from "next/link";

import { PerformanceWidget } from "@/components/shared/PerformanceWidget";
import { SignalListHeader, SignalRow } from "@/components/shared/SignalRow";
import { StrategyCard } from "@/components/shared/StrategyCard";
import {
  getActiveSignalsPreview,
  getDashboardKpis,
  getStrategiesOverview,
} from "@/features/dashboard/queries";
import {
  capitalize,
  formatCurrency,
  formatPercent,
  formatSignedCurrency,
  formatTodayLongEs,
} from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Dashboard — Quantum Signals",
};

// Réplica de wireframes/Main.dc.html. Los 4 KPIs y las 4 estrategias se
// calculan/leen en vivo desde Supabase (ver features/dashboard/queries.ts)
// — nada acá está hardcodeado, así que los valores exactos difieren un
// poco de los ilustrativos del wireframe (ver Fase 3, sección Decisiones
// técnicas, para el detalle de "3 vs. 4 estrategias en verde").
export default async function DashboardPage() {
  const [kpis, activeSignals, strategies] = await Promise.all([
    getDashboardKpis(),
    getActiveSignalsPreview(3),
    getStrategiesOverview(),
  ]);

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Dashboard</h1>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {capitalize(formatTodayLongEs())} · cuenta maestra en vivo
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Notificaciones"
            className="flex size-[34px] items-center justify-center rounded-[9px] border border-[var(--border-soft)] bg-card"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M8 1.5a3.5 3.5 0 0 0-3.5 3.5v2.3L3 9.8v1h10v-1l-1.5-2V5A3.5 3.5 0 0 0 8 1.5Z" />
              <path d="M6.3 12.5a1.7 1.7 0 0 0 3.4 0" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Buscar"
            className="flex size-[34px] items-center justify-center rounded-[9px] border border-[var(--border-soft)] bg-card"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M13.5 13.5 10.5 10.5" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3.5">
        <PerformanceWidget
          label="Equity Total"
          value={formatCurrency(kpis.equityTotal)}
          deltaTone="up"
          delta={
            <>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 8 8 2M8 2H3.5M8 2v4.5" />
              </svg>
              {formatPercent(kpis.equityChangePctToday, { signed: true, decimals: 2 })} hoy
            </>
          }
        />
        <PerformanceWidget
          label="Rendimiento Diario"
          value={formatSignedCurrency(kpis.dailyPnl)}
          valueClassName={kpis.dailyPnl >= 0 ? "text-success" : "text-destructive"}
          deltaTone={kpis.dailyPnl >= 0 ? "up" : "down"}
          delta={`${kpis.strategiesInGreenToday} de ${kpis.activeStrategiesCount} estrategias en verde`}
        />
        <PerformanceWidget
          label="Señales Activas"
          value={kpis.activeSignalsCount}
          deltaTone="neutral"
          delta={`${kpis.strategiesOperatingCount} estrategias operando`}
        />
        <PerformanceWidget
          label="Win Rate Agregado"
          value={formatPercent(kpis.aggregateWinRate, { decimals: 1 })}
          deltaTone="neutral"
          delta={`${kpis.activeStrategiesCount} estrategias activas`}
        />
      </div>

      <section className="flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold">Señales activas</h2>
          <Link href="/signals" className="text-[12.5px] font-semibold text-primary hover:underline">
            Ver todas →
          </Link>
        </div>
        <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
          <SignalListHeader />
          {activeSignals.length === 0 ? (
            <div className="px-[18px] py-10 text-center text-sm text-muted-foreground">
              No hay señales activas en este momento.
            </div>
          ) : (
            activeSignals.map((signal) => <SignalRow key={signal.id} signal={signal} />)
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold">Estrategias</h2>
          <Link href="/strategies" className="text-[12.5px] font-semibold text-primary hover:underline">
            Ver el portafolio completo →
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-3.5">
          {strategies.map((strategy) => (
            <StrategyCard key={strategy.id} strategy={strategy} />
          ))}
        </div>
      </section>
    </>
  );
}
