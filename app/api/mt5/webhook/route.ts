import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { Mt5WebhookPayloadSchema } from "@/lib/validations/mt5-webhook";
import { dispatchSignalNotification } from "@/services/notifications/dispatch";
import { verifyBridgeKey } from "@/services/mt5-bridge/auth";
import { handleMt5Event } from "@/services/mt5-bridge/handle-event";

/**
 * Recibe los eventos del EA puente (mt5-bridge/QuantumSignalsBridge.mq5).
 * Ver quantum-signals/03-flujo-mt5-bridge.md para el árbol de decisión
 * MQL5 completo y quantum-signals/06-fase4-puente-mt5.md para el detalle
 * de esta implementación.
 *
 * Fase 1, decisión 1: recibido en un Route Handler de Next.js, no un
 * microservicio aparte -- el volumen lo determina el número de
 * estrategias × su frecuencia de operación, no el número de usuarios.
 *
 * Sin sesión de usuario: la autenticación es el header X-Bridge-Key
 * contra public.api_keys, y toda escritura usa el cliente service-role
 * (bypassa RLS a propósito -- "nadie escribe signals/trades desde el
 * cliente", ver 02-esquema-base-datos.md).
 */
export async function POST(request: NextRequest) {
  const supabase = createServiceRoleClient();

  const authorized = await verifyBridgeKey(supabase, request.headers.get("X-Bridge-Key"));
  if (!authorized) {
    return NextResponse.json(
      { ok: false, error: "X-Bridge-Key inválida o ausente." },
      { status: 401 }
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Body inválido: se esperaba JSON." }, { status: 400 });
  }

  const parsed = Mt5WebhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Payload inválido.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const result = await handleMt5Event(supabase, parsed.data);

  // Fase 1, decisión 7: nunca bloquear la respuesta al EA por trabajo de
  // notificación. after() (next/server) corre esto una vez que la response
  // ya se envió, dentro de la misma invocación de función -- a diferencia
  // de un fire-and-forget sin await, el runtime sabe que hay trabajo
  // pendiente y no debería congelar la función antes de que termine (ver
  // services/mt5-bridge/auth.ts para el mismo riesgo ya documentado en
  // Fase 4). `result.notify` solo viene poblado en un evento genuinamente
  // nuevo (ver services/mt5-bridge/handle-event.ts) -- un reintento
  // idempotente del EA nunca reenvía una notificación ya mandada.
  if (result.notify) {
    const job = result.notify;
    after(() => dispatchSignalNotification(supabase, job));
  }

  return NextResponse.json(result.body, { status: result.status });
}

// GET explícito en 405: ayuda a diagnosticar una URL mal pegada en el
// terminal MT5 (Herramientas → Opciones → Expert Advisors → WebRequest)
// sin exponer nada del comportamiento real del POST.
export async function GET() {
  return NextResponse.json({ ok: false, error: "Method Not Allowed. Usar POST." }, { status: 405 });
}
