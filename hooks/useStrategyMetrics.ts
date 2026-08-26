"use client";

import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { primeRealtimeAuth, watchRealtimeAuth } from "@/lib/supabase/realtime";
import type {
  EquityCurvePoint,
  StrategyEquitySnapshot,
  StrategyMetricsRow,
} from "@/types/domain";

/**
 * Métricas + equity curve en vivo de UNA estrategia -- /strategies/[slug].
 * strategy_metrics / strategy_equity_snapshots son de lectura pública
 * (`USING (true)`, decisión 05 de Fase 1) así que, a diferencia de
 * useRealtimeSignals, esto no depende de resolver una sesión real para
 * mostrar datos -- primeRealtimeAuth igual se llama, por consistencia y
 * porque no tiene costo real (ver 07-fase5-realtime.md).
 *
 * Suscripciones separadas por tipo de evento, no por casualidad: se leyó
 * el cuerpo real de mt5_apply_close() (Fase 4) antes de escribir esto --
 * termina con un UPDATE plano sobre strategy_metrics (nunca inserta una
 * fila si no existe) y un INSERT puro sobre strategy_equity_snapshots
 * (serie append-only). Escuchar el evento equivocado en cualquiera de las
 * dos tablas simplemente no recibiría nada, en silencio.
 */
export function useStrategyMetrics(
  strategyId: string,
  initialMetrics: StrategyMetricsRow | null,
  initialEquityCurve: EquityCurvePoint[]
): { metrics: StrategyMetricsRow | null; equityCurve: EquityCurvePoint[] } {
  const [metrics, setMetrics] = useState(initialMetrics);
  const [equityCurve, setEquityCurve] = useState(initialEquityCurve);

  useEffect(() => {
    // Navegación entre /strategies/[slug]: el componente se remonta con
    // otro strategyId, pero por las dudas se resetea al valor recién
    // fetcheado por el Server Component en vez de arrastrar estado viejo.
    setMetrics(initialMetrics);
    setEquityCurve(initialEquityCurve);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strategyId]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopWatch: (() => void) | null = null;

    (async () => {
      await primeRealtimeAuth(supabase);
      if (cancelled) return;
      channel = supabase
        .channel(`strategy-metrics-${strategyId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "strategy_metrics",
            filter: `strategy_id=eq.${strategyId}`,
          },
          (payload) => {
            if (cancelled) return;
            setMetrics(payload.new as StrategyMetricsRow);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "strategy_equity_snapshots",
            filter: `strategy_id=eq.${strategyId}`,
          },
          (payload) => {
            if (cancelled) return;
            const row = payload.new as StrategyEquitySnapshot;
            const point: EquityCurvePoint = {
              date: row.snapshot_at,
              equity: row.equity,
              drawdownPct: row.drawdown_pct,
            };
            setEquityCurve((prev) =>
              prev.some((p) => p.date === point.date) ? prev : [...prev, point]
            );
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
  }, [strategyId]);

  return { metrics, equityCurve };
}
