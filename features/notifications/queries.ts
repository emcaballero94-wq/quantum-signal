import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Estado de vinculación de Telegram para /notifications. Un solo booleano
 * alcanza -- profiles.telegram_chat_id es la única fuente de verdad (ver
 * services/telegram/link-account.ts); no hay una tabla de "conexiones" más
 * rica todavía porque Telegram es hoy el único canal implementado
 * (notification_log.channel ya modela whatsapp/push/email para cuando
 * existan, pero no hay nada que consultar de esos todavía).
 */
export async function getTelegramLinkStatus(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{ linked: boolean }> {
  const { data } = await supabase
    .from("profiles")
    .select("telegram_chat_id")
    .eq("id", userId)
    .maybeSingle();

  return { linked: Boolean(data?.telegram_chat_id) };
}
