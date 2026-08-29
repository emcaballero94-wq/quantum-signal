import { timingSafeEqual } from "node:crypto";

/**
 * Verifica el header `X-Telegram-Bot-Api-Secret-Token` contra
 * `TELEGRAM_WEBHOOK_SECRET`. Verificado contra la documentación oficial
 * de la Bot API (`setWebhook`): admite un `secret_token` de 1-256
 * caracteres (`A-Z`, `a-z`, `0-9`, `_`, `-`) que Telegram reenvía tal
 * cual en ese header en cada llamada al webhook -- es el mecanismo
 * documentado para confirmar que la request viene realmente de Telegram
 * y no de un tercero que adivinó la URL. Análogo a `X-Bridge-Key` para el
 * puente MT5 (services/mt5-bridge/auth.ts).
 *
 * A diferencia de `X-Bridge-Key` (hasheada, guardada en una tabla que
 * soporta múltiples keys activas y revocación por fila), este secreto es
 * único y estático -- un bot tiene un solo webhook, registrado una vez
 * vía `setWebhook` (ver lib/telegram/client.ts) -- así que un valor de
 * entorno alcanza; no hace falta una tabla para esto. `timingSafeEqual`
 * de todos modos, mismo criterio de no filtrar por temporización cuánto
 * del secreto coincide.
 */
export function verifyTelegramWebhookSecret(headerValue: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected || !headerValue) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const incomingBuf = Buffer.from(headerValue, "utf8");

  return (
    expectedBuf.length === incomingBuf.length && timingSafeEqual(expectedBuf, incomingBuf)
  );
}
