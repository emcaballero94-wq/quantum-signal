import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

export type LinkResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "expired" | "already_used" | "db_error" };

/**
 * Completa la vinculación de Telegram a partir de un `/start <token>`
 * recibido en el webhook: valida el token contra `telegram_link_tokens`,
 * escribe `profiles.telegram_chat_id`, y recién después marca el token
 * usado. Corre con el cliente service role -- llega desde
 * app/api/telegram/webhook/route.ts, que no tiene sesión de Supabase (la
 * request la origina Telegram, no el navegador del usuario que generó el
 * token) -- mismo motivo por el que el puente MT5 (Fase 4) usa service
 * role en vez del cliente normal.
 *
 * Orden deliberado (perfil primero, token usado después): si el segundo
 * paso fallara, el peor caso es un token técnicamente reutilizable que
 * solo puede volver a fijar el mismo chat_id al mismo usuario (inofensivo)
 * -- el orden inverso arriesgaría "token quemado, vínculo nunca se
 * aplicó", que obliga a generar un token nuevo desde cero.
 */
export async function completeTelegramLink(
  supabase: SupabaseClient<Database>,
  token: string,
  chatId: number
): Promise<LinkResult> {
  const { data: linkToken, error: fetchError } = await supabase
    .from("telegram_link_tokens")
    .select("user_id, expires_at, used_at")
    .eq("token", token)
    .maybeSingle();

  if (fetchError) return { ok: false, reason: "db_error" };
  if (!linkToken) return { ok: false, reason: "not_found" };
  if (linkToken.used_at) return { ok: false, reason: "already_used" };
  if (new Date(linkToken.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }

  const { error: updateProfileError } = await supabase
    .from("profiles")
    .update({ telegram_chat_id: String(chatId) })
    .eq("id", linkToken.user_id);
  if (updateProfileError) return { ok: false, reason: "db_error" };

  const { error: updateTokenError } = await supabase
    .from("telegram_link_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token", token);
  if (updateTokenError) return { ok: false, reason: "db_error" };

  return { ok: true };
}
