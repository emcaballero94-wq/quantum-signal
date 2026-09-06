"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { activateSubscription, type AdminActionState } from "@/features/admin/actions";
import type { StrategyOption } from "@/types/domain";

const PLAN_OPTIONS = [
  { value: "starter", label: "Starter — 1 estrategia" },
  { value: "pro", label: "Pro — hasta 5 estrategias" },
  { value: "elite", label: "Elite — todas las estrategias" },
] as const;

type Plan = (typeof PLAN_OPTIONS)[number]["value"];

/** Radio para Starter (exactamente 1, forzado por la propia UI) y checkbox
 * para Pro (1 a 5, la UI no impone el máximo -- lo valida el server y
 * muestra el error de fieldErrors.strategyIds si se pasa). Elite no
 * muestra el checklist: no usa subscription_strategies (ver
 * activateSubscription en features/admin/actions.ts). */
export function ActivateSubscriptionForm({
  userId,
  strategies,
}: {
  userId: string;
  strategies: StrategyOption[];
}) {
  const [state, formAction, isPending] = useActionState<AdminActionState, FormData>(
    activateSubscription,
    null
  );
  const [plan, setPlan] = useState<Plan>("starter");

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="userId" value={userId} />

      {state?.error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
          {state.success}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
          Plan
        </label>
        <select
          name="plan"
          value={plan}
          onChange={(e) => setPlan(e.target.value as Plan)}
          className="h-8 rounded-md border border-[var(--border-soft)] bg-background px-2 text-[13px]"
        >
          {PLAN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {plan !== "elite" && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
            Estrategias ({plan === "starter" ? "elegí 1" : "elegí hasta 5"})
          </span>
          {strategies.length === 0 ? (
            <p className="text-xs text-muted-foreground">Todavía no hay estrategias creadas.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {strategies.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-[13px]">
                  <input
                    type={plan === "starter" ? "radio" : "checkbox"}
                    name="strategyIds"
                    value={s.id}
                    required={plan === "starter"}
                  />
                  {s.name}
                  {s.status !== "active" && (
                    <span className="text-[11px] text-muted-foreground">(pausada)</span>
                  )}
                </label>
              ))}
            </div>
          )}
          {state?.fieldErrors?.strategyIds && (
            <p className="text-xs text-destructive">{state.fieldErrors.strategyIds[0]}</p>
          )}
        </div>
      )}

      <Button type="submit" size="sm" disabled={isPending} className="self-start">
        {isPending ? "Activando…" : "Activar suscripción"}
      </Button>
    </form>
  );
}
