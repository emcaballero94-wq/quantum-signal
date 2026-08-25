import type { Metadata } from "next";

import { StrategyCard } from "@/components/shared/StrategyCard";
import { getStrategiesOverview } from "@/features/dashboard/queries";

export const metadata: Metadata = {
  title: "Estrategias — Quantum Signals",
};

// No hay wireframe dedicado para /strategies (lista) — es la extensión
// natural de la grilla "Estrategias" del Dashboard (Main.dc.html
// .strategies-grid) a una página completa, reusando StrategyCard tal cual
// sin inventar un patrón visual nuevo. Ver Fase 3, sección Decisiones
// técnicas.
export default async function StrategiesPage() {
  const strategies = await getStrategiesOverview();
  const activeCount = strategies.filter((s) => s.status === "active").length;

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Estrategias</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          {strategies.length} estrategias · {activeCount} activas en la cuenta maestra
        </div>
      </div>

      {strategies.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Todavía no hay estrategias cargadas.
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-3.5">
          {strategies.map((strategy) => (
            <StrategyCard key={strategy.id} strategy={strategy} />
          ))}
        </div>
      )}
    </>
  );
}
