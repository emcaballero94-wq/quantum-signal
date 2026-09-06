import type { Metadata } from "next";

import { cn } from "@/lib/utils";
import { ActivateSubscriptionForm } from "@/features/admin/components/activate-subscription-form";
import { getAdminUsers, getStrategiesForSelect } from "@/features/admin/queries";
import { formatDateTimeShortEs } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Usuarios — Admin — Quantum Signals",
};

const COLS = "grid-cols-[1.6fr_0.7fr_0.8fr_0.9fr_1fr]";

const PLAN_LABEL: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  elite: "Elite",
};

const SUB_STATUS_LABEL: Record<string, string> = {
  active: "Activa",
  canceled: "Cancelada",
  past_due: "Vencida",
  trialing: "Prueba",
};

// "Ver usuarios" del brief era de solo lectura hasta Fase 8: RLS ya permite
// que un admin LEA cualquier profiles/subscriptions (profiles_select_own_or_admin,
// subscriptions_select_own_or_admin), pero el GRANT de columna de Fase 2
// solo habilita UPDATE de full_name/telegram_chat_id para authenticated --
// role/subscription_tier quedan fuera de ese grant para cualquier usuario,
// admin incluido. Cambiar el ROL de alguien sigue siendo el UPDATE SQL
// manual documentado en el reporte de Fase 3/Fase 6 (ver Riesgos) -- eso no
// cambió. Lo que sí agrega Fase 8: cada fila es ahora un <details> que
// despliega ActivateSubscriptionForm -- activar una suscripción no pasa por
// ese GRANT de columna (es un INSERT en subscriptions/subscription_strategies,
// autorizado por subscriptions_admin_write / subscription_strategies_admin_write,
// no un UPDATE de profiles), así que no choca con el hardening de Fase 2.
export default async function AdminUsersPage() {
  const [users, strategies] = await Promise.all([getAdminUsers(), getStrategiesForSelect()]);
  const adminCount = users.filter((u) => u.role === "admin").length;

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Usuarios</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          {users.length} usuarios registrados · {adminCount} administrador{adminCount === 1 ? "" : "es"}
        </div>
      </div>

      {users.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--border-soft)] bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Todavía no hay usuarios registrados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[var(--border-soft)] bg-card">
          <div className={cn("grid items-center gap-2.5 bg-popover px-[18px] py-[13px]", COLS)}>
            {["Usuario", "Rol", "Plan", "Suscripción", "Registrado"].map((label) => (
              <span
                key={label}
                className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-faint)]"
              >
                {label}
              </span>
            ))}
          </div>
          {users.map((user) => (
            <details
              key={user.id}
              className="group border-b border-[var(--border-soft)] last:border-b-0"
            >
              <summary
                className={cn(
                  "grid cursor-pointer items-center gap-2.5 px-[18px] py-[13px] marker:content-none [&::-webkit-details-marker]:hidden",
                  COLS
                )}
              >
                <div className="flex items-center gap-2">
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    className="shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  >
                    <path d="M3 1.5 7.5 5 3 8.5" />
                  </svg>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-semibold">
                      {user.full_name?.trim() || user.email.split("@")[0]}
                    </span>
                    <span className="text-[11.5px] text-muted-foreground">{user.email}</span>
                  </div>
                </div>
                <span
                  className={cn(
                    "w-fit rounded-md px-2.5 py-1 text-[11px] font-bold tracking-[0.03em]",
                    user.role === "admin"
                      ? "bg-primary/[0.14] text-primary"
                      : "bg-popover text-muted-foreground"
                  )}
                >
                  {user.role === "admin" ? "ADMIN" : "USUARIO"}
                </span>
                <span className="text-[13px]">
                  {user.subscription ? PLAN_LABEL[user.subscription.plan] ?? user.subscription.plan : "—"}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {user.subscription
                    ? SUB_STATUS_LABEL[user.subscription.status] ?? user.subscription.status
                    : "Sin suscripción"}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {formatDateTimeShortEs(user.created_at)}
                </span>
              </summary>
              <div className="border-t border-[var(--border-soft)] bg-popover/50 px-[18px] py-3.5">
                <ActivateSubscriptionForm userId={user.id} strategies={strategies} />
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
