"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Mirror" },
  { href: "/cast", label: "Cast" },
  { href: "/unravel", label: "Unravel" },
  { href: "/tether", label: "Tether" },
] as const;

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      className="sticky bottom-0 z-40 flex justify-center gap-1 border-t border-foreground/10 bg-background/85 px-2 py-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:gap-2"
      aria-label="Main"
    >
      {ITEMS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={`rounded-full px-4 py-2 font-sans text-xs font-medium uppercase tracking-[0.2em] transition-[color,background-color] duration-[var(--transition-base)] ease-[var(--ease-soft)] sm:px-5 ${
              active
                ? "bg-foreground/[0.08] text-foreground"
                : "text-muted hover:bg-foreground/[0.04] hover:text-foreground"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
