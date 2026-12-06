import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { CreateRestaurantForm } from "./create-form";
import { setRestaurantActive, setWatchBoard } from "./actions";
import { OwnerPassword } from "./owner-password";

export default function AdminRestaurantsPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 p-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{strings.admin.title}</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{strings.admin.listTitle}</h2>
        <Suspense fallback={<Loading />}>
          <RestaurantList />
        </Suspense>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h2 className="text-lg font-semibold">{strings.admin.addTitle}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{strings.admin.addHint}</p>
        </div>
        <CreateRestaurantForm />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Recent errors</h2>
        <Suspense fallback={<Loading />}>
          <RecentErrors />
        </Suspense>
      </section>
    </main>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Amman",
});

function tabletOnline(seenAt: string | null) {
  return !!seenAt && Date.now() - new Date(seenAt).getTime() < 3 * 60000;
}

function tabletStatus(seenAt: string | null, watch: boolean) {
  if (!seenAt) return `Tablet: never opened${watch ? "" : " (check off)"}`;
  const mins = Math.floor((Date.now() - new Date(seenAt).getTime()) / 60000);
  const state = mins < 3 ? "online" : mins < 60 ? `offline, last seen ${mins} min ago` : `offline, last seen ${dateFormat.format(new Date(seenAt))}`;
  return `Tablet: ${state}${watch ? "" : " (check off)"}`;
}

async function RestaurantList() {
  await requireSession(["super_admin"]);
  const supabase = await createClient();

  const [{ data: restaurants }, { data: owners }] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id, name, slug, is_active, created_at, board_seen_at, watch_board")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, restaurant_id, name").eq("role", "owner"),
  ]);

  // Owner emails live in auth.users; read them with the admin client (best effort).
  const emailById = new Map<string, string>();
  try {
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    data?.users.forEach((u) => u.email && emailById.set(u.id, u.email));
  } catch {
    // Missing service key: the list still works, just without emails.
  }

  if (!restaurants?.length) {
    return <p className="text-zinc-600 dark:text-zinc-400">{strings.admin.empty}</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
      {restaurants.map((r) => {
        const owner = owners?.find((o) => o.restaurant_id === r.id);
        return (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="truncate text-base font-semibold">{r.name}</span>
                <span
                  className={
                    r.is_active
                      ? "rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-950 dark:text-green-300"
                      : "rounded-full bg-zinc-200 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }
                >
                  {r.is_active ? strings.admin.active : strings.admin.inactive}
                </span>
              </div>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                /{r.slug} · {dateFormat.format(new Date(r.created_at))}
              </span>
              <span className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                <span aria-hidden className={`h-2 w-2 rounded-full ${tabletOnline(r.board_seen_at) ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"}`} />
                {tabletStatus(r.board_seen_at, r.watch_board)}
              </span>
              {owner && (
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  {strings.admin.owner}: {owner.name}
                  {emailById.get(owner.id) ? ` · ${emailById.get(owner.id)}` : ""}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-2">
            {owner && <OwnerPassword ownerId={owner.id} />}
            <form action={setWatchBoard.bind(null, r.id, !r.watch_board)}>
              <button
                type="submit"
                className="h-11 rounded-xl border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700"
                title="When on, customers cannot order while no tablet is open"
              >
                Tablet check: {r.watch_board ? "on" : "off"}
              </button>
            </form>
            <form action={setRestaurantActive}>
              <input type="hidden" name="restaurantId" value={r.id} />
              <input type="hidden" name="active" value={String(!r.is_active)} />
              <button
                type="submit"
                className="h-11 rounded-xl border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700"
              >
                {r.is_active ? strings.admin.deactivate : strings.admin.activate}
              </button>
            </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Amman" });

async function RecentErrors() {
  await requireSession(["super_admin"]);
  const { data } = await createAdminClient()
    .from("app_errors")
    .select("id, created_at, path, message, digest")
    .order("created_at", { ascending: false })
    .limit(20);
  if (!data?.length) return <p className="text-zinc-600 dark:text-zinc-400">No errors reported.</p>;
  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white text-sm shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
      {data.map((e) => (
        <li key={e.id} className="flex flex-col gap-0.5 p-3">
          <span className="text-zinc-600 dark:text-zinc-400">
            {timeFormat.format(new Date(e.created_at))} · {e.path || "/"}
          </span>
          <span className="break-words">{e.message || "(no message)"}</span>
          {e.digest && <span className="text-zinc-500">digest {e.digest}</span>}
        </li>
      ))}
    </ul>
  );
}
