"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  disconnectTelegram,
  generateTelegramLinkToken,
  type TelegramLinkActionState,
} from "@/features/notifications/actions";

/**
 * "Conectar Telegram" de /notifications. `linked` y `botUsername` vienen
 * del Server Component (app/(app)/notifications/page.tsx) -- este
 * componente no lee la base ni el entorno directamente, mismo criterio
 * que AppSidebar (recibe userName/planLabel ya resueltos).
 *
 * Sin Realtime acá (a diferencia de Fase 5): vincular Telegram es una
 * acción puntual del usuario, no un evento de trading que otro proceso
 * escribe en segundo plano. Después de confirmar en la app de Telegram,
 * "Ya lo confirmé" llama a router.refresh() -- re-ejecuta el Server
 * Component y trae `linked` actualizado sin recargar toda la página.
 */
export function TelegramLinkPanel({
  linked,
  botUsername,
}: {
  linked: boolean;
  botUsername: string | null;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState<TelegramLinkActionState, FormData>(
    generateTelegramLinkToken,
    null
  );

  if (linked) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="size-[7px] shrink-0 rounded-full bg-success" />
          <span className="font-medium">Telegram conectado</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Vas a recibir un mensaje cada vez que una señal de una estrategia a la que
          estás suscripto se abra, cierre parcialmente o cierre del todo.
        </p>
        <form action={disconnectTelegram}>
          <Button type="submit" variant="outline" size="sm" className="w-fit">
            Desconectar
          </Button>
        </form>
      </div>
    );
  }

  if (!botUsername) {
    // Honesto en vez de mostrar un botón roto: hasta que no se complete el
    // paso manual único con @BotFather + NEXT_PUBLIC_TELEGRAM_BOT_USERNAME
    // (ver .env.example y 09-fase7-telegram.md), no hay deep link posible.
    return (
      <p className="text-sm text-muted-foreground">
        La integración con Telegram todavía no está configurada. Volvé a intentarlo
        más tarde.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Conectá tu cuenta de Telegram para recibir un mensaje apenas se abre, cierra
        parcialmente o cierra del todo una señal de una estrategia a la que estás
        suscripto.
      </p>

      {state?.error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      {state?.token ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-2.5">
            <Button asChild>
              <a
                href={`https://t.me/${botUsername}?start=${state.token}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir Telegram y confirmar
              </a>
            </Button>
            <Button type="button" variant="outline" onClick={() => router.refresh()}>
              Ya lo confirmé
            </Button>
          </div>
          <p className="text-[11.5px] text-muted-foreground">
            El link vence en 15 minutos. Dentro de Telegram, tocá &quot;Iniciar&quot;
            para completar la vinculación.
          </p>
        </div>
      ) : (
        <form action={formAction}>
          <Button type="submit" disabled={isPending} className="w-fit">
            {isPending ? "Generando link…" : "Conectar Telegram"}
          </Button>
        </form>
      )}
    </div>
  );
}
