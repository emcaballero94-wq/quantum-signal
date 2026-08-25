import { cn } from "@/lib/utils";

/**
 * La caja "eyebrow + valor mono + delta opcional" que se repite en el
 * kpi-grid del Dashboard y en el stat-row de Estrategia (wireframes
 * Main.dc.html .kpi y Strategy.dc.html .stat — mismo patrón visual, con
 * padding/gap ligeramente distinto entre ambos, de ahí el prop `size`).
 */
export function PerformanceWidget({
  label,
  value,
  valueClassName,
  delta,
  deltaTone = "neutral",
  size = "md",
  className,
}: {
  label: string;
  value: React.ReactNode;
  valueClassName?: string;
  delta?: React.ReactNode;
  deltaTone?: "up" | "down" | "neutral";
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-[14px] border border-[var(--border-soft)] bg-card",
        size === "md" ? "gap-2.5 px-5 py-[18px]" : "gap-2 px-[18px] py-4",
        className
      )}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
        {label}
      </span>
      <span
        className={cn(
          "font-mono font-medium tabular-nums",
          size === "md" ? "text-2xl" : "text-xl",
          valueClassName
        )}
      >
        {value}
      </span>
      {delta ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 font-mono text-xs font-semibold",
            deltaTone === "up" && "text-success",
            deltaTone === "down" && "text-destructive",
            deltaTone === "neutral" && "text-muted-foreground"
          )}
        >
          {delta}
        </span>
      ) : null}
    </div>
  );
}
