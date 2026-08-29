import "server-only";

/**
 * Cliente mínimo de la Bot API de Telegram -- server-only, igual criterio
 * que lib/supabase/service-role.ts: TELEGRAM_BOT_TOKEN es un secreto (con
 * ese token cualquiera puede mandar mensajes en nombre del bot) y nunca
 * debe llegar al bundle del navegador. El import "server-only" de arriba
 * hace que `next build` falle si esto se importa desde un Client
 * Component, en vez de filtrar el token en silencio.
 *
 * Verificado contra la documentación oficial de la Bot API antes de
 * escribir esto (core.telegram.org/bots/api): `sendMessage` toma
 * `chat_id` + `text` (máximo 4096 caracteres). No se usa `parse_mode`
 * (Markdown/HTML) todavía -- no se pudo verificar en este entorno el
 * detalle exacto de qué caracteres hace falta escapar en MarkdownV2 (la
 * documentación es extensa y las llamadas de fetch a esa sección
 * puntual no devolvieron la tabla completa), y un error de escape ahí
 * rompería el envío del mensaje. Texto plano es siempre válido -- se
 * revisita si hace falta formato enriquecido más adelante.
 */

const TELEGRAM_API_BASE = "https://api.telegram.org";
const MAX_MESSAGE_LENGTH = 4096;

export type SendMessageResult = { ok: true } | { ok: false; error: string };

function getBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error(
      "Falta TELEGRAM_BOT_TOKEN en el entorno. Se obtiene hablando con " +
        "@BotFather en Telegram (/newbot) -- no hay API para crear un bot " +
        "nuevo, es un paso manual único (ver .env.example)."
    );
  }
  return token;
}

/**
 * Envía un mensaje de texto plano a un chat de Telegram.
 *
 * No lanza excepción ante un fallo de la API (chat bloqueado, chat_id
 * inválido, etc.) -- devuelve `{ ok: false, error }` para que quien llama
 * (services/notifications/dispatch.ts) pueda registrar el intento en
 * notification_log como 'failed' sin interrumpir el resto de los envíos
 * de ese mismo evento (un chat_id inválido de un usuario no debe impedir
 * que el resto reciba su notificación).
 */
export async function sendTelegramMessage(
  chatId: string,
  text: string
): Promise<SendMessageResult> {
  const token = getBotToken();
  const truncated =
    text.length > MAX_MESSAGE_LENGTH ? text.slice(0, MAX_MESSAGE_LENGTH) : text;

  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: truncated }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return { ok: false, error: `Telegram respondió ${response.status}: ${body}` };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Error de red desconocido.",
    };
  }
}

/**
 * Registra la URL del webhook en Telegram (setWebhook). NO se llama desde
 * ningún camino de la app -- no hay un "startup hook" confiable en
 * serverless (Vercel) para correr esto una sola vez al desplegar, así que
 * es -- a propósito -- un paso manual único por dominio/entorno, igual
 * que la whitelist de WebRequest en el terminal MT5 (Fase 4) o la
 * service_role key (se documenta el curl exacto en el reporte de esta
 * fase, no un botón en el Admin Panel).
 *
 * Se deja acá, no inline en un script aparte, para que el shape del
 * request (incluido el secret_token) esté escrito una sola vez y quede
 * fácil de reutilizar si alguna vez hace falta re-registrar el webhook
 * (rotación de dominio, rotación del secret).
 */
export async function setTelegramWebhook(
  webhookUrl: string,
  secretToken: string
): Promise<SendMessageResult> {
  const token = getBotToken();

  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: webhookUrl, secret_token: secretToken }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return { ok: false, error: `Telegram respondió ${response.status}: ${body}` };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Error de red desconocido.",
    };
  }
}
