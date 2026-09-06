"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/admin",
    label: "Estadísticas",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M2 13.5V8M6.5 13.5V4M11 13.5v-6M14.5 13.5V2" />
      </svg>
    ),
  },
  {
    href: "/admin/strategies",
    label: "Estrategias",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 1.5L14.5 5 8 8.5 1.5 5 8 1.5Z" />
        <path d="M1.5 8L8 11.5 14.5 8" />
        <path d="M1.5 11L8 14.5 14.5 11" />
      </svg>
    ),
  },
  {
    href: "/admin/users",
    label: "Usuarios",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="5.2" r="2.7" />
        <path d="M2.5 14c0-2.8 2.5-5 5.5-5s5.5 2.2 5.5 5" />
      </svg>
    ),
  },
  {
    href: "/admin/audit-log",
    label: "Auditoría",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M4 1.5h6L13 4.5V14.5H3V1.5H4Z" />
        <path d="M5.5 7h5M5.5 9.5h5M5.5 12h3" />
      </svg>
    ),
  },
];

// Réplica de AppSidebar.tsx (Fase 3) con dos diferencias intencionales:
// (1) NAV_ITEMS propio de administración en vez de las 4 rutas de usuario,
// (2) un badge "Admin" junto a la marca para que quede claro, de un
// vistazo, en qué shell se está -- evita que alguien confunda esta vista
// con el panel de usuario normal. "Volver a la app" cierra el loop hacia
// /dashboard, ya que (admin)/layout.tsx no expone ningún otro camino de
// regreso (no hay wireframe de Fase 1 para esto -- extensión directa del
// patrón ya aprobado).
export function AdminSidebar({ userName }: { userName: string }) {
  const pathname = usePathname();

  return (
    <aside className="flex w-[232px] shrink-0 flex-col gap-7 border-r border-[var(--border-soft)] px-4 py-6">
      <div className="flex items-center gap-2.5 px-2">
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          <path
            d="M11 1L20 6V16L11 21L2 16V6L11 1Z"
            stroke="url(#admin-sidebar-brand-gradient)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M11 7L15 9.3V13.7L11 16L7 13.7V9.3L11 7Z" fill="url(#admin-sidebar-brand-gradient)" />
          <defs>
            <linearGradient id="admin-sidebar-brand-gradient" x1="2" y1="1" x2="20" y2="21">
              <stop stopColor="#3B82F6" />
              <stop offset="1" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
        <span className="font-heading text-[15px] font-bold tracking-[-0.01em]">
          Quantum Signals
        </span>
        <span className="ml-auto rounded-[5px] bg-primary/[0.14] px-[7px] py-0.5 text-[10px] font-semibold tracking-[0.04em] text-primary">
          ADMIN
        </span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-[13.5px] font-medium text-muted-foreground transition-colors",
                isActive
                  ? "bg-card text-foreground [&_svg]:stroke-primary"
                  : "hover:text-foreground"
              )}
            >
              {item.icon}
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-[13.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M13.5 8h-11M6 3.5 1.5 8 6 12.5" />
          </svg>
          Volver a la app
        </Link>
        <div className="flex items-center gap-2.5 rounded-[10px] border border-[var(--border-soft)] bg-card p-2.5">
          <div
            className="size-[30px] shrink-0 rounded-lg"
            style={{
              background: "linear-gradient(135deg, var(--primary), var(--accent))",
            }}
          />
          <div>
            <div className="text-[12.5px] font-semibold">{userName}</div>
            <span className="mt-0.5 inline-block rounded-[5px] bg-primary/[0.14] px-[7px] py-0.5 text-[10px] font-semibold tracking-[0.04em] text-primary">
              ADMINISTRADOR
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
