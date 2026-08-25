import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/types/database";

/**
 * Cliente Supabase para Server Components, Server Actions y Route
 * Handlers. Lee/escribe cookies httpOnly de sesión vía next/headers.
 *
 * El `catch` en setAll es intencional y documentado por Supabase: un
 * Server Component puede llamar setAll pero no puede escribir cookies
 * (Next.js solo permite mutar cookies desde Server Actions/Route
 * Handlers). Es inofensivo porque el middleware (lib/supabase/middleware.ts)
 * ya refresca la sesión en cada request.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet, _headers) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ver comentario arriba: seguro de ignorar.
          }
        },
      },
    }
  );
}
