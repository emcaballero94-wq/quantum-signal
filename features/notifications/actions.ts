"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type TelegramLinkActionState = { error?: string; token?: string } | null;

// Vigencia del token de vinculación: elegido por producto (no es una
// constante de la API de Telegram) -- alcanza para que el usuario cambie
// a la app de Telegram y toque "Iniciar" sin apuro, pero acota la ventana
// si el link llegara a filtrarse (captura de pantalla, portapapeles
// compartido, etc.). Varios tokens vigentes a la vez para el mismo
// usuario no son un problema: el primero que se use vincula la cuenta, el
// resto simplemente expira sin efecto (ver LinkResult en
// services/telegram/link-account.ts) -- no hace falta invalidar los
// anteriores al generar uno nuevo.
const TOKEN_TTL_MINUTES = 15;

/**
 * Genera un token de un solo uso para el deep link de Telegram
 * (t.me/<bot>?start=<token>) -- inserta en telegram_link_tokens con el
 * cliente normal (RLS: telegram_link_tokens_insert_own exige
 * user_id = auth.uid(), ver migración add_telegram_link_tokens), el mismo
 * criterio que el resto de la app: nunca service-role para algo que un
 * usuario autenticado ya puede hacer sobre sus propios datos.
 *
 * charset base64url (A-Z a-z 0-9 - _) para que el token entre tal cual en
 * el payload del deep link -- mismo charset que valida
 * lib/validations/telegram.ts (START_PAYLOAD_PATTERN), verificado contra
 * la documentación de Deep Linking de Telegram.
 */
export async function generateTelegramLinkToken(): Promise<TelegramLinkActionState> {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string } | undefined;
  if (!claims?.sub) {
    return { error: "Tu sesión expiró. Iniciá sesión de nuevo." };
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MINUTES * 60_000).toISOString();

  const { error } = await supabase.from("telegram_link_tokens").insert({
    user_id: claims.sub,
    token,
    expires_at: expiresAt,
  });

  if (error) {
    console.error("[notifications] no se pudo generar el token de Telegram:", error.message);
    return { error: "No se pudo generar el link. Probá de nuevo." };
  }

  revalidatePath("/notifications");
  return { token };
}

/**
 * Desvincula Telegram -- UPDATE de profiles.telegram_chat_id a null sobre
 * la propia fila (profiles_update_own_or_admin ya lo permite, columna
 * escribible por el dueño desde Fase 2). Form action plano sin
 * useActionState, mismo criterio que setStrategyStatus: un toggle de un
 * solo campo sin nada que validar en el cliente.
 */
export async function disconnectTelegram(): Promise<void> {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string } | undefined;
  if (!claims?.sub) return;

  const { error } = await supabase
    .from("profiles")
    .update({ telegram_chat_id: null })
    .eq("id", claims.sub);
  if (error) throw error;

  revalidatePath("/notifications");
}
