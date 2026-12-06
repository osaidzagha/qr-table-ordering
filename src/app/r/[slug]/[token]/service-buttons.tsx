"use client";

import { useEffect, useState } from "react";
import { getOpenRequests, requestService } from "./request-actions";
import { strings } from "@/lib/strings";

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
    return (
      <button
        type="button"
        disabled={busy || on}
        onClick={() => void press(type)}
        className={`h-11 flex-1 rounded-full border px-4 text-sm font-medium ${
          on ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950 dark:text-emerald-100" : "border-zinc-300 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200"
        }`}
      >
        {on ? done : label}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-2 px-5">
      <div className="flex gap-2">
        {button("waiter", t.callWaiter, t.waiterComing)}
        {button("bill", t.requestBill, t.billComing)}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
