"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getOrderStatus, type OrderStatusData } from "./actions";
import { formatAmount, tableName } from "@/lib/customer/format";
import { markOrderDone } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle } from "@/lib/branding";

const t = strings.customer.status;
const STEPS = ["new", "preparing", "ready", "served"] as const;
const PAY_FIRST_STEPS = ["awaiting_payment", ...STEPS] as const;

export function StatusView({
  id,
  secret,
  initial,
}: {
  id: string;
  secret: string;
  initial: NonNullable<OrderStatusData>;
}) {
  const [data, setData] = useState(initial);
  const [offline, setOffline] = useState(false);
  const finished = data.status === "served" || data.status === "cancelled";

  useEffect(() => {
    if (finished) {
      markOrderDone(id);
      return;
    }
    // The customer page polls; the staff board uses realtime.
    let alive = true;
    async function refresh() {
      try {
        const next = await getOrderStatus(id, secret);
        if (!alive) return;
        if (next) setData(next);
        setOffline(false);
      } catch {
        if (alive) setOffline(true);
      }
    }
    const timer = setInterval(refresh, 5000);
    // Phones freeze timers while asleep: catch up as soon as the page is back.
    const wake = () => document.visibilityState !== "hidden" && refresh();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [id, secret, finished]);

  const steps = data.status === "awaiting_payment" || data.payFirst ? PAY_FIRST_STEPS : STEPS;
  const index = (steps as readonly string[]).indexOf(data.status);

  return (
    <main style={themeStyle(data.theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-6 p-6 text-center">
      <div className="mt-6 flex flex-col items-center gap-2">
        {data.status !== "cancelled" && data.status !== "awaiting_payment" && (
          <p className="text-lg text-zinc-600 dark:text-zinc-400">{data.status === "served" ? t.thanksServed : t.thanks}</p>
        )}
        <span className="text-xs tracking-wide text-zinc-500">{t.orderNumber}</span>
        <h1 className="text-6xl leading-none font-semibold tracking-tight">#{data.number}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">{tableName(data.table)}</p>
        <span aria-hidden className="mt-2 h-px w-12 bg-[var(--gold)]" />
      </div>

      {offline && !finished && (
        <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          {t.offline}
        </p>
      )}

      {data.status === "awaiting_payment" && (
        <p role="status" className="w-full rounded-2xl border-2 border-[var(--brand)] p-4 text-lg font-medium">
          {t.payAtCounter}
        </p>
      )}

      {data.status === "cancelled" ? (
        <p role="status" className="rounded-lg bg-red-100 p-4 text-red-900">
          {t.cancelled}
        </p>
      ) : (
        <ol className="flex w-full flex-col text-left" aria-live="polite">
          {steps.map((step, i) => {
            const done = i < index;
            const now = i === index;
            return (
              <li key={step} aria-current={now ? "step" : undefined} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs ${
                      done
                        ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]"
                        : now
                          ? "border-[var(--gold)] text-[var(--gold)]"
                          : "border-zinc-300 text-transparent dark:border-zinc-700"
                    }`}
                  >
                    {done ? "✓" : <span className={now ? "pulse-dot h-2.5 w-2.5 rounded-full bg-[var(--gold)]" : ""} />}
                  </span>
                  {i < steps.length - 1 && (
                    <span className={`w-0.5 flex-1 ${done ? "bg-[var(--brand)]" : "bg-zinc-200 dark:bg-zinc-800"}`} />
                  )}
                </div>
                <span
                  className={`pb-8 text-lg ${
                    now ? "font-semibold" : done ? "text-zinc-600 dark:text-zinc-400" : "text-zinc-500"
                  }`}
                >
                  {step === "new" && data.payFirst ? t.paidReceived : t.steps[step]}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {data.lines.length > 0 && (
        <ul className="w-full divide-y divide-zinc-200 rounded-2xl border border-zinc-200 text-left dark:divide-zinc-800 dark:border-zinc-800">
          {data.lines.map((l, i) => (
            <li key={i} className="flex gap-3 p-4">
              <span className="tnum w-6 shrink-0 font-semibold">{l.qty}×</span>
              <span className="min-w-0">
                <span className="font-medium">{l.name}</span>
                {l.options && <span className="block text-sm text-zinc-600 dark:text-zinc-400">{l.options}</span>}
                {l.note && <span className="block text-sm text-zinc-600 dark:text-zinc-400">“{l.note}”</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {t.total}: {formatAmount(Number(data.total))}
      </p>
      {data.status === "served" && data.reviewUrl && (
        <a
          href={data.reviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full rounded-2xl border-2 border-[var(--gold)] px-8 py-4 font-medium"
        >
          {t.leaveReview}
        </a>
      )}
      <Link
        href={data.orderMoreUrl}
        className="rounded-2xl bg-[var(--brand)] px-8 py-4 font-medium text-[var(--on-brand)]"
      >
        {t.orderMore}
      </Link>
    </main>
  );
}
