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

import { formatCurrency } from "@/lib/utils/format";
import type { EquityCurvePoint } from "@/types/domain";

const MESES_ABREV = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

function monthTick(iso: string): string {
  return MESES_ABREV[new Date(iso).getUTCMonth()];
}

function EquityTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as EquityCurvePoint;
  const d = new Date(point.date);
  return (
    <div className="rounded-lg border border-[var(--border-soft)] bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 text-[var(--text-faint)]">
        {d.getUTCDate()} {monthTick(point.date)}
      </div>
      <div className="font-mono font-medium text-foreground">
        {formatCurrency(point.equity)}
      </div>
    </div>
  );
}

// Réplica del panel "Equity Curve" de wireframes/Strategy.dc.html — área
// con gradiente en --primary sobre AreaChart de Recharts 3. API verificada
// contra node_modules/recharts/types (ver reporte de Fase 3, riesgos).
export function EquityChart({ data }: { data: EquityCurvePoint[] }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border-soft)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={monthTick}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--text-faint)", fontSize: 10.5 }}
            minTickGap={48}
          />
          <YAxis hide domain={["dataMin - 200", "dataMax + 200"]} />
          <Tooltip
            content={<EquityTooltip />}
            cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="equity"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="url(#equityFill)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
