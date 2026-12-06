"use client";

import { useEffect, useState } from "react";
import { getOpenRequests, requestService } from "./request-actions";
import { strings } from "@/lib/strings";
import { Bell, Check, Receipt } from "@/components/icons";

const t = strings.customer;

export function ServiceButtons({ slug, token }: { slug: string; token: string }) {
  const [open, setOpen] = useState<("waiter" | "bill")[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await getOpenRequests(slug, token);
        if (alive) setOpen(r);
      } catch {}
    };
    void load();
    const timer = setInterval(load, 8000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [slug, token]);

  async function press(type: "waiter" | "bill") {
    setBusy(true);
    setError(null);
    try {
      const res = await requestService(slug, token, type);
      if (res.ok || res.error === "already") setOpen((o) => (o.includes(type) ? o : [...o, type]));
      else setError(res.error === "limit" ? t.requestLimit : t.requestFailed);
    } catch {
      setError(t.requestFailed);
    } finally {
      setBusy(false);
    }
  }

  const button = (type: "waiter" | "bill", label: string, done: string) => {
    const on = open.includes(type);
    const Icon = on ? Check : type === "waiter" ? Bell : Receipt;
    return (
      <button
        type="button"
        disabled={busy || on}
        onClick={() => void press(type)}
        className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-colors ${
          on
            ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300 dark:bg-emerald-950 dark:text-emerald-100 dark:ring-emerald-800"
            : "bg-white text-zinc-800 shadow-sm ring-1 ring-zinc-200 active:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-800"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{on ? done : label}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2.5">
        {button("waiter", t.callWaiter, t.waiterComing)}
        {button("bill", t.requestBill, t.billComing)}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
