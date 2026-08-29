"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1.5" y="1.5" width="6" height="6" rx="1.5" />
        <rect x="8.5" y="1.5" width="6" height="9" rx="1.5" />
        <rect x="1.5" y="9.5" width="6" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    href: "/strategies",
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
    href: "/signals",
    label: "Señales",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M1.5 8.5h3l2-5 3 9 2-7 1.5 3h1.5" />
      </svg>
    ),
  },
  {
    href: "/notifications",
    label: "Notificaciones",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M4 6.5a4 4 0 0 1 8 0v3l1.2 2H2.8L4 9.5v-3Z" strokeLinejoin="round" />
        <path d="M6.5 13.5a1.5 1.5 0 0 0 3 0" />
      </svg>
    ),
  },
  {
    href: "/subscription",
    label: "Suscripción",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1.5" y="3" width="13" height="10" rx="1.5" />
        <path d="M1.5 6.5h13" />
      </svg>
    ),
  },
];

export function AppSidebar({
  userName,
  planLabel,
}: {
  userName: string;
  planLabel: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="flex w-[232px] shrink-0 flex-col gap-7 border-r border-[var(--border-soft)] px-4 py-6">
      <div className="flex items-center gap-2.5 px-2">
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          <path
            d="M11 1L20 6V16L11 21L2 16V6L11 1Z"
            stroke="url(#sidebar-brand-gradient)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M11 7L15 9.3V13.7L11 16L7 13.7V9.3L11 7Z" fill="url(#sidebar-brand-gradient)" />
          <defs>
            <linearGradient id="sidebar-brand-gradient" x1="2" y1="1" x2="20" y2="21">
              <stop stopColor="#3B82F6" />
              <stop offset="1" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
        <span className="font-heading text-[15px] font-bold tracking-[-0.01em]">
          Quantum Signals
        </span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname?.startsWith(`${item.href}/`);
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

      <div className="mt-auto flex items-center gap-2.5 rounded-[10px] border border-[var(--border-soft)] bg-card p-2.5">
        <div
          className="size-[30px] shrink-0 rounded-lg"
          style={{
            background: "linear-gradient(135deg, var(--primary), var(--accent))",
          }}
        />
        <div>
          <div className="text-[12.5px] font-semibold">{userName}</div>
          <span className="mt-0.5 inline-block rounded-[5px] bg-primary/[0.14] px-[7px] py-0.5 text-[10px] font-semibold tracking-[0.04em] text-primary">
            {planLabel}
          </span>
        </div>
      </div>
    </aside>
  );
}
