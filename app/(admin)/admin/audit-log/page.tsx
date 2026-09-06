import type { Metadata } from "next";

import { getAdminAuditLog } from "@/features/admin/queries";
import { formatDateTimeShortEs } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Auditoría — Admin — Quantum Signals",
};

const ACTION_LABEL: Record<string, string> = {
  create_strategy: "Estrategia creada",
  set_strategy_status: "Estado de estrategia cambiado",
  activate_subscription: "Suscripción activada",
};

const TARGET_TABLE_LABEL: Record<string, string> = {
  strategies: "strategies",
  subscriptions: "subscriptions",
};

// Vista de solo lectura sobre admin_audit_log (Fase 8) -- sin filtros ni
// paginación todavía, a propósito: 50 filas más recientes alcanzan para el
// volumen actual de acciones de admin. Antes de agregar paginación real
// (cursor por created_at) esperar a que el volumen lo justifique.
export default async function AdminAuditLogPage() {
  const entries = await getAdminAuditLog(50);

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Auditoría</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          Últimas {entries.length} acciones de administración.
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Todavía no hay acciones registradas.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-[14px] border border-[var(--border-soft)] bg-card px-4 py-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-semibold">
                  {ACTION_LABEL[entry.action] ?? entry.action}
                </span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {formatDateTimeShortEs(entry.created_at)}
                </span>
              </div>
              <div className="mt-1 text-[12.5px] text-muted-foreground">
                {entry.actor?.full_name?.trim() || entry.actor?.email || "Usuario eliminado"}
                {" · "}
                {TARGET_TABLE_LABEL[entry.target_table] ?? entry.target_table}
                {entry.target_id ? ` #${entry.target_id.slice(0, 8)}` : ""}
              </div>
              {(entry.before_data !== null || entry.after_data !== null) && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-primary">
                    Ver detalle
                  </summary>
                  <pre className="mt-1.5 overflow-x-auto rounded-md bg-popover p-2.5 font-mono text-[11px] leading-relaxed">
                    {JSON.stringify(
                      { antes: entry.before_data, despues: entry.after_data },
                      null,
                      2
                    )}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
