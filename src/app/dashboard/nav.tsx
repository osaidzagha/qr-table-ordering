"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

/** Top navigation with the current section marked. Scrolls sideways on small screens. */
export function DashboardNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto text-sm">
      {items.map((i) => {
        const on = path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 transition-colors ${
              on
                ? "bg-emerald-700 font-medium text-white dark:bg-emerald-500 dark:text-emerald-950"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
