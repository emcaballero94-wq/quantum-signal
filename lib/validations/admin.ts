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
