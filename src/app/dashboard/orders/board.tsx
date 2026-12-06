"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { createAlertAudio, type AlertAudio } from "@/lib/alert-sound";
import { strings } from "@/lib/strings";
import { tableName } from "@/lib/customer/format";
import { SoldOutPanel, type BoardDish } from "./sold-out";
import { useRouter } from "next/navigation";
import { boardHeartbeat, resolveRequest, setOrderingPaused, setOrderStatus } from "./actions";
import {
  BOARD_ORDER_SELECT,
  BOARD_REQUEST_SELECT,
  tableLabel,
  type BoardOrder,
  type BoardRequest,
  type BoardStatus,
} from "./types";

const t = strings.orders;
const COLUMNS = ["new", "preparing", "ready"] as const;
const NEXT: Record<"awaiting_payment" | "new" | "preparing" | "ready", BoardStatus> = {
  awaiting_payment: "new",
  new: "preparing",
  preparing: "ready",
  ready: "served",
};
const UNPAID_MINUTES = 15;
const smallButton = "min-h-12 rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700";

type Undo = { id: string; from: BoardStatus; to: BoardStatus; label: string };

export function OrdersBoard({
  initialOrders,
  initialRequests,
  initialPaused,
  payFirst,
  dishes,
}: {
  dishes: BoardDish[];
  initialOrders: BoardOrder[];
  initialRequests: BoardRequest[];
  initialPaused: boolean;
  payFirst: boolean;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [requests, setRequests] = useState(initialRequests);
  const [paused, setPaused] = useState(initialPaused);
  const [soldOutOpen, setSoldOutOpen] = useState(false);
  const router = useRouter();
  const soldOutCount = dishes.filter((d) => !d.available).length;
  const [connected, setConnected] = useState(true);
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState<(typeof COLUMNS)[number]>("new");
  const [notice, setNotice] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [started, setStarted] = useState(false);
  const [soundOk, setSoundOk] = useState(true);
  const [acked, setAcked] = useState<Set<string>>(new Set());
  const audio = useRef<AlertAudio | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [supabase] = useState(() => createClient());

  const refetch = useCallback(async () => {
    const [o, r] = await Promise.all([
      supabase.from("orders").select(BOARD_ORDER_SELECT).in("status", ["awaiting_payment", "new", "preparing", "ready"]).order("created_at"),
      supabase.from("table_requests").select(BOARD_REQUEST_SELECT).eq("status", "open").order("created_at"),
    ]);
    if (o.data) setOrders(o.data as unknown as BoardOrder[]);
    if (r.data) setRequests(r.data as unknown as BoardRequest[]);
  }, [supabase]);

  // Tell the server a tablet is watching, so customers can order. Stops when the board is closed.
  useEffect(() => {
    const beat = () => void boardHeartbeat().catch(() => {});
    beat();
    const timer = setInterval(beat, 30000);
    const wake = () => document.visibilityState !== "hidden" && beat();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", beat);
    };
  }, []);

  // Realtime: any change refetches. Full refetch on every (re)connect.
  useEffect(() => {
    const channel = supabase
      .channel("board")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void refetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "table_requests" }, () => void refetch())
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          void refetch();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnected(false);
        }
      });
    // Safety net in case an event is ever missed.
    const poll = setInterval(() => void refetch(), 30000);
    const onOnline = () => void refetch();
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(poll);
      window.removeEventListener("online", onOnline);
      void supabase.removeChannel(channel);
    };
  }, [supabase, refetch]);

  // Clock for elapsed times.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(timer);
  }, []);

  // Audio unlock + screen wake lock, after the mandatory tap.
  async function start() {
    try {
      audio.current = createAlertAudio();
      await audio.current.resume();
      audio.current.order();
    } catch {}
    setSoundOk(audio.current?.ctx.state === "running");
    setStarted(true);
    try {
      await navigator.wakeLock?.request("screen");
    } catch {}
  }
  useEffect(() => {
    if (!started) return;
    const reacquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await navigator.wakeLock?.request("screen");
        await audio.current?.resume();
      } catch {}
      setSoundOk(audio.current?.ctx.state === "running");
    };
    document.addEventListener("visibilitychange", reacquire);
    const check = setInterval(() => setSoundOk(audio.current?.ctx.state === "running"), 5000);
    return () => {
      document.removeEventListener("visibilitychange", reacquire);
      clearInterval(check);
    };
  }, [started]);

  // Looping alert while anything new is unacknowledged.
  const pendingOrders = orders.filter((o) => o.status === "new" && !acked.has(o.id));
  const pendingRequests = requests.filter((r) => !acked.has(r.id));
  const hasOrderAlert = pendingOrders.length > 0;
  const hasRequestAlert = pendingRequests.length > 0;
  useEffect(() => {
    if (!started || (!hasOrderAlert && !hasRequestAlert)) return;
    const play = () => {
      try {
        if (hasOrderAlert) audio.current?.order();
        else audio.current?.request();
      } catch {}
    };
    play();
    const loop = setInterval(play, 3000);
    return () => clearInterval(loop);
  }, [started, hasOrderAlert, hasRequestAlert]);

  // One soft chime when a new unpaid order shows up (pay-first mode). Orders already on screen at load stay quiet.
  const knownUnpaid = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ids = orders.filter((o) => o.status === "awaiting_payment").map((o) => o.id);
    if (knownUnpaid.current === null) {
      knownUnpaid.current = new Set(ids);
      return;
    }
    const fresh = ids.filter((id) => !knownUnpaid.current!.has(id));
    ids.forEach((id) => knownUnpaid.current!.add(id));
    if (started && fresh.length > 0) {
      try {
        audio.current?.unpaid();
      } catch {}
    }
  }, [orders, started]);

  function silence() {
    setAcked(new Set([...acked, ...pendingOrders.map((o) => o.id), ...pendingRequests.map((r) => r.id)]));
  }

  async function move(order: BoardOrder, next: BoardStatus) {
    const from = order.status;
    const ok = await setOrderStatus(order.id, from, next);
    if (!ok) {
      setNotice(t.conflict);
      await refetch();
      return;
    }
    setNotice(null);
    // Staff just handled this order (for example tapped Paid): do not sound the new-order alarm for it.
    if (from === "awaiting_payment") setAcked((a) => new Set([...a, order.id]));
    await refetch();
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({
      id: order.id,
      from,
      to: next,
      label: next === "cancelled" ? t.cancelled(order.order_number) : t.moved(order.order_number, t.statusNames[next]),
    });
    undoTimer.current = setTimeout(() => setUndo(null), 10000);
  }

  async function doUndo() {
    if (!undo) return;
    const u = undo;
    setUndo(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    const ok = await setOrderStatus(u.id, u.to, u.from);
    if (!ok) setNotice(t.conflict);
    await refetch();
  }

  async function togglePause() {
    const next = !paused;
    setPaused(next);
    const ok = await setOrderingPaused(next);
    if (!ok) setPaused(!next);
  }

  function minutes(iso: string) {
    return now ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000)) : 0;
  }

  const byStatus = (s: string) => orders.filter((o) => o.status === s);
  // Unpaid orders cancel themselves on the server after 15 minutes; hide them here the moment they expire.
  const waiting = orders.filter((o) => o.status === "awaiting_payment" && minutes(o.created_at) < UNPAID_MINUTES);

  function Card({ o }: { o: BoardOrder }) {
    const mins = minutes(o.created_at);
    const unpaid = o.status === "awaiting_payment";
    const late = unpaid ? "text-amber-700 dark:text-amber-400" : o.status !== "ready" && mins >= 20 ? "text-red-600" : o.status !== "ready" && mins >= 10 ? "text-amber-600" : "text-zinc-600 dark:text-zinc-400";
    const status = o.status as "awaiting_payment" | "new" | "preparing" | "ready";
    const ACCENT = { awaiting_payment: "border-l-zinc-400", new: "border-l-amber-400", preparing: "border-l-sky-400", ready: "border-l-emerald-500" } as const;
    return (
      <li className={`flex flex-col gap-3 rounded-2xl border border-l-4 border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${ACCENT[status]}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-2xl leading-none font-bold tabular-nums">#{o.order_number}</div>
            <div className="mt-1 truncate text-base font-semibold">{tableName(tableLabel(o.tables))}</div>
          </div>
          <span className={`shrink-0 text-sm font-medium whitespace-nowrap ${late}`}>{unpaid ? t.cancelsIn(UNPAID_MINUTES - mins) : t.waiting(mins)}</span>
        </div>
        <ul className="flex flex-col gap-2">
          {o.order_items.map((it) => (
            <li key={it.id} className="text-sm">
              <span className="font-semibold">{it.quantity}× {it.item_name}</span>
              {it.selected_options?.length > 0 && (
                <div className="text-zinc-600 dark:text-zinc-400">
                  {it.selected_options.map((op, i) => (
                    <span key={i}>
                      {i > 0 && ", "}
                      {op.type === "removals" ? <strong className="text-zinc-900 dark:text-zinc-100">NO {op.choice}</strong> : op.choice}
                    </span>
                  ))}
                </div>
              )}
              {it.note && <div className="text-zinc-600 dark:text-zinc-400">“{it.note}”</div>}
            </li>
          ))}
        </ul>
        {o.customer_note && (
          <p className="rounded-md bg-zinc-100 p-2 text-sm dark:bg-zinc-800">
            <strong>{t.note}:</strong> {o.customer_note}
          </p>
        )}
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => void move(o, NEXT[status])}
            className="h-14 w-full rounded-xl bg-emerald-700 px-3 text-base font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
          >
            {t.actions[status]}
          </button>
          <button
            type="button"
            onClick={() => window.confirm(t.confirmCancel(o.order_number)) && void move(o, "cancelled")}
            className="h-9 self-center px-3 text-sm text-zinc-500 hover:text-red-600"
          >
            {t.cancel}
          </button>
        </div>
      </li>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-4">
      {!started && (
        <div className="flex flex-col items-start gap-3 rounded-2xl bg-emerald-700 p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between dark:bg-emerald-900">
          <div>
            <h1 className="text-lg font-semibold">{t.startTitle}</h1>
            <p className="text-sm text-emerald-50/90">{t.startBody}</p>
            <ul className="mt-2 list-disc pl-5 text-sm text-emerald-50/90">
              {t.startTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
          <button type="button" onClick={() => void start()} className="h-12 shrink-0 rounded-xl bg-white px-8 font-semibold text-emerald-800 hover:bg-emerald-50">
            {t.start}
          </button>
        </div>
      )}

      {!connected && (
        <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">{t.reconnecting}</p>
      )}
      {started && !soundOk && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-red-100 p-3 text-sm text-red-900">
          <span>{t.soundOff}</span>
          <button type="button" className={smallButton + " bg-white"} onClick={() => void audio.current?.resume().then(() => setSoundOk(audio.current?.ctx.state === "running"))}>
            {t.enableSound}
          </button>
        </div>
      )}
      {notice && <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">{notice}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <div className="flex items-center gap-4">
          {(hasOrderAlert || hasRequestAlert) && started && (
            <button type="button" onClick={silence} className={smallButton}>{t.silence}</button>
          )}
          {dishes.length > 0 && (
            <button type="button" onClick={() => setSoldOutOpen(true)} className={smallButton}>
              Sold out{soldOutCount > 0 ? ` (${soldOutCount})` : ""}
            </button>
          )}
          <label className="flex items-center gap-2 text-sm font-medium">
            <button
              type="button"
              role="switch"
              aria-checked={paused}
              aria-label={t.pause}
              onClick={() => void togglePause()}
              className={`relative h-7 w-12 rounded-full transition-colors ${paused ? "bg-amber-500" : "bg-zinc-300 dark:bg-zinc-700"}`}
            >
              <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white transition-transform ${paused ? "translate-x-5" : ""}`} />
            </button>
            {paused ? t.paused : t.pause}
          </label>
        </div>
      </div>

      {requests.length > 0 && (
        <section aria-label={t.requests} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-zinc-700 dark:text-zinc-300">{t.requests}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl border-2 border-amber-400 p-3">
                <div>
                  <div className="font-semibold">{t.requestType[r.type]}</div>
                  <div className="text-sm text-zinc-600 dark:text-zinc-400">
                    {tableName(tableLabel(r.tables))} · {t.waiting(minutes(r.created_at))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await resolveRequest(r.id);
                    await refetch();
                  }}
                  className={smallButton}
                >
                  {t.done}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(payFirst || waiting.length > 0) && (
        <section aria-label={t.waitingPayment} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-zinc-700 dark:text-zinc-300">
            {t.waitingPayment} ({waiting.length})
          </h2>
          {waiting.length === 0 ? (
            <p className="text-sm text-zinc-500">{t.nonePayment}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {waiting.map((o) => (
                <Card key={o.id} o={o} />
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="flex gap-2 md:hidden" role="tablist">
        {COLUMNS.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={tab === c}
            onClick={() => setTab(c)}
            className={`flex-1 rounded-full border px-3 py-2 text-sm font-medium ${tab === c ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950 dark:text-emerald-100" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            {t.columns[c]} ({byStatus(c).length})
          </button>
        ))}
      </div>

      <div className="grid flex-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((c) => (
          <section key={c} className={`${tab === c ? "flex" : "hidden"} flex-col gap-3 rounded-2xl bg-zinc-100/70 p-3 md:flex dark:bg-zinc-900/50`}>
            <h2 className="hidden items-center gap-2 px-1 text-base font-semibold md:flex">
              {t.columns[c]}
              <span className="rounded-full bg-white px-2 py-0.5 text-sm font-medium text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">{byStatus(c).length}</span>
            </h2>
            {byStatus(c).length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-400">{t.empty}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {byStatus(c).map((o) => (
                  <Card key={o.id} o={o} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {soldOutOpen && (
        <SoldOutPanel
          dishes={dishes}
          onClose={() => {
            setSoldOutOpen(false);
            router.refresh();
          }}
        />
      )}

      {undo && (
        <div role="status" className="fixed inset-x-0 bottom-0 z-30 p-4">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-zinc-900 px-4 py-3 text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
            <span className="text-sm">{undo.label}</span>
            <button type="button" onClick={() => void doUndo()} className="text-sm font-semibold underline">{t.undo}</button>
          </div>
        </div>
      )}
    </main>
  );
}
