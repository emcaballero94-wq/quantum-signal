import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

// Placeholder de entrada hasta que la Fase 3 construya la landing/marketing
// real. Redirige según el estado de sesión — nunca deja el scaffold por
// defecto de create-next-app en producción.
export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  redirect(data?.claims ? "/dashboard" : "/login");
}
