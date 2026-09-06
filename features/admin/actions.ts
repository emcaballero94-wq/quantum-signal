"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils/slug";
import { activateSubscriptionSchema, createStrategySchema } from "@/lib/validations/admin";
import { logAdminAction } from "@/features/admin/audit";

export type AdminActionState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: string;
} | null;

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/** strategies.slug es UNIQUE (02-esquema-base-datos.md). Se prueba el slug
 * base tal cual y, si choca, se agrega "-2"/"-3"/... hasta encontrar uno
 * libre. El bucle está acotado por la cantidad real de estrategias (nunca
 * puede haber más colisiones que filas existentes), así que no es
 * infinito en la práctica. */
async function uniqueSlug(supabase: ServerSupabase, base: string): Promise<string> {
  const root = base || "estrategia";
  let candidate = root;
  let suffix = 2;
  for (;;) {
    const { data, error } = await supabase
      .from("strategies")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    if (error) throw error;
    if (!data) return candidate;
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
}

function mapStrategyInsertError(message: string): string {
  if (message.toLowerCase().includes("duplicate key") || message.includes("strategies_name")) {
    return "Ya existe una estrategia con ese nombre.";
  }
  // Log server-side para observabilidad; nunca se expone el mensaje crudo
  // de Postgres al usuario final (mismo criterio que mapAuthError).
  console.error("[admin] error no mapeado creando estrategia:", message);
  return "No se pudo crear la estrategia. Intentá de nuevo.";
}

/**
 * Alta de estrategia — "Crear estrategia" del brief. Dos inserts en vez de
 * una función RPC SECURITY DEFINER: `strategies_admin_write` y
 * `strategy_metrics_admin_write` (ambas `private.is_admin()`) ya alcanzan
 * vía RLS normal, y evita el riesgo de escalada de privilegios de una
 * función SECURITY DEFINER mal resguardada — consistente con cómo el resto
 * del código (Fase 4) evita RPCs para nada que una policy RLS directa ya
 * resuelva.
 *
 * Siembra la fila inicial de `strategy_metrics` a propósito:
 * `mt5_apply_close()` (Fase 4) solo hace UPDATE, nunca INSERT (gap
 * señalado en el reporte de Fase 5) — sin este segundo insert, una
 * estrategia recién creada no tendría fila en `strategy_metrics` hasta su
 * primer cierre real, y el resto del código ya asume "null si no hay
 * fila todavía", no "todavía no se creó la fila esperada".
 */
export async function createStrategy(
  _prevState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const parsed = createStrategySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    symbol: formData.get("symbol"),
    timeframe: formData.get("timeframe"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const supabase = await createClient();

  // Defensa en profundidad: RLS ya deniega el insert si quien llama no es
  // admin (es la autorización real, no esto), pero se corta acá con un
  // mensaje claro en vez de dejar que un error crudo de sesión vencida
  // llegue como fallo genérico de Postgres.
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) {
    return { error: "Tu sesión expiró. Iniciá sesión de nuevo." };
  }

  const slug = await uniqueSlug(supabase, slugify(parsed.data.name));

  const { data: strategy, error: insertError } = await supabase
    .from("strategies")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe,
      slug,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError) {
    return { error: mapStrategyInsertError(insertError.message) };
  }

  const { error: metricsError } = await supabase.from("strategy_metrics").insert({
    strategy_id: strategy.id,
    total_trades: 0,
  });

  if (metricsError) {
    // La estrategia ya quedó creada -- no hay transacción multi-tabla
    // disponible vía PostgREST desde acá para revertirla. Se reporta el
    // fallo parcial en vez de mostrar éxito, para que quede visible y se
    // pueda resolver a mano (insertar la fila de metrics que falta).
    console.error(
      "[admin] estrategia creada pero falló strategy_metrics:",
      metricsError.message
    );
    return {
      error:
        "La estrategia se creó, pero no se pudieron inicializar sus métricas. Avisale al equipo técnico.",
    };
  }

  const { error: auditError } = await logAdminAction(supabase, {
    actorId: claims.claims.sub as string,
    action: "create_strategy",
    targetTable: "strategies",
    targetId: strategy.id,
    before: null,
    after: {
      name: parsed.data.name,
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe,
      slug,
      status: "active",
    },
  });
  if (auditError) {
    return {
      error:
        "La estrategia se creó, pero no se pudo registrar en el log de auditoría. Avisale al equipo técnico.",
    };
  }

  revalidatePath("/admin/strategies");
  revalidatePath("/strategies");
  revalidatePath("/dashboard");
  return { success: `Estrategia "${parsed.data.name}" creada.` };
}

/**
 * Pausar/Activar estrategia — las dos acciones restantes del brief sobre
 * estrategias. No expone "detenida" (stopped): el enum de `status` lo
 * permite (02-esquema-base-datos.md), pero el brief solo pide
 * Pausar/Activar — no se inventa una tercera acción que nadie pidió.
 *
 * Se llama vía `.bind(null, strategyId, status)` desde un `<form
 * action={...}>` por fila de la tabla (patrón estándar de Next.js para
 * pasar argumentos extra a una Server Action invocada desde un form) — no
 * usa useActionState porque es un toggle idempotente de un solo campo, sin
 * validación de formulario que mostrar.
 */
export async function setStrategyStatus(
  strategyId: string,
  status: "active" | "paused"
): Promise<void> {
  const supabase = await createClient();

  // Se lee el status anterior antes de pisarlo -- admin_audit_log necesita
  // el before/after real, no solo el valor nuevo (Fase 8).
  const { data: current, error: fetchError } = await supabase
    .from("strategies")
    .select("status")
    .eq("id", strategyId)
    .single();
  if (fetchError) throw fetchError;

  const { error } = await supabase
    .from("strategies")
    .update({ status })
    .eq("id", strategyId);
  if (error) throw error;

  // Esta acción no usa useActionState (ver comentario del bloque de arriba)
  // -- no hay canal de error de formulario para avisar un fallo parcial de
  // auditoría. Se loguea server-side y no se bloquea el cambio de estado ya
  // aplicado: distinto de createStrategy/activateSubscription, que sí
  // pueden mostrarle el fallo al admin porque corren con useActionState.
  const { data: claims } = await supabase.auth.getClaims();
  if (claims?.claims) {
    await logAdminAction(supabase, {
      actorId: claims.claims.sub as string,
      action: "set_strategy_status",
      targetTable: "strategies",
      targetId: strategyId,
      before: { status: current.status },
      after: { status },
    });
  }

  revalidatePath("/admin/strategies");
  revalidatePath("/strategies");
  revalidatePath("/dashboard");
}

/**
 * Activar suscripción — el admin da de alta manualmente la suscripción de
 * un usuario después de cobrarle por fuera de la app (cobro orgánico, sin
 * Stripe todavía). Inserta una fila NUEVA en `subscriptions` en vez de
 * actualizar una existente: `subscriptions` es 1-a-muchos por diseño
 * (historial de planes, ver comentario de `getAdminUsers` en queries.ts),
 * así que cada activación es un evento de historial, no una edición.
 *
 * Igual que `createStrategy`: dos inserts planos (RLS), no un RPC
 * `SECURITY DEFINER` -- `subscriptions_admin_write` y
 * `subscription_strategies_admin_write` (ambas `private.is_admin()`) ya
 * alcanzan, mismo criterio de Fase 6 para no sumar superficie de ataque sin
 * necesidad.
 */
export async function activateSubscription(
  _prevState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const parsed = activateSubscriptionSchema.safeParse({
    userId: formData.get("userId"),
    plan: formData.get("plan"),
    strategyIds: formData.getAll("strategyIds"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const supabase = await createClient();

  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) {
    return { error: "Tu sesión expiró. Iniciá sesión de nuevo." };
  }

  // Elite no usa subscription_strategies (signals_read_if_entitled resuelve
  // elite por subscriptions.plan directamente) -- cualquier id que haya
  // llegado en el form para ese plan se ignora a propósito, no se inserta.
  const strategyIds = parsed.data.plan === "elite" ? [] : parsed.data.strategyIds;

  const { data: subscription, error: insertError } = await supabase
    .from("subscriptions")
    .insert({
      user_id: parsed.data.userId,
      plan: parsed.data.plan,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("[admin] error creando suscripción:", insertError.message);
    return { error: "No se pudo activar la suscripción. Intentá de nuevo." };
  }

  if (strategyIds.length > 0) {
    const { error: linkError } = await supabase.from("subscription_strategies").insert(
      strategyIds.map((strategyId) => ({
        subscription_id: subscription.id,
        strategy_id: strategyId,
      }))
    );
    if (linkError) {
      // Mismo criterio que el gap de strategy_metrics en createStrategy:
      // la suscripción ya quedó creada, no hay transacción multi-tabla vía
      // PostgREST para revertirla -- se reporta el fallo parcial en vez de
      // mostrar éxito.
      console.error(
        "[admin] suscripción creada pero falló subscription_strategies:",
        linkError.message
      );
      return {
        error:
          "La suscripción se creó, pero no se pudieron asignar las estrategias. Avisale al equipo técnico.",
      };
    }
  }

  const { error: auditError } = await logAdminAction(supabase, {
    actorId: claims.claims.sub as string,
    action: "activate_subscription",
    targetTable: "subscriptions",
    targetId: subscription.id,
    before: null,
    after: {
      user_id: parsed.data.userId,
      plan: parsed.data.plan,
      status: "active",
      strategy_ids: strategyIds,
    },
  });
  if (auditError) {
    return {
      error:
        "La suscripción se activó, pero no se pudo registrar en el log de auditoría. Avisale al equipo técnico.",
    };
  }

  revalidatePath("/admin/users");
  revalidatePath("/dashboard");
  return { success: "Suscripción activada." };
}
