import { createClient } from "@/lib/supabase/server";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

type LogAdminActionParams = {
  actorId: string;
  action: string;
  targetTable: string;
  targetId: string | null;
  before: unknown;
  after: unknown;
};

/**
 * Escribe una entrada en admin_audit_log — llamado desde la misma Server
 * Action que hace el cambio real, con la sesión normal del admin (no
 * service role): la policy `admin_audit_log_insert_admin` exige
 * `actor_id = auth.uid()`, así que no hay forma de que un admin registre
 * una acción a nombre de otro (10-fase8-audit-log.md).
 *
 * No lanza — devuelve `{ error }` para que el caller decida cómo avisar
 * (mismo criterio que el resto del código: nunca ocultar un fallo parcial
 * detrás de un mensaje de éxito genérico, ver Fase 6 para el precedente
 * con strategy_metrics).
 */
export async function logAdminAction(
  supabase: ServerSupabase,
  params: LogAdminActionParams
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("admin_audit_log").insert({
    actor_id: params.actorId,
    action: params.action,
    target_table: params.targetTable,
    target_id: params.targetId,
    before_data: params.before as never,
    after_data: params.after as never,
  });

  if (error) {
    console.error(
      `[admin] audit log falló para acción "${params.action}":`,
      error.message
    );
    return { error: error.message };
  }
  return { error: null };
}
