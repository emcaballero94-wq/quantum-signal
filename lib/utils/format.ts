// Formateadores compartidos por components/shared/ y las páginas de
// (app)/. Centralizados acá para que el formato de precio/moneda/fecha sea
// idéntico en Dashboard, Estrategias y Señales (y para no repetir la
// tabla de decimales/puntos por símbolo en cada componente).

/**
 * Decimales de precio por símbolo, tal como se ven en los wireframes
 * (US100 → 23450.5, XAUUSD → 2412.30, EURUSD → 1.0842, GBPJPY → 188.420).
 * Las columnas entry/sl/tp son numeric(18,5) en Postgres — Postgres
 * normaliza todo a 5 decimales, así que hace falta esta tabla para
 * recortar de vuelta a la convención de cada instrumento.
 *
 * TODO(Fase 4): reemplazar por el dígitos/"digits" real que reporte el
 * puente MT5 por símbolo, en vez de esta tabla estática de 4 entradas.
 */
const SYMBOL_DECIMALS: Record<string, number> = {
  US100: 1,
  XAUUSD: 2,
  EURUSD: 4,
  GBPJPY: 3,
};

/** Cuántos "puntos" (unidad de riesgo/beneficio en pts que usan los
 * wireframes) equivalen a 1.0 de precio, por símbolo. Ej.: en US100 un
 * punto de índice = 1.0 de precio; en EURUSD (par de 4 decimales) un
 * punto = 0.0001 de precio (10000 puntos por unidad). */
const SYMBOL_POINT_MULTIPLIER: Record<string, number> = {
  US100: 1,
  XAUUSD: 100,
  EURUSD: 10000,
  GBPJPY: 100,
};

export function priceDecimalsForSymbol(symbol: string): number {
  return SYMBOL_DECIMALS[symbol] ?? 5;
}

export function formatPrice(
  value: number | null | undefined,
  symbol: string
): string {
  if (value === null || value === undefined) return "—";
  return value.toFixed(priceDecimalsForSymbol(symbol));
}

export function pointsBetween(a: number, b: number, symbol: string): number {
  const mult = SYMBOL_POINT_MULTIPLIER[symbol] ?? 10 ** priceDecimalsForSymbol(symbol);
  return Math.round(Math.abs(a - b) * mult);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatSignedCurrency(value: number): string {
  const formatted = formatCurrency(Math.abs(value));
  return value >= 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatPercent(
  value: number,
  opts: { signed?: boolean; decimals?: number } = {}
): string {
  const { signed = false, decimals = 1 } = opts;
  const sign = value > 0 && signed ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}

const MESES_ABREV = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DIAS = [
  "domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "viernes 21 de agosto" → se capitaliza el día en el lugar de uso si
 * hace falta (p. ej. al inicio de una oración). Usa UTC: todo el producto
 * muestra horarios en UTC (ver formatSignalTimeEs) para no depender del
 * huso horario del navegador ni del servidor MT5. */
export function formatTodayLongEs(date: Date = new Date()): string {
  return `${DIAS[date.getUTCDay()]} ${date.getUTCDate()} de ${MESES[date.getUTCMonth()]}`;
}

export function capitalize(text: string): string {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}

/** "21 ago, 14:32 UTC" — usado en el panel destacado de una señal. */
export function formatSignalTimeEs(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MESES_ABREV[d.getUTCMonth()]}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} UTC`;
}

/** "14:32" — usado en filas de tabla compactas. */
export function formatHourMinuteEs(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** "21 ago 14:32" — usado en la tabla de "Operaciones recientes". */
export function formatDateTimeShortEs(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MESES_ABREV[d.getUTCMonth()]} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}
