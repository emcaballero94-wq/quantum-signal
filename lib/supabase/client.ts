import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

/**
 * Cliente Supabase para Client Components. Usa la publishable key: es
 * segura de exponer al navegador porque toda autorización real la impone
 * RLS en la base de datos, no este cliente (ver 02-esquema-base-datos.md).
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}
