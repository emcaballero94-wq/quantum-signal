import { createHash, timingSafeEqual } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Valida el header X-Bridge-Key contra public.api_keys (Fase 1, decisión
 * 08: una sola API key hasheada por instancia de puente, no por
 * estrategia -- un único EA reporta eventos de todas las estrategias de
 * la cuenta maestra). El hash se compara en tiempo constante
 * (timingSafeEqual) para no filtrar por temporización cuánta parte del
 * hash coincide -- práctica estándar al validar secretos de alta entropía.
 *
 * SHA-256, no bcrypt: esta key no es una contraseña de baja entropía
 * elegida por un humano, es un valor aleatorio de 256 bits generado una
 * sola vez. Un hash determinístico rápido es lo apropiado -- permite
 * comparar contra todas las keys activas sin pagar el costo (deliberado)
 * de un algoritmo lento pensado para frenar fuerza bruta de contraseñas.
 */
export async function verifyBridgeKey(
  supabase: SupabaseClient<Database>,
  headerValue: string | null
): Promise<boolean> {
  if (!headerValue) return false;

  const incomingHash = createHash("sha256").update(headerValue, "utf8").digest();

  const { data: keys, error } = await supabase
    .from("api_keys")
    .select("id, key_hash")
    .is("revoked_at", null);

  if (error || !keys) return false;

  const matched = keys.find((key) => {
    const storedHash = Buffer.from(key.key_hash, "hex");
    // timingSafeEqual exige igual longitud -- si no coincide, no es esta key.
    return storedHash.length === incomingHash.length && timingSafeEqual(storedHash, incomingHash);
  });

  if (!matched) return false;

  // Se espera (no fire-and-forget): en un runtime serverless la función
  // puede congelarse apenas se envía la respuesta, así que una escritura
  // "en segundo plano" sin await podría no llegar a completarse nunca. Es
  // una sola UPDATE por primary key -- rápida, no viola "responder 200 de
  // inmediato" (Fase 1, decisión 7), que apunta a no bloquear por trabajo
  // lento como notificaciones (Fase 7), no a evitar todo await.
  await supabase
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", matched.id);

  return true;
}
