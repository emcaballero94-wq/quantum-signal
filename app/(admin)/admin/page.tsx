import type { Metadata } from "next";
import Link from "next/link";

import { PerformanceWidget } from "@/components/shared/PerformanceWidget";
import { SignalListHeader, SignalRow } from "@/components/shared/SignalRow";
import { getAdminRecentSignals, getAdminStats } from "@/features/admin/queries";

export const metadata: Metadata = {
  title: "Admin — Quantum Signals",
};

// Portada del Admin Panel -- "Estadísticas" + "Ver señales" del brief.
// "Ver señales" se resuelve acá como un preview de 5 filas + link a
// /signals (que, gracias a private.is_admin() en signals_read_if_entitled,
// ya muestra TODAS las señales a un admin) en vez de duplicar esa página
// entera -- Estrategias/Usuarios sí tienen su propia página porque ahí
// hacen falta acciones (crear/pausar/activar) que /strategias no expone.
export default async function AdminHomePage() {
  const [stats, recentSignals] = await Promise.all([
    getAdminStats(),
    getAdminRecentSignals(5),
  ]);

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Panel de administración</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          Estadísticas generales de la plataforma
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3.5">
        <PerformanceWidget
          label="Usuarios"
          value={stats.totalUsers}
          deltaTone="neutral"
          delta={`${stats.totalAdmins} administrador${stats.totalAdmins === 1 ? "" : "es"}`}
        />
        <PerformanceWidget
          label="Suscripciones activas"
          value={stats.activeSubscriptions}
          deltaTone="neutral"
          delta={`${stats.totalUsers > 0 ? Math.round((stats.activeSubscriptions / stats.totalUsers) * 100) : 0}% de los usuarios`}
        />
        <PerformanceWidget
          label="Estrategias"
          value={stats.totalStrategies}
          deltaTone="neutral"
          delta={`${stats.activeStrategiesCount} activas`}
        />
        <PerformanceWidget
          label="Señales"
          value={stats.totalSignals}
          deltaTone="neutral"
          delta={`${stats.openSignalsCount} abiertas ahora`}
        />
      </div>

      <section className="flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold">Últimas señales</h2>
          <Link href="/signals" className="text-[12.5px] font-semibold text-primary hover:underline">
            Ver todas →
          </Link>
        </div>
        {recentSignals.length === 0 ? (
          <div className="rounded-[14px] border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            Todavía no hay señales registradas.
          </div>
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
            <SignalListHeader />
            {recentSignals.map((signal) => (
              <SignalRow key={signal.id} signal={signal} />
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3.5">
        <Link
          href="/admin/strategies"
          className="rounded-[14px] border border-[var(--border-soft)] bg-card px-5 py-[18px] transition-colors hover:border-primary/40"
        >
          <div className="text-[13.5px] font-semibold">Gestionar estrategias →</div>
          <div className="mt-1 text-[12.5px] text-muted-foreground">
            Crear, pausar y activar estrategias de la cuenta maestra.
          </div>
        </Link>
        <Link
          href="/admin/users"
          className="rounded-[14px] border border-[var(--border-soft)] bg-card px-5 py-[18px] transition-colors hover:border-primary/40"
        >
          <div className="text-[13.5px] font-semibold">Ver usuarios →</div>
          <div className="mt-1 text-[12.5px] text-muted-foreground">
            Perfiles registrados y su suscripción actual.
          </div>
        </Link>
      </div>
    </>
  );
}
