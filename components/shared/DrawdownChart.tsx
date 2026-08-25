"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";

import { formatPercent } from "@/lib/utils/format";
import type { EquityCurvePoint } from "@/types/domain";

function DrawdownTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as EquityCurvePoint;
  return (
    <div className="rounded-lg border border-[var(--border-soft)] bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="font-mono font-medium text-destructive">
        {formatPercent(point.drawdownPct, { decimals: 2 })}
      </div>
    </div>
  );
}

// Réplica del panel "Drawdown" de wireframes/Strategy.dc.html — área roja
// bajo cero. Las etiquetas "Mín./Máx." se renderizan en la página que usa
// este componente (ver computeDrawdownRange más abajo) porque "Máx." se
// toma de strategy_metrics.max_drawdown_pct (el valor cacheado/autoritativo
// que también se muestra en el stat-row), no del propio gráfico — con
// snapshots semanales de demo el mínimo visible en el gráfico rara vez
// coincide exactamente con el peor drawdown histórico real.
export function DrawdownChart({ data }: { data: EquityCurvePoint[] }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid stroke="var(--border-soft)" vertical={false} />
          <XAxis dataKey="date" hide />
          <YAxis hide domain={["dataMin - 1", 0]} />
          <Tooltip
            content={<DrawdownTooltip />}
            cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="drawdownPct"
            stroke="var(--destructive)"
            strokeWidth={2}
            fill="var(--destructive)"
            fillOpacity={0.16}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function computeDrawdownRange(data: EquityCurvePoint[]): {
  minPct: number;
  maxPct: number;
} {
  const negatives = data.map((d) => d.drawdownPct).filter((v) => v < 0);
  if (negatives.length === 0) return { minPct: 0, maxPct: 0 };
  return {
    minPct: Math.max(...negatives),
    maxPct: Math.min(...negatives),
  };
}
