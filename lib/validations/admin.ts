import { z } from "zod";

// Mismos timeframes que ya aparecen en las 4 estrategias reales
// (H1/H4 hoy) mas el resto del set estandar de MT5 -- no se inventa
// nada por fuera de lo que StrategyQuant X/MT5 ya usan.
const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1"] as const;

export const createStrategySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Mínimo 2 caracteres.")
    .max(100, "Máximo 100 caracteres."),
  description: z
    .string()
    .trim()
    .max(500, "Máximo 500 caracteres.")
    .optional()
    .or(z.literal("")),
  symbol: z
    .string()
    .trim()
    .min(2, "Ingresá el símbolo (ej: US100).")
    .max(20, "Máximo 20 caracteres.")
    .transform((s) => s.toUpperCase()),
  timeframe: z.enum(TIMEFRAMES, "Elegí un timeframe válido."),
});

export type CreateStrategyInput = z.infer<typeof createStrategySchema>;
export { TIMEFRAMES };

const PLANS = ["starter", "pro", "elite"] as const;

/** Reglas de entitlement de 02-esquema-base-datos.md (comentario junto a
 * subscription_strategies): Starter = 1 fila; Pro = hasta 5; Elite no
 * necesita filas (signals_read_if_entitled resuelve elite por
 * subscriptions.plan directamente). Se valida acá, antes de tocar la base,
 * para no depender solo del error crudo de Postgres si algún día
 * subscription_strategies gana un check constraint propio. */
export const activateSubscriptionSchema = z
  .object({
    userId: z.uuid("Usuario inválido."),
    plan: z.enum(PLANS, "Elegí un plan válido."),
    strategyIds: z.array(z.uuid()).default([]),
  })
  .superRefine(({ plan, strategyIds }, ctx) => {
    if (plan === "starter" && strategyIds.length !== 1) {
      ctx.addIssue({
        code: "custom",
        message: "El plan Starter requiere exactamente 1 estrategia.",
        path: ["strategyIds"],
      });
    }
    if (plan === "pro" && (strategyIds.length < 1 || strategyIds.length > 5)) {
      ctx.addIssue({
        code: "custom",
        message: "El plan Pro admite entre 1 y 5 estrategias.",
        path: ["strategyIds"],
      });
    }
  });

export type ActivateSubscriptionInput = z.infer<typeof activateSubscriptionSchema>;
export { PLANS };
