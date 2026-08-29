import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { sendTelegramMessage } from "@/lib/telegram/client";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { parseStartPayload, telegramUpdateSchema } from "@/lib/validations/telegram";
import { completeTelegramLink } from "@/services/telegram/link-account";
import { verifyTelegramWebhookSecret } from "@/services/telegram/verify-webhook";

/**
 * Recibe los updates del bot de Telegram (registrado una vez vía
 * setTelegramWebhook, ver lib/telegram/client.ts). Hoy solo procesa el
 * paso "/start <token>" del deep link de vinculación (ver
 * lib/validations/telegram.ts, services/telegram/link-account.ts) -- el
 * envío de señales es unidireccional y saliente
 * (services/notifications/dispatch.ts), no pasa por acá.
 *
 * Mismo patrón que app/api/mt5/webhook/route.ts: sin sesión de usuario (la
 * request la origina Telegram, no un navegador), autenticación por header
 * (X-Telegram-Bot-Api-Secret-Token en vez de X-Bridge-Key, ver
 * verify-webhook.ts) y cliente service-role para escribir
 * profiles/telegram_link_tokens sin pasar por RLS de usuario.
 *
 * Idempotencia: un update reintentado por Telegram (mismo update_id, si
 * este endpoint tardó o no respondió 200 a tiempo) vuelve a llamar
 * completeTelegramLink con el mismo token -- que ya es seguro de repetir
 * por diseño (used_at ya quedó marcado la primera vez, ver el
 * discriminated union LinkResult en link-account.ts). No hace falta una
 * tabla de deduplicación de update_id para esto.
 */
export async function POST(request: NextRequest) {
  const secretOk = verifyTelegramWebhookSecret(
    request.headers.get("X-Telegram-Bot-Api-Secret-Token")
  );
  if (!secretOk) {
    return NextResponse.json(
      { ok: false, error: "X-Telegram-Bot-Api-Secret-Token inválido o ausente." },
      { status: 401 }
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Body inválido: se esperaba JSON." }, { status: 400 });
  }

  const parsed = telegramUpdateSchema.safeParse(json);
  if (!parsed.success) {
    // Un update de un tipo que ni siquiera matchea el shape mínimo (foto,
    // sticker, callback_query, etc. -- ver el comentario de
    // telegramUpdateSchema) no es un caso que este bot necesite manejar,
    // pero tampoco es un error de Telegram: 200 para que no reintente
    // indefinidamente algo que este endpoint nunca va a procesar.
    return NextResponse.json({ ok: true });
  }

  const { message } = parsed.data;
  if (!message?.text) {
    return NextResponse.json({ ok: true });
  }

  const chatId = String(message.chat.id);
  const token = parseStartPayload(message.text);

  // Cualquier texto que no sea "/start <token-válido>" (incluido un
  // "/start" a secas, o charla normal) -- se responde con una guía en vez
  // de ignorarlo en silencio, para que el bot no parezca "muerto" a un
  // usuario que le escribió algo. No se le inventa manejo más allá de
  // esto (sin comandos adicionales, sin eco de mensajes) -- el brief no
  // pide un chatbot, solo notificaciones salientes.
  if (!token) {
    const result = await sendTelegramMessage(
      chatId,
      "Para vincular tu cuenta de Quantum Signals, generá el link desde tu panel (Notificaciones → Conectar Telegram) y abrilo desde acá."
    );
    if (!result.ok) {
      console.error(`[telegram webhook] no se pudo responder a chat ${chatId}: ${result.error}`);
    }
    return NextResponse.json({ ok: true });
  }

  const supabase = createServiceRoleClient();
  const linkResult = await completeTelegramLink(supabase, token, message.chat.id);

  const replyText = linkResult.ok
    ? "✅ Tu cuenta de Quantum Signals quedó vinculada. A partir de ahora vas a recibir tus señales acá."
    : {
        not_found:
          "No pudimos validar ese link. Generá uno nuevo desde tu panel (Notificaciones → Conectar Telegram).",
        expired:
          "⏰ Ese link para vincular tu cuenta venció. Generá uno nuevo desde tu panel (Notificaciones → Conectar Telegram).",
        already_used:
          "Ese link ya se usó. Si necesitás vincular otra cuenta, generá un link nuevo desde tu panel.",
        db_error: "Ocurrió un error vinculando tu cuenta. Probá de nuevo en un momento.",
      }[linkResult.reason];

  const sendResult = await sendTelegramMessage(chatId, replyText);
  if (!sendResult.ok) {
    console.error(`[telegram webhook] no se pudo responder a chat ${chatId}: ${sendResult.error}`);
  }

  return NextResponse.json({ ok: true });
}

// GET explícito en 405: mismo criterio que app/api/mt5/webhook/route.ts --
// ayuda a diagnosticar una URL mal pegada en setWebhook.
export async function GET() {
  return NextResponse.json({ ok: false, error: "Method Not Allowed. Usar POST." }, { status: 405 });
}
