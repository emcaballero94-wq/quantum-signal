"use client";

import { useRealtimeSignal } from "@/hooks/useRealtimeSignals";
import { SignalCard } from "./SignalCard";
import type { SignalWithStrategy } from "@/types/domain";

/** /signals/[id]: la misma SignalCard de siempre, pero con su status/SL/TP
 * parchados en vivo si la señal cambia mientras está en pantalla. */
export function SignalDetailLive({ initialSignal }: { initialSignal: SignalWithStrategy }) {
  const signal = useRealtimeSignal(initialSignal);
  return <SignalCard signal={signal} />;
}
