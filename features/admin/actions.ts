"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils/slug";
import { createStrategySchema } from "@/lib/validations/admin";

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
  const { error } = await supabase
    .from("strategies")
    .update({ status })
    .eq("id", strategyId);
  if (error) throw error;

  revalidatePath("/admin/strategies");
  revalidatePath("/strategies");
  revalidatePath("/dashboard");
}
