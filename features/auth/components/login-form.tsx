"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithPassword, type AuthActionState } from "@/features/auth/actions";
import { GoogleButton } from "@/features/auth/components/google-button";

const OAUTH_ERROR_COPY: Record<string, string> = {
  google_oauth_not_configured:
    "El inicio de sesión con Google todavía no está configurado en este proyecto.",
  auth_callback_failed: "No se pudo completar el inicio de sesión. Probá de nuevo.",
};

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect_to") ?? "/dashboard";
  const registered = searchParams.get("registered") === "1";
  const oauthError = searchParams.get("error");

  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    signInWithPassword,
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="redirect_to" value={redirectTo} />

      {registered && (
        <p className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
          Cuenta creada. Revisá tu correo para confirmarla y después iniciá sesión.
        </p>
      )}
      {oauthError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {OAUTH_ERROR_COPY[oauthError] ?? "No se pudo completar el inicio de sesión."}
        </p>
      )}
      {state?.error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="vos@ejemplo.com"
          required
        />
        {state?.fieldErrors?.email && (
          <p className="text-xs text-destructive">{state.fieldErrors.email[0]}</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        {state?.fieldErrors?.password && (
          <p className="text-xs text-destructive">{state.fieldErrors.password[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={isPending} className="mt-1">
        {isPending ? "Ingresando…" : "Iniciar sesión"}
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        o
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleButton redirectTo={redirectTo} />

      <p className="text-center text-sm text-muted-foreground">
        ¿No tenés cuenta?{" "}
        <Link href="/register" className="text-primary hover:underline">
          Registrate
        </Link>
      </p>
    </form>
  );
}
