import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/types/database";

// Prefijos que exigen sesión iniciada. Todo lo que no matchee acá es
// público (login, registro, callback de OAuth, y la home/landing que
// llegará en Fase 3). El gating de admin por rol ('role' = 'admin') se
// deja a Fase 6: RLS ya lo impone a nivel de datos (private.is_admin()),
// así que no hay hueco de seguridad mientras tanto — esto es solo UX.
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/strategies",
  "/signals",
  "/subscription",
  "/admin",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        },
      },
    }
  );

  // getClaims() verifica el JWT (localmente vía JWKS con claves
  // asimétricas, o contra el servidor de Auth como fallback) — nunca
  // confía en la cookie sin validar. No usar getSession() acá.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    request.nextUrl.pathname.startsWith(prefix)
  );

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect_to", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
