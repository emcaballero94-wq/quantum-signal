"use client";

import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { primeRealtimeAuth, watchRealtimeAuth } from "@/lib/supabase/realtime";
import type { SignalRow, SignalWithStrategy } from "@/types/domain";

type StrategyMeta = SignalWithStrategy["strategy"];

const STRATEGY_SELECT = "id, name, slug, symbol, timeframe";

function sortByOpenedAtDesc(map: Map<string, SignalWithStrategy>): SignalWithStrategy[] {
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime()
  );
}

/**
 * Mirror en vivo de `signals` -- Dashboard (preview de activas) y
 * /signals (destacada + lista por filtro). No decide qué mostrar: cada
 * página filtra/limita el array que devuelve (ver ActiveSignalsLive /
 * SignalsListLive) -- este hook solo garantiza que, en todo momento,
 * devuelve el estado más reciente conocido de cada señal, ordenado por
 * opened_at desc.
 *
 * Se suscribe SIN filtro de status a propósito (07-fase5-realtime.md,
 * decisión 3): un filtro server-side tipo `status=in.(open,partial)` solo
 * mira la fila NUEVA de cada evento, así que un cierre (open/partial →
 * closed) dejaría de matchear el filtro y la señal jamás llegaría como
 * "hay que sacarla de la lista" -- quedaría fantasma hasta el próximo
 * refresh. Filtrar del lado del cliente, después de recibir el evento,
 * es lo que permite detectar esa transición.
 *
 * El fetch inicial (RLS: signals_read_if_entitled) ya define qué señales
 * puede ver este usuario -- este hook nunca reemplaza esa autorización,
 * solo agrega/actualiza filas sobre esa base ya autorizada.
 */
export function useRealtimeSignals(
  initialSignals: SignalWithStrategy[]
): SignalWithStrategy[] {
  const strategyCache = useRef<Map<string, StrategyMeta>>(new Map());
  if (strategyCache.current.size === 0) {
    for (const s of initialSignals) strategyCache.current.set(s.strategy.id, s.strategy);
  }

  const [signalsMap, setSignalsMap] = useState<Map<string, SignalWithStrategy>>(
    () => new Map(initialSignals.map((s) => [s.id, s]))
  );

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopWatch: (() => void) | null = null;

    async function resolveStrategy(strategyId: string): Promise<StrategyMeta | null> {
      const cached = strategyCache.current.get(strategyId);
      if (cached) return cached;
      // Un evento puede llegar de una estrategia que el fetch inicial no
      // incluyó (p.ej. el preview del Dashboard trae solo 3 señales, no
      // las 4 estrategias). strategies_public_read (USING true) hace esta
      // consulta segura desde el navegador -- ver decisión 05 de Fase 1.
      const { data } = await supabase
        .from("strategies")
        .select(STRATEGY_SELECT)
        .eq("id", strategyId)
        .maybeSingle();
      if (!data) return null;
      strategyCache.current.set(strategyId, data);
      return data;
    }

    async function upsertRow(row: SignalRow) {
      const strategy = await resolveStrategy(row.strategy_id);
      // Si la estrategia no se pudo resolver, no se muestra una fila con
      // datos inventados -- se descarta ese evento en vez de adivinar.
      if (!strategy || cancelled) return;
      setSignalsMap((prev) => {
        const next = new Map(prev);
        next.set(row.id, { ...row, strategy });
        return next;
      });
    }

    (async () => {
      await primeRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel("signals-changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "signals" }, (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
            void upsertRow(payload.new as SignalRow);
          }
          // DELETE: no se borran signals en operación normal (Fase 4 no
          // expone ese camino) -- se ignora a propósito en vez de
          // adivinar un comportamiento no soportado por el resto del
          // sistema.
        })
        .subscribe();
      stopWatch = watchRealtimeAuth(supabase);
    })();

    return () => {
      cancelled = true;
      stopWatch?.();
      if (channel) void supabase.removeChannel(channel);
    };
    // Un solo canal por montaje: initialSignals solo siembra el estado
    // inicial (afuera de este efecto), no debe reabrir la suscripción en
    // cada re-render del padre.
  }, []);

  return sortByOpenedAtDesc(signalsMap);
}

/**
 * Una señal puntual en vivo -- /signals/[id]. Más simple que
 * useRealtimeSignals: la fila ya existe con su estrategia embebida y un
 * UPDATE nunca le cambia de estrategia, así que no hace falta el cache de
 * resolución.
 */
export function useRealtimeSignal(initialSignal: SignalWithStrategy): SignalWithStrategy {
  const [signal, setSignal] = useState(initialSignal);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopWatch: (() => void) | null = null;

    (async () => {
      await primeRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel(`signal-${initialSignal.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "signals",
            filter: `id=eq.${initialSignal.id}`,
          },
          (payload) => {
            setSignal((prev) => ({ ...prev, ...(payload.new as SignalRow) }));
          }
        )
        .subscribe();
      stopWatch = watchRealtimeAuth(supabase);
    })();

    return () => {
      cancelled = true;
      stopWatch?.();
      if (channel) void supabase.removeChannel(channel);
    };
  }, [initialSignal.id]);

  return signal;
}
