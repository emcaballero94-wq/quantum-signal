"use client";

import { useActionState, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createStrategy, type AdminActionState } from "@/features/admin/actions";
import { TIMEFRAMES } from "@/lib/validations/admin";
import { cn } from "@/lib/utils";

const FIELD_CLASSNAME =
  "w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1.5 text-base shadow-xs " +
  "outline-none transition-[color,box-shadow] md:text-sm dark:bg-input/30 " +
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const SELECT_CLASSNAME = cn("h-9", FIELD_CLASSNAME);
const TEXTAREA_CLASSNAME = cn("resize-none", FIELD_CLASSNAME);

/**
 * Formulario "Crear estrategia" -- misma convención que login-form.tsx:
 * Server Action + useActionState, Zod del lado del servidor
 * (createStrategySchema), errores por campo debajo de cada input.
 *
 * El hint bajo "Nombre" no es decorativo: services/mt5-bridge/handle-event.ts
 * resuelve la estrategia de cada evento real por `.eq("name",
 * payload.strategy)` -- un match exacto de string contra el nombre que el
 * EA manda, que a su vez sale de `StrategyMagicMap` (input del EA en
 * MetaTrader, fuera de esta app). Si el nombre acá no coincide carácter
 * por carácter con esa configuración, la estrategia queda creada pero
 * nunca va a recibir señales reales -- y en silencio, sin error visible
 * (mismo comportamiento documentado en el reporte de Fase 4).
 */
export function CreateStrategyForm() {
  const [state, formAction, isPending] = useActionState<AdminActionState, FormData>(
    createStrategy,
    null
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      {state?.success && (
        <p className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
          {state.success}
        </p>
      )}
      {state?.error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" placeholder="Alpha NQ" required maxLength={100} />
          <p className="text-[11px] text-muted-foreground">
            Debe coincidir exacto con el nombre configurado en StrategyMagicMap del EA puente.
          </p>
          {state?.fieldErrors?.name && (
            <p className="text-xs text-destructive">{state.fieldErrors.name[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="symbol">Símbolo</Label>
          <Input id="symbol" name="symbol" placeholder="US100" required maxLength={20} />
          {state?.fieldErrors?.symbol && (
            <p className="text-xs text-destructive">{state.fieldErrors.symbol[0]}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="timeframe">Timeframe</Label>
          <select id="timeframe" name="timeframe" required defaultValue="" className={SELECT_CLASSNAME}>
            <option value="" disabled>
              Elegí un timeframe
            </option>
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>
          {state?.fieldErrors?.timeframe && (
            <p className="text-xs text-destructive">{state.fieldErrors.timeframe[0]}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Descripción (opcional)</Label>
        <textarea
          id="description"
          name="description"
          placeholder="Breve descripción para la página pública de la estrategia"
          maxLength={500}
          rows={3}
          className={TEXTAREA_CLASSNAME}
        />
        {state?.fieldErrors?.description && (
          <p className="text-xs text-destructive">{state.fieldErrors.description[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={isPending} className="w-fit">
        {isPending ? "Creando…" : "Crear estrategia"}
      </Button>
    </form>
  );
}
