import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { strings } from "@/lib/strings";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense fallback={<div className="h-14 border-b border-zinc-200 dark:border-zinc-800" />}>
        <Header />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

async function Header() {
  const session = await requireSession(["super_admin"]);

  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
      <span className="flex items-baseline gap-3">
        <span className="font-[family-name:'Playfair_Display_Variable',Georgia,serif] text-xl font-semibold tracking-tight">{strings.appName}</span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{strings.roles.super_admin}</span>
      </span>
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden text-zinc-600 sm:inline dark:text-zinc-400">
          {session.name}
        </span>
        <form action={signOut}>
          <button type="submit" className="rounded-full border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            {strings.nav.signOut}
          </button>
        </form>
      </div>
    </header>
  );
}
