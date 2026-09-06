import type { Tables } from "./database";

// Tipos de dominio construidos sobre los tipos generados de Supabase
// (types/database.ts). Ver quantum-signals/02-esquema-base-datos.md para
// el esquema fuente. Estos tipos son los que consumen las páginas y
// componentes de components/shared/ — nunca el tipo Row crudo directo,
// para poder adaptar la forma sin tocar cada página.

export type Strategy = Tables<"strategies">;
export type StrategyMetricsRow = Tables<"strategy_metrics">;
export type StrategyEquitySnapshot = Tables<"strategy_equity_snapshots">;
export type SignalRow = Tables<"signals">;
export type TradeRow = Tables<"trades">;

export type StrategyStatus = "active" | "paused" | "stopped";
export type SignalStatus = "open" | "partial" | "closed";
export type SignalSide = "BUY" | "SELL";

/** Estrategia + su snapshot cacheado de métricas (puede no existir aún). */
export type StrategyWithMetrics = Strategy & {
  metrics: StrategyMetricsRow | null;
};

/** Para StrategyCard: la estrategia, sus métricas y una serie corta para el sparkline. */
export type StrategyCardData = StrategyWithMetrics & {
  sparkline: number[];
};

/** Una señal con los datos mínimos de su estrategia embebidos (para listas). */
export type SignalWithStrategy = SignalRow & {
  strategy: Pick<Strategy, "id" | "name" | "slug" | "symbol" | "timeframe">;
};

/** Fila de la tabla "Operaciones recientes" de una estrategia: señal + su evento de cierre (si lo tiene). */
export type StrategyRecentTrade = {
  signalId: string;
  ticket: number;
  type: SignalSide;
  entry: number;
  exitPrice: number | null;
  profit: number | null;
  status: SignalStatus;
  occurredAt: string;
};

/** Punto de la Equity Curve / Drawdown de una estrategia. */
export type EquityCurvePoint = {
  date: string;
  equity: number;
  drawdownPct: number;
};

/** KPIs agregados del Dashboard — todos computados en vivo a partir de
 * strategy_equity_snapshots / strategy_metrics / signals, nunca hardcodeados.
 * Ver features/dashboard/queries.ts para el cálculo exacto de cada campo. */
export type DashboardKpis = {
  equityTotal: number;
  equityChangePctToday: number;
  dailyPnl: number;
  strategiesInGreenToday: number;
  activeStrategiesCount: number;
  activeSignalsCount: number;
  strategiesOperatingCount: number;
  aggregateWinRate: number;
};

/** "Estadísticas" de la portada del Admin Panel (Fase 6) — igual que
 * DashboardKpis, un rollup liviano, no una tabla propia. Ver
 * features/admin/queries.ts. */
export type AdminStats = {
  totalUsers: number;
  totalAdmins: number;
  activeSubscriptions: number;
  totalStrategies: number;
  activeStrategiesCount: number;
  totalSignals: number;
  openSignalsCount: number;
};

/** Fila de /admin/users: perfil + su suscripción más reciente (si tiene
 * alguna). "Ver usuarios" del brief es de solo lectura — no incluye
 * edición de role/subscription_tier (ver Riesgos de 08-fase6-admin-panel.md). */
export type AdminUserRow = Pick<
  Tables<"profiles">,
  "id" | "email" | "full_name" | "role" | "created_at"
> & {
  subscription: Pick<
    Tables<"subscriptions">,
    "plan" | "status" | "current_period_end"
  > | null;
};

/** Estrategia liviana para el checklist de "Activar suscripción" — solo lo
 * que ese formulario necesita, no StrategyWithMetrics completo. */
export type StrategyOption = Pick<Strategy, "id" | "name" | "status">;

/** Fila de /admin/audit-log: entrada de admin_audit_log + el perfil de
 * quien la generó (join manual en la query, no una FK embed de PostgREST,
 * para reusar el mismo profile Map en listados largos). `actor` es `null`
 * solo si el admin que generó la entrada fue borrado después — el registro
 * en sí nunca se borra (Fase 8, tabla append-only). */
export type AdminAuditLogRow = Tables<"admin_audit_log"> & {
  actor: Pick<Tables<"profiles">, "id" | "email" | "full_name"> | null;
};
