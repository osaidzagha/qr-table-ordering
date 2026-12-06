import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const t = strings.setup;

/** First-run guide for owners. Renders nothing once the venue has a menu, a logo and a table. */
export async function SetupChecklist({ restaurantId, slug }: { restaurantId: string; slug: string }) {
  const supabase = await createClient();
  const [items, tables, restaurant] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId).is("deleted_at", null),
    supabase.from("tables").select("token").eq("restaurant_id", restaurantId).is("deleted_at", null).limit(1),
    supabase.from("restaurants").select("logo_url").eq("id", restaurantId).single(),
  ]);

  const hasMenu = (items.count ?? 0) > 0;
  const hasTable = (tables.data?.length ?? 0) > 0;
  const hasBrand = !!restaurant.data?.logo_url;
  if (hasMenu && hasTable && hasBrand) return null;

  const steps = [
    { ...t.menu, done: hasMenu, href: "/dashboard/menu" },
    { ...t.branding, done: hasBrand, href: "/dashboard/settings" },
    { ...t.tables, done: hasTable, href: "/dashboard/tables" },
  ];
  const previewToken = tables.data?.[0]?.token;

  const doneCount = steps.filter((x) => x.done).length;

  return (
    <section className="mx-auto w-full max-w-3xl p-4 pb-0">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{t.title}</h1>
          <span className="text-sm text-zinc-500 tabular-nums">{doneCount} of {steps.length} done</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </div>
        <ol className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
          {steps.map((s) => (
            <li key={s.title} className="flex items-center gap-4 py-3.5">
              <span
                aria-hidden
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs ${
                  s.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-600"
                }`}
              >
                {s.done ? "✓" : ""}
              </span>
              <div className="min-w-0 flex-1">
                <div className={`font-medium ${s.done ? "text-zinc-500" : ""}`}>{s.title}</div>
                {!s.done && <div className="text-sm text-zinc-500">{s.body}</div>}
              </div>
              {!s.done && (
                <Link href={s.href} className="shrink-0 rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium whitespace-nowrap text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400">
                  {s.cta}
                </Link>
              )}
            </li>
          ))}
        </ol>
        {hasTable && hasMenu && previewToken && (
          <Link href={`/r/${slug}/${previewToken}`} className="mt-2 inline-block text-sm text-emerald-700 underline dark:text-emerald-400">
            {t.preview}
          </Link>
        )}
      </div>
    </section>
  );
}
