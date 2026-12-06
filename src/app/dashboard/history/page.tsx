import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatAmount, tableName } from "@/lib/customer/format";
import { BOARD_ORDER_SELECT, tableLabel, type BoardOrder } from "../orders/types";

export const metadata: Metadata = { title: "History" };

// Jordan has used one fixed offset (UTC+3) since 2022.
const OFFSET = "+03:00";
const DAY = 86_400_000;
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00${OFFSET}`));
/** The current business day: before the restaurant's start hour it is still yesterday. */
const ammanToday = (startHour: number) => new Date(Date.now() + (3 - startHour) * 3_600_000).toISOString().slice(0, 10);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });
const longDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });

const statusText: Record<string, string> = {
  awaiting_payment: "Not paid",
  new: "New",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  cancelled: "Cancelled",
};

export default function HistoryPage({ searchParams }: PageProps<"/dashboard/history">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <Suspense fallback={<p>Loading...</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard/history">["searchParams"] }) {
  const session = await requireSession(["owner"]);
  const sp = await searchParams;
  const raw = typeof sp.d === "string" ? sp.d : "";
  const supabase = await createClient();
  const { data: venue } = await supabase.from("restaurants").select("day_start_hour").eq("id", session.restaurant!.id).single();
  const startHour = venue?.day_start_hour ?? 0;
  const hh = String(startHour).padStart(2, "0");
  const today = ammanToday(startHour);
  const day = isDay(raw) && raw <= today ? raw : today;

  const { data } = await supabase
    .from("orders")
    .select(BOARD_ORDER_SELECT)
    .eq("restaurant_id", session.restaurant!.id)
    .gte("created_at", `${day}T${hh}:00:00${OFFSET}`)
    .lt("created_at", `${shift(day, 1)}T${hh}:00:00${OFFSET}`)
    .order("created_at", { ascending: false })
    .limit(500);
  const orders = (data ?? []) as unknown as BoardOrder[];
  const counted = orders.filter((o) => o.status !== "cancelled" && o.status !== "awaiting_payment");
  const sales = counted.reduce((n, o) => n + Number(o.total), 0);

  const nav = "flex h-11 items-center rounded-xl border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {longDay.format(new Date(`${day}T00:00:00Z`))}
            {startHour > 0 && ` (from ${startHour}:00 until ${startHour}:00 the next morning)`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/history?d=${shift(day, -1)}`} className={nav}>
            Previous day
          </Link>
          {day < today && (
            <Link href={`/dashboard/history?d=${shift(day, 1)}`} className={nav}>
              Next day
            </Link>
          )}
          {day !== today && (
            <Link href="/dashboard/history" className={nav}>
              Today
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-sm text-zinc-600 dark:text-zinc-400">Orders</div>
          <div className="tnum text-3xl font-semibold">{counted.length}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-sm text-zinc-600 dark:text-zinc-400">Total</div>
          <div className="tnum text-3xl font-semibold">{formatAmount(sales)}</div>
        </div>
      </div>

      {orders.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">No orders on this day.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li
              key={o.id}
              className={`rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 ${o.status === "cancelled" ? "opacity-60" : ""}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="tnum text-xl font-bold">#{o.order_number}</span>
                  <span className="font-medium">{tableName(tableLabel(o.tables))}</span>
                  <span className="tnum text-sm text-zinc-600 dark:text-zinc-400">{time.format(new Date(o.created_at))}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs dark:bg-zinc-800">{statusText[o.status] ?? o.status}</span>
                  <span className="tnum font-semibold">{formatAmount(Number(o.total))}</span>
                </div>
              </div>
              <ul className="mt-2 flex flex-col gap-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                {o.order_items.map((it) => (
                  <li key={it.id}>
                    {it.quantity}× {it.item_name}
                    {it.selected_options?.length > 0 && (
                      <span className="text-zinc-500">
                        {" "}
                        ({it.selected_options.map((op) => (op.type === "removals" ? `no ${op.choice}` : op.choice)).join(", ")})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {orders.length === 500 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Showing the latest 500 orders of the day.</p>
      )}
    </>
  );
}
