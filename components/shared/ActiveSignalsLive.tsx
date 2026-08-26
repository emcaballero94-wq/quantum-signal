"use client";

import { useRealtimeSignals } from "@/hooks/useRealtimeSignals";
import { SignalListHeader, SignalRow } from "./SignalRow";
import type { SignalWithStrategy } from "@/types/domain";

const ACTIVE_STATUSES = new Set(["open", "partial"]);

/** Sección "Señales activas" del Dashboard -- ver useRealtimeSignals para
 * por qué el filtro de status se aplica acá y no en la suscripción. */
export function ActiveSignalsLive({
  initialSignals,
  limit,
}: {
  initialSignals: SignalWithStrategy[];
  limit: number;
}) {
  const live = useRealtimeSignals(initialSignals);
  const active = live.filter((s) => ACTIVE_STATUSES.has(s.status)).slice(0, limit);

  return (
    <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
      <SignalListHeader />
      {active.length === 0 ? (
        <div className="px-[18px] py-10 text-center text-sm text-muted-foreground">
          No hay señales activas en este momento.
        </div>
      ) : (
        active.map((signal) => <SignalRow key={signal.id} signal={signal} />)
      )}
    </div>
  );
}
