import { createClient } from "@/lib/supabase/server";
import type {
  AdminAuditLogRow,
  AdminStats,
  AdminUserRow,
  SignalWithStrategy,
  StrategyOption,
  StrategyWithMetrics,
} from "@/types/domain";

const STRATEGY_EMBED = "id, name, slug, symbol, timeframe";

/**
 * Todas las queries de este archivo corren con la sesión normal del usuario
 * admin (no service role). Se verificó contra pg_policies en vivo, antes de
 * escribir esto, que ya alcanza: `profiles_select_own_or_admin`,
 * `subscriptions_select_own_or_admin` y `signals_read_if_entitled` incluyen
 * `OR private.is_admin()` desde Fase 2, y `strategies`/`strategy_metrics`
 * son de lectura pública (`USING (true)`, decisión 05 de Fase 1). El único
 * gap real para Fase 6 era de ESCRITURA (`strategy_metrics_admin_write`,
 * ver features/admin/actions.ts) — no de lectura.
 */

/** KPIs de la portada del Admin Panel — "Estadísticas" del brief. */
export async function getAdminStats(): Promise<AdminStats> {
  const supabase = await createClient();

  const [
    { count: totalUsers },
    { count: totalAdmins },
    { count: activeSubscriptions },
    { data: strategies, error: strategiesError },
    { count: totalSignals },
    { count: openSignalsCount },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin"),
    supabase
      .from("subscriptions")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
    supabase.from("strategies").select("status"),
    supabase.from("signals").select("*", { count: "exact", head: true }),
    supabase
      .from("signals")
      .select("*", { count: "exact", head: true })
      .in("status", ["open", "partial"]),
  ]);
  if (strategiesError) throw strategiesError;

  return {
    totalUsers: totalUsers ?? 0,
    totalAdmins: totalAdmins ?? 0,
    activeSubscriptions: activeSubscriptions ?? 0,
    totalStrategies: strategies?.length ?? 0,
    activeStrategiesCount: (strategies ?? []).filter((s) => s.status === "active").length,
    totalSignals: totalSignals ?? 0,
    openSignalsCount: openSignalsCount ?? 0,
  };
}

/** Estrategias + métricas para la tabla de /admin/strategies. Misma forma
 * que StrategyWithMetrics (Fase 3) — se reusa el tipo existente en vez de
 * inventar uno nuevo para lo que es la misma data. */
export async function getAdminStrategies(): Promise<StrategyWithMetrics[]> {
  const supabase = await createClient();
  const [
    { data: strategies, error: strategiesError },
    { data: metrics, error: metricsError },
  ] = await Promise.all([
    supabase.from("strategies").select("*").order("created_at", { ascending: false }),
    supabase.from("strategy_metrics").select("*"),
  ]);
  if (strategiesError) throw strategiesError;
  if (metricsError) throw metricsError;

  const metricsByStrategy = new Map((metrics ?? []).map((m) => [m.strategy_id, m]));
  return (strategies ?? []).map((strategy) => ({
    ...strategy,
    metrics: metricsByStrategy.get(strategy.id) ?? null,
  }));
}

/** Perfiles + su suscripción más reciente (si tiene alguna) — tabla de
 * /admin/users. `profiles` → `subscriptions` es 1 a muchos (historial de
 * planes, 02-esquema-base-datos.md); acá se muestra solo la más reciente
 * por `created_at`, no el historial completo — "ver usuarios" es una
 * vista, no un historial de facturación. */
export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  const [
    { data: profiles, error: profilesError },
    { data: subscriptions, error: subsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("subscriptions")
      .select("user_id, plan, status, current_period_end, created_at")
      .order("created_at", { ascending: false }),
  ]);
  if (profilesError) throw profilesError;
  if (subsError) throw subsError;

  const subs = subscriptions ?? [];
  const latestSubByUser = new Map<string, (typeof subs)[number]>();
  for (const sub of subs) {
    if (!latestSubByUser.has(sub.user_id)) latestSubByUser.set(sub.user_id, sub);
  }

  return (profiles ?? []).map((profile) => {
    const sub = latestSubByUser.get(profile.id);
    return {
      ...profile,
      subscription: sub
        ? { plan: sub.plan, status: sub.status, current_period_end: sub.current_period_end }
        : null,
    };
  });
}

/** Lista liviana de estrategias para el checklist de "Activar suscripción"
 * en /admin/users — a propósito no reusa getAdminStrategies() (trae
 * strategy_metrics completo, que ese formulario no necesita). Incluye
 * pausadas: el admin puede estar activando un plan retroactivo a un
 * período en que la estrategia sí operaba, no hay razón para ocultarlas. */
export async function getStrategiesForSelect(): Promise<StrategyOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strategies")
    .select("id, name, status")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

/** Últimas N entradas de admin_audit_log — /admin/audit-log. El join con
 * `profiles` es manual (dos queries + Map), no un embed de PostgREST vía
 * FK: mismo patrón ya usado en getAdminUsers() para profiles↔subscriptions,
 * y evita un N+1 si más adelante esto pagina de a muchas filas. */
export async function getAdminAuditLog(limit = 50): Promise<AdminAuditLogRow[]> {
  const supabase = await createClient();
  const { data: entries, error } = await supabase
    .from("admin_audit_log")
    .select("id, actor_id, action, target_table, target_id, before_data, after_data, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  const actorIds = [...new Set((entries ?? []).map((e) => e.actor_id))];
  const { data: actors, error: actorsError } =
    actorIds.length > 0
      ? await supabase.from("profiles").select("id, email, full_name").in("id", actorIds)
      : { data: [], error: null };
  if (actorsError) throw actorsError;

  const actorById = new Map((actors ?? []).map((a) => [a.id, a]));
  return (entries ?? []).map((entry) => ({
    ...entry,
    actor: actorById.get(entry.actor_id) ?? null,
  }));
}

/** Últimas N señales de cualquier estrategia — preview "Ver señales" de la
 * portada del Admin Panel. El listado completo con filtros ya existe en
 * /signals (Fase 3): gracias a `private.is_admin()` en
 * signals_read_if_entitled, un admin ya ve TODAS las señales ahí (no solo
 * las de sus propias suscripciones) sin necesitar una página separada —
 * este preview solo evita que la portada dependa de navegar afuera para
 * ver algo. */
export async function getAdminRecentSignals(limit = 5): Promise<SignalWithStrategy[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signals")
    .select(`*, strategy:strategies(${STRATEGY_EMBED})`)
    .order("opened_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as SignalWithStrategy[];
}
