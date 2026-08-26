import { z } from "zod";

/**
 * Contrato del payload que envía el EA puente (mt5-bridge/QuantumSignalsBridge.mq5)
 * al Route Handler. Un solo evento MQL5 -- OnTradeTransaction() -- se
 * clasifica dentro del EA en uno de estos cuatro casos antes de armar el
 * POST; ver quantum-signals/03-flujo-mt5-bridge.md para el árbol de
 * decisión completo (fuente: docs oficiales de MQL5, no inventado).
 *
 * Cada variante solo pide los campos que ese caso puede conocer de verdad:
 * un "modify" no tiene deal/profit (no hubo deal, solo cambió SL/TP);
 * un "open" no tiene profit (recién abre, no hay resultado todavía).
 */

// Los tickets de MT5 (posición y deal) son enteros positivos que en la
// práctica entran cómodos en un `number` de JS (Number.MAX_SAFE_INTEGER
// ~9x10^15; los tickets reales rondan 6-10 dígitos). Se documenta como
// supuesto -- no se fuerza un tipo bigint en el JSON del payload.
const ticket = z.number().int().positive();

const base = {
  strategy: z.string().min(1), // nombre de public.strategies.name (unique, ver decisión 1)
  position_ticket: ticket, // MqlTradeTransaction.position -- identidad estable (Fase 1, decisión 02)
  time: z.iso.datetime({ offset: true }),
};

export const OpenPayloadSchema = z.object({
  action: z.literal("open"),
  ...base,
  symbol: z.string().min(1),
  type: z.enum(["BUY", "SELL"]),
  entry: z.number().positive(),
  sl: z.number().positive().nullable(),
  tp: z.number().positive().nullable(),
  volume: z.number().positive(),
  deal_ticket: ticket, // MqlTradeTransaction.deal del DEAL_ENTRY_IN
});

export const ModifyPayloadSchema = z.object({
  action: z.literal("modify"),
  ...base,
  sl: z.number().positive().nullable(),
  tp: z.number().positive().nullable(),
});

export const PartialClosePayloadSchema = z.object({
  action: z.literal("partial_close"),
  ...base,
  deal_ticket: ticket, // deal DEAL_ENTRY_OUT/OUT_BY que generó el cierre parcial
  price: z.number().positive(), // HistoryDealGetDouble(deal, DEAL_PRICE)
  volume: z.number().positive(), // volumen cerrado en ESTE deal, no el remanente
  profit: z.number(), // HistoryDealGetDouble(deal, DEAL_PROFIT) -- puede ser negativo
});

export const FullClosePayloadSchema = z.object({
  action: z.literal("full_close"),
  ...base,
  deal_ticket: ticket,
  price: z.number().positive(),
  profit: z.number(),
});

export const Mt5WebhookPayloadSchema = z.discriminatedUnion("action", [
  OpenPayloadSchema,
  ModifyPayloadSchema,
  PartialClosePayloadSchema,
  FullClosePayloadSchema,
]);

export type Mt5WebhookPayload = z.infer<typeof Mt5WebhookPayloadSchema>;
export type OpenPayload = z.infer<typeof OpenPayloadSchema>;
export type ModifyPayload = z.infer<typeof ModifyPayloadSchema>;
export type PartialClosePayload = z.infer<typeof PartialClosePayloadSchema>;
export type FullClosePayload = z.infer<typeof FullClosePayloadSchema>;
