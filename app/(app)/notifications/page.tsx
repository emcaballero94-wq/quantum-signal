import type { Metadata } from "next";

import { TelegramLinkPanel } from "@/features/notifications/components/TelegramLinkPanel";
import { getTelegramLinkStatus } from "@/features/notifications/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Notificaciones — Quantum Signals",
};

/**
 * "Notificaciones" (Fase 7) -- hoy solo Telegram. notification_log.channel
 * ya deja lugar para whatsapp/push/email (ver 02-esquema-base-datos.md),
 * pero esta página no inventa toggles para canales que todavía no existen
 * -- mismo criterio que subscription/page.tsx con Stripe.
 */
export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string } | undefined;

  const { linked } = claims?.sub
    ? await getTelegramLinkStatus(supabase, claims.sub)
    : { linked: false };

  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || null;

  return (
    <>
      <div>
        <h1 className="text-xl font-bold">Notificaciones</h1>
        <div className="mt-1 text-[13px] text-muted-foreground">
          Elegí cómo te avisamos de tus señales
        </div>
      </div>

      <div className="max-w-lg rounded-[14px] border border-[var(--border-soft)] bg-card p-6">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
          Telegram
        </span>
        <div className="mt-3">
          <TelegramLinkPanel linked={linked} botUsername={botUsername} />
        </div>
      </div>
    </>
  );
}
