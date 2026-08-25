import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/shared/AppSidebar";
import { createClient } from "@/lib/supabase/server";

// Shell compartido por Dashboard/Estrategias/Señales/Suscripción — réplica
// de .shell (sidebar 232px + main) de los wireframes de Fase 1. A
// diferencia del wireframe (un lienzo fijo de 1440px), acá el layout es
// fluido: la sidebar mantiene su ancho fijo de 232px y el main ocupa el
// resto del viewport. No se trabajaron breakpoints de mobile/tablet en
// esta fase — el producto de referencia (Bloomberg/TradingView/Linear) es
// desktop-first, igual que los wireframes aprobados; queda para una pasada
// de pulido posterior si hace falta.
//
// Autenticación: la validación real ya la hace middleware.ts en cada
// request. Esta segunda verificación es la capa de defensa recomendada por
// Supabase para Server Components (ver comentario original de Fase 2).
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; email?: string } | undefined;

  if (!claims) {
    redirect("/login");
  }

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", claims.sub ?? "")
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", claims.sub ?? "")
      .eq("status", "active")
      .maybeSingle(),
  ]);

  const userName =
    profile?.full_name?.trim() ||
    profile?.email?.split("@")[0] ||
    claims.email?.split("@")[0] ||
    "Usuario";
  const planLabel = subscription?.plan
    ? `PLAN ${subscription.plan.toUpperCase()}`
    : "SIN SUSCRIPCIÓN";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AppSidebar userName={userName} planLabel={planLabel} />
      <main className="flex min-w-0 flex-1 flex-col gap-8 px-9 pb-12 pt-7">
        {children}
      </main>
    </div>
  );
}
