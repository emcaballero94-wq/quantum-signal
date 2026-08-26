import { redirect } from "next/navigation";

import { AdminSidebar } from "@/components/shared/AdminSidebar";
import { createClient } from "@/lib/supabase/server";

// Shell del Admin Panel (Fase 6) -- misma estructura que (app)/layout.tsx
// (sidebar fija + main fluido), con un segundo chequeo que ese layout no
// necesita: rol. middleware.ts ya exige sesión iniciada para /admin (desde
// Fase 2), pero el gating POR ROL se dejó explícitamente para esta fase --
// ver el comentario de lib/supabase/middleware.ts: "El gating de admin por
// rol se deja a Fase 6: RLS ya lo impone a nivel de datos
// (private.is_admin()), así que no hay hueco de seguridad mientras tanto
// -- esto es solo UX." Este layout es exactamente esa pieza de UX: sin él,
// un usuario sin rol admin vería la página (RLS ya le negaría los datos),
// pero con él directamente no llega.
//
// No hay wireframe de Fase 1 para el Admin Panel -- el artifact de
// wireframes (referenciado en 02-esquema-base-datos.md) no fue accesible
// desde este entorno (dominio fuera de la whitelist de red). Se replicó el
// mismo lenguaje visual de (app)/layout.tsx en vez de inventar uno nuevo:
// incoherente con el resto del producto habría sido peor que "sin
// wireframe propio".
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; email?: string } | undefined;

  if (!claims) {
    redirect("/login?redirect_to=%2Fadmin");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", claims.sub ?? "")
    .maybeSingle();

  // RLS es la autorización real (private.is_admin() en cada policy que
  // importa) -- este chequeo es UX, no seguridad: evita que alguien sin
  // rol admin navegue el shell del panel para encontrarse con listas
  // vacías/errores en cada página, y en cambio no llega ni a verlo.
  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  const userName =
    profile?.full_name?.trim() || profile?.email?.split("@")[0] || claims.email?.split("@")[0] || "Admin";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AdminSidebar userName={userName} />
      <main className="flex min-w-0 flex-1 flex-col gap-8 px-9 pb-12 pt-7">{children}</main>
    </div>
  );
}
