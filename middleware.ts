import { type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

// Next.js 15: el archivo/función se llama "middleware" (en Next.js 16 se
// renombró a "proxy" — ver nextjs.org/docs/app/guides/upgrading/version-16).
// Este proyecto está pinneado a Next 15 por el brief, así que se usa la
// convención vigente en esa versión.
export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
