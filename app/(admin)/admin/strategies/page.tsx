import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { setStrategyStatus } from "@/features/admin/actions";
import { CreateStrategyForm } from "@/features/admin/components/create-strategy-form";
import { getAdminStrategies } from "@/features/admin/queries";
import { formatPercent } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Estrategias — Admin — Quantum Signals",
};

const COLS = "grid-cols-[1.6fr_0.8fr_0.7fr_0.8fr_0.9fr_0.9fr_0.9fr]";

// "Crear estrategia" / "Pausar estrategia" / "Activar estrategia" del
// brief. El toggle de estado es un <form> por fila con setStrategyStatus
// bindeado (strategyId + próximo estado) -- no useActionState: es un
// cambio idempotente de un solo campo sin nada que validar en el cliente,
// así que un form plano + revalidatePath alcanza (ver el comentario en
// features/admin/actions.ts). Solo Pausar/Activar -- "stopped" existe en
// el enum de la base pero el brief no pide una tercera acción para eso.
export default async function AdminStrategiesPage() {
  const strategies = await getAdminStrategies();

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Estrategias</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          {strategies.length} estrategias en la cuenta maestra
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-[15px]">Nueva estrategia</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateStrategyForm />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3.5">
        <h2 className="text-[15px] font-bold">Todas las estrategias</h2>

        {strategies.length === 0 ? (
          <div className="rounded-[14px] border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            Todavía no hay estrategias cargadas.
          </div>
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
            <div className={`grid items-center gap-2.5 bg-popover px-[18px] py-[13px] ${COLS}`}>
              {["Estrategia", "Símbolo", "TF", "Estado", "Win Rate", "Profit Factor", ""].map(
                (label) => (
                  <span
                    key={label}
                    className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-faint)]"
                  >
                    {label}
                  </span>
                )
              )}
            </div>
            {strategies.map((strategy) => {
              const nextStatus = strategy.status === "active" ? "paused" : "active";
              return (
                <div
                  key={strategy.id}
                  className={`grid items-center gap-2.5 border-b border-[var(--border-soft)] px-[18px] py-[13px] last:border-b-0 ${COLS}`}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-semibold">{strategy.name}</span>
                    {strategy.description && (
                      <span className="truncate text-[11.5px] text-muted-foreground">
                        {strategy.description}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[13px]">{strategy.symbol}</span>
                  <span className="font-mono text-[13px] text-muted-foreground">
                    {strategy.timeframe}
                  </span>
                  <StatusBadge variant={strategy.status === "active" ? "active" : "paused"} />
                  <span className="font-mono text-[13px]">
                    {strategy.metrics ? formatPercent(strategy.metrics.win_rate ?? 0) : "—"}
                  </span>
                  <span className="font-mono text-[13px]">
                    {strategy.metrics?.profit_factor?.toFixed(2) ?? "—"}
                  </span>
                  <form action={setStrategyStatus.bind(null, strategy.id, nextStatus)}>
                    <Button type="submit" variant="outline" size="sm">
                      {strategy.status === "active" ? "Pausar" : "Activar"}
                    </Button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
