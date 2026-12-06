import { Suspense } from "react";
import { strings } from "@/lib/strings";
import { MenuSubNav } from "./sub-nav";

export default function MenuLayout({ children }: LayoutProps<"/dashboard/menu">) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<div className="h-12 border-b border-zinc-200 dark:border-zinc-800" />}>
        <MenuSubNav
          items={[
            { href: "/dashboard/menu", label: strings.menu.tabs.items },
            { href: "/dashboard/menu/options", label: strings.menu.tabs.options },
          ]}
        />
      </Suspense>
      {children}
    </div>
  );
}
