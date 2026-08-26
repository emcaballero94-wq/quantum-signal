"use client";

import { useRealtimeSignals } from "@/hooks/useRealtimeSignals";
import { SignalCard } from "./SignalCard";
import { SignalListHeader, SignalRow } from "./SignalRow";
import type { SignalsFilter } from "@/features/signals/queries";
import type { SignalWithStrategy } from "@/types/domain";

/** Destacada + lista de /signals. La destacada es siempre la señal más
 * reciente en general (no depende del filtro activo, igual que en
 * wireframes/Signal.dc.html) -- ambas vistas se derivan de un único
 * mirror en vivo (useRealtimeSignals) sembrado con la unión de lo que el
 * Server Component ya trajo para esta carga (destacada + lista filtrada
 * por `filter`). */
export function SignalsListLive({
  initialFeatured,
  initialSignals,
  filter,
  limit,
}: {
  initialFeatured: SignalWithStrategy | null;
  initialSignals: SignalWithStrategy[];
  filter: SignalsFilter;
  limit: number;
}) {
  const seed = initialFeatured
    ? [initialFeatured, ...initialSignals.filter((s) => s.id !== initialFeatured.id)]
    : initialSignals;
  const live = useRealtimeSignals(seed);

  const featured = live[0] ?? null;
  const listSignals = live
    .filter((s) => (filter === "all" ? true : s.status === filter))
    .filter((s) => s.id !== featured?.id)
    .slice(0, limit);

  return (
    <>
      {featured ? (
        <SignalCard signal={featured} />
      ) : (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Todavía no hay señales registradas.
        </div>
      )}

      <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
        <SignalListHeader showLink />
        {listSignals.length === 0 ? (
          <div className="px-[18px] py-10 text-center text-sm text-muted-foreground">
            {filter === "all"
              ? "No hay más señales para mostrar."
              : "No hay señales con este filtro."}
          </div>
        ) : (
          listSignals.map((signal) => <SignalRow key={signal.id} signal={signal} showLink />)
        )}
      </div>
    </>
  );
}
