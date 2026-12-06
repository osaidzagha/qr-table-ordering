import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { strings } from "@/lib/strings";
import { DashboardNav } from "./nav";

// The layout itself is static; the signed-in header streams in.
// Each page still calls requireSession() itself (layouts don't re-run on navigation).
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense fallback={<div className="h-16 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />}>
        <Header />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

async function Header() {
  const session = await requireSession(["owner", "staff"]);

  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex min-w-0 items-center gap-6">
        <span className="hidden items-center truncate font-[family-name:'Playfair_Display_Variable',Georgia,serif] text-xl font-semibold tracking-tight sm:flex">
          {session.restaurant?.name ?? strings.appName}
        </span>
        <DashboardNav
          items={[
            { href: "/dashboard/orders", label: strings.nav.orders },
            // Owners switch dishes on and off in Menu; staff use this page.
            ...(session.role === "owner"
              ? [
                  { href: "/dashboard/menu", label: strings.nav.menu },
                  { href: "/dashboard/tables", label: strings.nav.tables },
                  { href: "/dashboard/history", label: "History" },
                  { href: "/dashboard/settings", label: strings.nav.settings },
                  { href: "/dashboard/account", label: "Account" },
                ]
              : []),
          ]}
        />
      </div>
      <div className="flex shrink-0 items-center gap-3 text-sm">
        <Link href="/dashboard/account" className="hidden text-zinc-600 underline-offset-2 hover:underline sm:inline dark:text-zinc-400">
          {session.name || strings.roles[session.role]}
        </Link>
        <form action={signOut}>
          <button type="submit" className="rounded-full border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            {strings.nav.signOut}
          </button>
        </form>
      </div>
    </header>
  );
}
