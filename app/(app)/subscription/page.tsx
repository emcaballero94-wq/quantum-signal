import type { Metadata } from "next";

import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Suscripción — Quantum Signals",
};

// Placeholder mínimo — evita un link roto en la sidebar. Sin contenido de
// facturación/gestión de plan real: eso es Fase 8 (Stripe). Solo muestra
// el estado actual leído de la base (honesto: "Sin suscripción activa" si
// no hay ninguna, en vez de inventar un estado).
export default async function SubscriptionPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string } | undefined;

  const { data: subscription } = claims?.sub
    ? await supabase
        .from("subscriptions")
        .select("plan, status, current_period_end")
        .eq("user_id", claims.sub)
        .eq("status", "active")
        .maybeSingle()
    : { data: null };

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Suscripción</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          Gestión de plan y facturación
        </div>
      </div>

      <div className="max-w-lg rounded-[14px] border border-[var(--border-soft)] bg-card p-6">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
          Plan actual
        </span>
        <p className="mt-2 text-lg font-semibold">
          {subscription ? `Plan ${subscription.plan}` : "Sin suscripción activa"}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          La gestión completa de planes y pagos (Stripe) todavía no está
          disponible — llega en una fase posterior del roadmap. Por ahora
          esta página solo confirma tu estado actual para que el enlace de
          la barra lateral no quede roto.
        </p>
      </div>
    </>
  );
}
