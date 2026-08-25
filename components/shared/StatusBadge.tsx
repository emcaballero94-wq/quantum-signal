import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "buy"
  | "sell"
  | "open"
  | "partial"
  | "closed"
  | "active"
  | "paused";

const LABELS: Record<BadgeVariant, string> = {
  buy: "BUY",
  sell: "SELL",
  open: "Abierta",
  partial: "Parcial",
  closed: "Cerrada",
  active: "● Activa",
  paused: "● Pausada",
};

// Mapeo 1:1 con .badge.* de wireframes/{Main,Strategy,Signal}.dc.html:
// color de texto + fondo "soft" (14% opacidad) del mismo tono.
const STYLES: Record<BadgeVariant, string> = {
  buy: "text-success bg-success/[0.14]",
  sell: "text-destructive bg-destructive/[0.14]",
  open: "text-primary bg-primary/[0.14]",
  partial: "text-warning bg-warning/[0.14]",
  closed: "text-muted-foreground bg-popover",
  active: "text-success bg-success/[0.14]",
  paused: "text-[var(--text-faint)] bg-popover",
};

export function StatusBadge({
  variant,
  children,
  className,
}: {
  variant: BadgeVariant;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-md px-2.5 py-1 text-[11px] font-bold tracking-[0.03em]",
        STYLES[variant],
        className
      )}
    >
      {children ?? LABELS[variant]}
    </span>
  );
}

/** Variante "punto + texto" usada en la grilla de estrategias (distinta del
 * badge de arriba, que se usa en el header de detalle de estrategia — ver
 * wireframes/Main.dc.html .status-dot vs. wireframes/Strategy.dc.html
 * .badge.active). */
export function StrategyStatusDot({
  status,
}: {
  status: "active" | "paused" | "stopped";
}) {
  const isActive = status === "active";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[5px] text-[11px] font-semibold",
        isActive ? "text-success" : "text-[var(--text-faint)]"
      )}
    >
      <span
        className={cn(
          "size-[6px] rounded-full",
          isActive ? "bg-success" : "bg-[var(--text-faint)]"
        )}
      />
      {isActive ? "Activa" : status === "paused" ? "Pausada" : "Detenida"}
    </span>
  );
}
