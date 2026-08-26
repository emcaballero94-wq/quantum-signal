import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * El cliente de navegador (lib/supabase/client.ts, createBrowserClient de
 * @supabase/ssr) NUNCA configura un callback de accessToken para
 * Realtime -- se confirmó leyendo el código fuente instalado
 * (node_modules/@supabase/ssr/dist/module/createBrowserClient.js): solo
 * pasa `global.headers` y opciones de `auth`, nada de `realtime`. Sin este
 * paso, el WebSocket de Realtime se conecta con el rol implícito de la
 * publishable key (equivalente a `anon`), así que dentro de las policies
 * de RLS `auth.uid()` sería null y `signals_read_if_entitled`
 * (02-esquema-base-datos.md) nunca matchearía -- Realtime no fallaría con
 * un error visible, simplemente no entregaría ninguna fila a nadie.
 *
 * `supabase.realtime.setAuth(token)` es el método real para esto --
 * confirmado leyendo el .d.ts instalado
 * (node_modules/@supabase/realtime-js/dist/module/RealtimeClient.d.ts):
 * "Sets the JWT access token used for channel subscription authorization
 * and Realtime RLS." Ver 07-fase5-realtime.md, decisión técnica 2, para
 * el detalle completo de por qué este paso es imprescindible y no un
 * añadido defensivo opcional.
 */
export async function primeRealtimeAuth(
  supabase: SupabaseClient<Database>
): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  await supabase.realtime.setAuth(session?.access_token ?? null);
}

/**
 * Mantiene el token de Realtime sincronizado mientras el componente sigue
 * montado: un dashboard abierto varias horas no debe perder autorización
 * cuando el access token original expira y @supabase/ssr lo renueva
 * (autoRefreshToken). Llamar DESPUÉS de primeRealtimeAuth + subscribe();
 * no hace falta recrear el canal en cada refresh, solo reenviar el token
 * nuevo sobre la misma conexión.
 */
export function watchRealtimeAuth(supabase: SupabaseClient<Database>): () => void {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(() => {
    void primeRealtimeAuth(supabase);
  });
  return () => subscription.unsubscribe();
}
