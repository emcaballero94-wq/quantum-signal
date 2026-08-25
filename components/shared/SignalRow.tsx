import Link from "next/link";

import { cn } from "@/lib/utils";
import { formatHourMinuteEs, formatPrice } from "@/lib/utils/format";
import { StatusBadge, type BadgeVariant } from "./StatusBadge";
import type { SignalWithStrategy } from "@/types/domain";

// Fila de .signals-list / .list (wireframes/Main.dc.html y
// Signal.dc.html) — mismo patrón visual en ambas páginas, la única
// diferencia es la columna final "Ver →" que solo aparece en /signals
// (showLink). No está entre los 5 componentes nombrados explícitamente en
// 01-fase1-arquitectura-y-decisiones.md, pero evita duplicar esta fila en
// dos páginas — coherente con "estructura de carpetas limpia, sin
// archivos gigantes".

const COLS_WITHOUT_LINK = "grid-cols-[1.4fr_0.7fr_1fr_1fr_1fr_0.9fr_0.9fr]";
const COLS_WITH_LINK = "grid-cols-[1.4fr_0.7fr_1fr_1fr_1fr_0.9fr_0.9fr_0.7fr]";

function statusVariant(status: string): BadgeVariant {
  if (status === "open") return "open";
  if (status === "partial") return "partial";
  return "closed";
}

export function SignalListHeader({ showLink = false }: { showLink?: boolean }) {
  return (
    <div
      className={cn(
        "grid items-center gap-2.5 bg-popover px-[18px] py-[13px]",
        showLink ? COLS_WITH_LINK : COLS_WITHOUT_LINK
      )}
    >
      {["Estrategia", "Tipo", "Entrada", "SL", "TP", "Hora", "Estado"].map((label) => (
        <span
          key={label}
          className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-faint)]"
        >
          {label}
        </span>
      ))}
      {showLink && <span />}
    </div>
  );
}

export function SignalRow({
  signal,
  showLink = false,
}: {
  signal: SignalWithStrategy;
  showLink?: boolean;
}) {
  const symbol = signal.strategy.symbol;
  return (
    <div
      className={cn(
        "grid items-center gap-2.5 border-b border-[var(--border-soft)] px-[18px] py-[13px] last:border-b-0",
        showLink ? COLS_WITH_LINK : COLS_WITHOUT_LINK
      )}
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-[13.5px] font-semibold">{signal.strategy.name}</span>
        <span className="text-[11.5px] text-muted-foreground">
          {symbol} · {signal.strategy.timeframe}
        </span>
      </div>
      <StatusBadge variant={signal.type === "BUY" ? "buy" : "sell"} />
      <span className="font-mono text-[13px]">{formatPrice(signal.entry, symbol)}</span>
      <span className="font-mono text-[13px] text-destructive">
        {formatPrice(signal.sl, symbol)}
      </span>
      <span className="font-mono text-[13px] text-success">
        {formatPrice(signal.tp, symbol)}
      </span>
      <span className="font-mono text-xs text-muted-foreground">
        {formatHourMinuteEs(signal.opened_at)}
      </span>
      <StatusBadge variant={statusVariant(signal.status)} />
      {showLink && (
        <Link
          href={`/signals/${signal.id}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          Ver →
        </Link>
      )}
    </div>
  );
}
