import { z } from "zod";

/**
 * Update entrante del webhook de Telegram -- modela SOLO los campos que
 * services/telegram/*.ts realmente consume (mensaje de texto + chat.id),
 * no el objeto Update completo de la Bot API (que cubre fotos, stickers,
 * callback_query, edited_message, channel_post, reacciones, etc.). Un
 * update de un tipo no modelado simplemente no matchea `message` (queda
 * `undefined`) y el Route Handler lo ignora sin error -- ver
 * app/api/telegram/webhook/route.ts. Mismo criterio que "los eventos
 * DELETE se ignoran a propósito" de Fase 5: no se le inventa manejo a un
 * caso que esta app no necesita.
 */
export const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: z
    .object({
      text: z.string().optional(),
      chat: z.object({
        id: z.number(),
      }),
    })
    .optional(),
});

export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;

/**
 * Charset y longitud del parámetro de deep-linking, verificados contra
 * core.telegram.org/bots/features ("Deep Linking"): "A-Z, a-z, 0-9, _ and
 * -", máximo 64 caracteres. El mismo formato se usa como token de
 * vinculación (telegram_link_tokens.token, ver migración
 * add_telegram_link_tokens) -- generado en ese charset a propósito para
 * que siempre quepa en un deep link sin necesitar encoding adicional.
 */
const START_PAYLOAD_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Un deep link de Telegram (`t.me/<bot>?start=<payload>`) llega al bot
 * como el texto exacto `"/start <payload>"` (un solo espacio, verificado
 * contra la misma página) -- un `/start` sin deep link llega como
 * `"/start"` a secas, sin espacio ni payload. Devuelve `null` para
 * cualquier otro texto (incluido un `/start` sin payload, o un payload
 * que no matchea el charset esperado) en vez de intentar interpretarlo.
 */
export function parseStartPayload(text: string | undefined): string | null {
  if (!text) return null;
  const match = /^\/start(?:@\w+)? (.+)$/.exec(text.trim());
  if (!match) return null;
  const payload = match[1].trim();
  return START_PAYLOAD_PATTERN.test(payload) ? payload : null;
}
