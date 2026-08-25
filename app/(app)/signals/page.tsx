import type { Metadata } from "next";
import Link from "next/link";

import { SignalCard } from "@/components/shared/SignalCard";
import { SignalListHeader, SignalRow } from "@/components/shared/SignalRow";
import { cn } from "@/lib/utils";
import { getFeaturedSignal, getSignalsList, type SignalsFilter } from "@/features/signals/queries";

export const metadata: Metadata = {
  title: "Señales — Quantum Signals",
};

const CHIPS: { label: string; value: SignalsFilter }[] = [
  { label: "Todas", value: "all" },
  { label: "Abiertas", value: "open" },
  { label: "Parciales", value: "partial" },
  { label: "Cerradas", value: "closed" },
];

function isValidFilter(value: string | undefined): value is SignalsFilter {
  return value === "all" || value === "open" || value === "partial" || value === "closed";
}

type Props = { searchParams: Promise<{ filter?: string }> };

// Réplica de wireframes/Signal.dc.html. Los chips de filtro navegan con
// ?filter=... (Server Component puro, sin JS de cliente para algo tan
// simple) y la señal destacada es siempre la más reciente en general —
// no depende del filtro activo, igual que en el wireframe.
export default async function SignalsPage({ searchParams }: Props) {
  const params = await searchParams;
  const filter: SignalsFilter = isValidFilter(params.filter) ? params.filter : "all";

  const [featured, signals] = await Promise.all([
    getFeaturedSignal(),
    getSignalsList(filter, 50),
  ]);

  const listSignals = signals.filter((s) => s.id !== featured?.id);

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Señales</h1>
        <div className="flex gap-2">
          {CHIPS.map((chip) => (
            <Link
              key={chip.value}
              href={chip.value === "all" ? "/signals" : `/signals?filter=${chip.value}`}
              className={cn(
                "rounded-full border border-[var(--border-soft)] px-3.5 py-[7px] text-[12.5px] font-semibold text-muted-foreground",
                filter === chip.value && "border-transparent bg-primary/[0.14] text-primary"
              )}
            >
              {chip.label}
            </Link>
          ))}
        </div>
      </div>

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
