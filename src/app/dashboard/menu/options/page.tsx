import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { deleteGroup } from "./actions";

const t = strings.menu.options;
const smallButton = "rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700";

export default function OptionsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{t.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
        </div>
        <Link
          href="/dashboard/menu/options/new"
          className="shrink-0 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-sm font-medium text-white dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {t.add}
        </Link>
      </div>
      <Suspense fallback={<Loading />}>
        <GroupList />
      </Suspense>
    </main>
  );
}

async function GroupList() {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();

  const [{ data: groups }, { data: choices }, { data: links }] = await Promise.all([
    supabase
      .from("option_groups")
      .select("id, name, type, required, min_select, max_select")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("created_at"),
    supabase
      .from("option_choices")
      .select("group_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null),
    supabase.from("item_option_groups").select("group_id").eq("restaurant_id", restaurantId),
  ]);

  if (!groups?.length) return <p className="text-zinc-600 dark:text-zinc-400">{t.empty}</p>;

  const count = (rows: { group_id: string }[] | null, id: string) =>
    (rows ?? []).filter((r) => r.group_id === id).length;

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {groups.map((g) => (
        <li key={g.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {g.name}{" "}
              <span className="ml-1 rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-normal dark:bg-zinc-800">
                {t.types[g.type as keyof typeof t.types]}
              </span>
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              {t.rule(g.required, g.min_select, g.max_select)} · {t.choicesCount(count(choices, g.id))} ·{" "}
              {t.usedBy(count(links, g.id))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/dashboard/menu/options/${g.id}`} className={smallButton}>
              {t.manage}
            </Link>
            <form action={deleteGroup}>
              <input type="hidden" name="id" value={g.id} />
              <ConfirmButton message={t.confirmDelete(g.name)} className={smallButton}>
                {t.delete}
              </ConfirmButton>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
