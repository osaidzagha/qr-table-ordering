"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MenuSubNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu sections" className="flex gap-6 border-b border-zinc-200 px-4 text-sm dark:border-zinc-800">
      {items.map((i) => {
        const on = i.href === "/dashboard/menu" ? path === i.href || path.startsWith("/dashboard/menu/import") : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 py-3 font-medium transition-colors ${on ? "border-emerald-700 text-foreground dark:border-emerald-400" : "border-transparent text-zinc-500 hover:text-foreground"}`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
