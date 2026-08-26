import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Cliente Supabase con la service_role key: ignora RLS por completo.
 *
 * USO EXCLUSIVO: Route Handlers de confianza sin sesión de usuario -- el
 * puente MT5 (Fase 4) y, más adelante, el webhook de Stripe (Fase 8).
 * Nunca en Server/Client Components ni en nada que responda a una request
 * de un usuario autenticado normal: para eso están lib/supabase/server.ts
 * y client.ts, que sí respetan RLS (ver 02-esquema-base-datos.md).
 *
 * El import "server-only" de arriba no es decorativo: si este archivo
 * llegara a importarse -- directa o transitivamente -- desde un Client
 * Component, `next build` falla en vez de filtrar la service_role key al
 * bundle del navegador.
 *
 * No usa @supabase/ssr (no hay cookies de sesión que leer/escribir acá):
 * es un cliente server-to-server plano, tal como Supabase documenta el
 * uso de la service_role key.
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el " +
        "entorno. La service_role key no se puede obtener por API -- se " +
        "copia a mano desde Supabase Dashboard → Project Settings → API " +
        "→ service_role key (ver .env.example)."
    );
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
