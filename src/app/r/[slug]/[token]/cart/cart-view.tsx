"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatFils, tableName } from "@/lib/customer/format";
import { saveActiveOrder, useCart, writeCart } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle, type Theme } from "@/lib/branding";
import { placeOrder } from "../actions";

const t = strings.customer;

export function CartView({
  slug,
  token,
  paused,
  offline,
  payFirst,
  table,
  theme,
}: {
  slug: string;
  token: string;
  paused: boolean;
  offline: boolean;
  payFirst: boolean;
  table: string;
  theme: Theme;
}) {
  const router = useRouter();
  const cart = useCart(token);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // One key per attempt: a retry after a network drop returns the original order.
  const keyRef = useRef<string>(crypto.randomUUID());

  const total = cart.reduce((n, l) => n + l.unit * l.qty, 0);

  function change(id: string, qty: number) {
    keyRef.current = crypto.randomUUID();
    setMessage(null);
    writeCart(token, cart.map((l) => (l.id === id ? { ...l, qty } : l)).filter((l) => l.qty > 0));
  }

  async function submit() {
    setPending(true);
    setMessage(null);
    try {
      const res = await placeOrder({
        slug,
        token,
        key: keyRef.current,
        note: "",
        expectedTotal: total,
        lines: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, choiceIds: l.choiceIds, note: l.note })),
      });
      if (res.ok) {
        saveActiveOrder(token, { id: res.orderId, secret: res.secret, number: res.number });
        writeCart(token, []);
        router.push(`/o/${res.orderId}?s=${res.secret}`);
        return;
      }
      if (res.error === "priceChanged") {
        // Show the new prices; the customer confirms by tapping Place order again.
        writeCart(token, cart.map((l, i) => ({ ...l, unit: res.unitPrices[i] ?? l.unit })));
        keyRef.current = crypto.randomUUID();
        setMessage(t.priceChanged(formatFils(res.total)));
      } else if (res.error === "unavailable") {
        const remaining = cart.filter((_, i) => !res.invalidIndexes.includes(i));
        writeCart(token, remaining);
        keyRef.current = crypto.randomUUID();
        setMessage(t.itemsUnavailable(res.names.join(", ")));
      } else {
        setMessage(t.errors[res.error]);
      }
    } catch {
      setMessage(t.errors.generic);
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={themeStyle(theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-5 pt-8 pb-44">
      <Link href={`/r/${slug}/${token}`} className="-mb-2 self-start text-sm text-zinc-600 dark:text-zinc-400">
        ← {t.backToMenu}
      </Link>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{t.cartTitle}</h1>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{tableName(table)}</p>
      </header>

      {paused && (
        <p role="status" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          {offline ? t.offlineBanner : t.pausedBanner}
        </p>
      )}
      {message && (
        <p role="alert" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          {message}
        </p>
      )}

      {cart.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">{t.cartEmpty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {cart.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 py-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[17px] font-medium">{l.name}</div>
                  {l.options.length > 0 && (
                    <div className="text-sm text-zinc-600 dark:text-zinc-400">
                      {l.options.map((o, i) => (
                        <span key={i}>
                          {i > 0 && ", "}
                          {o.type === "removals" ? <strong>{`${t.noRemove} ${o.name}`}</strong> : o.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {l.note && <div className="text-sm text-zinc-600 dark:text-zinc-400">“{l.note}”</div>}
                </div>
                <span className="tnum shrink-0 font-medium">{formatFils(l.unit * l.qty)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label={t.decrease} disabled={pending} onClick={() => change(l.id, l.qty - 1)} className="h-11 w-11 rounded-full border border-zinc-300 dark:border-zinc-700">−</button>
                <span className="tnum w-6 text-center font-medium">{l.qty}</span>
                <button type="button" aria-label={t.increase} disabled={pending || l.qty >= 20} onClick={() => change(l.id, l.qty + 1)} className="h-11 w-11 rounded-full border border-zinc-300 disabled:opacity-40 dark:border-zinc-700">+</button>
                <button type="button" disabled={pending} onClick={() => change(l.id, 0)} className="ml-auto rounded-md px-3 py-3 text-sm text-zinc-600 underline dark:text-zinc-400">
                  {t.remove}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}


      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-[var(--background)]/95 px-5 py-4 backdrop-blur dark:border-zinc-800">
          <div className="mx-auto flex max-w-2xl flex-col gap-2">
            <div className="flex items-baseline justify-between text-lg font-semibold">
              <span>{t.total}</span>
              <span className="tnum">{formatFils(total)}</span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">{payFirst ? t.paymentFirst : t.paymentAtVenue}</p>
            <button
              type="button"
              onClick={submit}
              disabled={pending || paused}
              className="h-14 rounded-2xl bg-[var(--brand)] font-medium text-[var(--on-brand)] disabled:opacity-60"
            >
              {pending ? t.placing : t.place}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
