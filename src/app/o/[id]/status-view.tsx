"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getOrderStatus, type OrderStatusData } from "./actions";
import { formatAmount, tableName } from "@/lib/customer/format";
import { markOrderDone } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle } from "@/lib/branding";
import { Check } from "@/components/icons";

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

  const card = "w-full rounded-3xl bg-white p-5 text-left shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800";
  const headline =
    data.status === "cancelled" ? t.cancelledTitle : data.status === "awaiting_payment" ? t.payTitle : data.status === "served" ? t.thanksServed : data.status === "ready" ? t.readyTitle : t.thanks;

  return (
    <main style={themeStyle(data.theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-md flex-col pb-10">
      <header className="relative overflow-hidden bg-[var(--brand)] px-6 pt-6 pb-16 text-center text-[var(--on-brand)] sm:mt-4 sm:rounded-3xl">
        <div aria-hidden className="absolute -top-24 -right-16 h-64 w-64 rounded-full border border-white/10" />
        <div className="relative flex items-center justify-center gap-2 text-sm opacity-90">
          {data.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.logoUrl} alt="" className="h-7 w-7 rounded-full bg-white object-cover" />
          )}
          <span className="font-display font-semibold">{data.restaurantName}</span>
          <span aria-hidden>·</span>
          <span>{tableName(data.table)}</span>
        </div>
        <p className="font-display relative mt-6 text-[28px] leading-tight font-semibold text-balance">{headline}</p>
      </header>

      <div className="relative z-10 -mt-10 flex flex-col items-center gap-4 px-5">
        <div className={`${card} flex items-center justify-between`}>
          <div>
            <div className="text-xs font-medium text-zinc-500">{t.orderNumber}</div>
            <div className="tnum text-5xl leading-none font-semibold tracking-tight">#{data.number}</div>
          </div>
          <div className="text-right">
            <div className="text-xs font-medium text-zinc-500">{t.total}</div>
            <div className="tnum text-xl font-semibold">{formatAmount(Number(data.total))}</div>
          </div>
        </div>

        {offline && !finished && (
          <p role="status" className="w-full rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
            {t.offline}
          </p>
        )}

        {data.status === "awaiting_payment" && (
          <p role="status" className="w-full rounded-3xl bg-[var(--brand)]/5 p-5 text-left text-[15px] font-medium ring-2 ring-[var(--brand)]">
            {t.payAtCounter}
          </p>
        )}

        {data.status === "cancelled" ? (
          <p role="status" className="w-full rounded-3xl bg-red-50 p-5 text-red-900 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-100 dark:ring-red-900">
            {t.cancelled}
          </p>
        ) : (
          <ol className={card} aria-live="polite">
            {steps.map((step, i) => {
              const done = i < index;
              const now = i === index;
              return (
                <li key={step} aria-current={now ? "step" : undefined} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                        done
                          ? "bg-[var(--brand)] text-[var(--on-brand)]"
                          : now
                            ? "bg-[var(--brand)]/10 ring-2 ring-[var(--brand)] dark:ring-[var(--gold)]"
                            : "ring-2 ring-zinc-200 dark:ring-zinc-700"
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : now ? <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-[var(--brand)] dark:bg-[var(--gold)]" /> : null}
                    </span>
                    {i < steps.length - 1 && <span className={`my-1 w-0.5 flex-1 rounded-full ${done ? "bg-[var(--brand)]" : "bg-zinc-200 dark:bg-zinc-800"}`} />}
                  </div>
                  <div className={`pt-1 ${i < steps.length - 1 ? "pb-6" : ""}`}>
                    <div className={`text-[17px] ${now ? "font-semibold" : done ? "" : "text-zinc-400"}`}>
                      {step === "new" && data.payFirst ? t.paidReceived : t.steps[step]}
                    </div>
                    {now && t.stepHints[step] && <div className="mt-0.5 text-sm text-zinc-500">{t.stepHints[step]}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {data.lines.length > 0 && (
          <div className={card}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.yourItems}</h2>
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {data.lines.map((l, i) => (
                <li key={i} className="flex gap-3 py-3">
                  <span className="tnum w-7 shrink-0 font-semibold text-zinc-500">{l.qty}×</span>
                  <span className="min-w-0">
                    <span className="font-medium">{l.name}</span>
                    {l.options && <span className="block text-sm text-zinc-600 dark:text-zinc-400">{l.options}</span>}
                    {l.note && <span className="block text-sm text-zinc-600 italic dark:text-zinc-400">“{l.note}”</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data.status === "served" && data.reviewUrl && (
          <a
            href={data.reviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--brand)] font-semibold text-[var(--on-brand)] shadow-md"
          >
            <span aria-hidden className="text-[var(--gold-on-brand)]">★★★★★</span> {t.leaveReview}
          </a>
        )}
        <Link
          href={data.orderMoreUrl}
          className={`flex h-14 w-full items-center justify-center rounded-full font-semibold ${
            data.status === "served" && data.reviewUrl ? "ring-1 ring-zinc-300 dark:ring-zinc-700" : "bg-[var(--brand)] text-[var(--on-brand)] shadow-md"
          }`}
        >
          {t.orderMore}
        </Link>
        <p className="text-center text-xs text-zinc-500">{t.keepOpen}</p>
      </div>
    </main>
  );
}
