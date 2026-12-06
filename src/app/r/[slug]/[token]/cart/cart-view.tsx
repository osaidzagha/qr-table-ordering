"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatFils, tableName } from "@/lib/customer/format";
import { saveActiveOrder, useCart, writeCart } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle, type Theme } from "@/lib/branding";
import { placeOrder } from "../actions";
import { ArrowLeft, Minus, Plus, Trash } from "@/components/icons";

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

  const count = cart.reduce((n, l) => n + l.qty, 0);

  const notice = "rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900";

  return (
    <div style={themeStyle(theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-2xl flex-col pb-56">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-[var(--background)]/90 px-3 py-3 backdrop-blur">
        <Link href={`/r/${slug}/${token}`} aria-label={t.backToMenu} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-xl leading-tight font-semibold">{t.cartTitle}</h1>
          <p className="text-xs text-zinc-500">{tableName(table)}</p>
        </div>
      </header>

      <div className="flex flex-col gap-4 px-5 pt-2">
        {paused && <p role="status" className={notice}>{offline ? t.offlineBanner : t.pausedBanner}</p>}
        {message && <p role="alert" className={notice}>{message}</p>}

        {cart.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="font-display text-2xl font-semibold">{t.cartEmpty}</p>
            <Link href={`/r/${slug}/${token}`} className="rounded-full bg-[var(--brand)] px-6 py-3 font-medium text-[var(--on-brand)]">
              {t.browseMenu}
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-200 rounded-3xl bg-white px-4 shadow-sm ring-1 ring-zinc-200 dark:divide-zinc-800 dark:bg-zinc-900 dark:ring-zinc-800">
            {cart.map((l) => (
              <li key={l.id} className="flex gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[17px] leading-snug font-semibold">{l.name}</div>
                  {l.options.length > 0 && (
                    <div className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                      {l.options.map((o, i) => (
                        <span key={i}>
                          {i > 0 && ", "}
                          {o.type === "removals" ? <strong className="font-semibold">{`${t.noRemove} ${o.name}`}</strong> : o.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {l.note && <div className="mt-0.5 text-sm text-zinc-600 italic dark:text-zinc-400">“{l.note}”</div>}
                  <div className="mt-3 flex h-10 w-fit items-center rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700">
                    <button
                      type="button"
                      aria-label={l.qty === 1 ? t.remove : t.decrease}
                      disabled={pending}
                      onClick={() => change(l.id, l.qty - 1)}
                      className="flex h-10 w-10 items-center justify-center"
                    >
                      {l.qty === 1 ? <Trash className="h-4 w-4 text-zinc-500" /> : <Minus className="h-4 w-4" />}
                    </button>
                    <span className="tnum w-6 text-center font-semibold">{l.qty}</span>
                    <button
                      type="button"
                      aria-label={t.increase}
                      disabled={pending || l.qty >= 20}
                      onClick={() => change(l.id, l.qty + 1)}
                      className="flex h-10 w-10 items-center justify-center disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <span className="tnum shrink-0 font-semibold">{formatFils(l.unit * l.qty)}</span>
              </li>
            ))}
          </ul>
        )}

        {cart.length > 0 && (
          <Link href={`/r/${slug}/${token}`} className="flex h-12 items-center justify-center gap-2 rounded-full text-sm font-medium ring-1 ring-zinc-300 dark:ring-zinc-700">
            <Plus className="h-4 w-4" /> {t.addMore}
          </Link>
        )}
      </div>

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-[var(--background)]/95 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-zinc-800">
          <div className="mx-auto flex max-w-2xl flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">
                {t.total} · {t.cartCount(count)}
              </span>
              <span className="tnum text-2xl font-semibold">{formatFils(total)}</span>
            </div>
            <button
              type="button"
              onClick={submit}
              disabled={pending || paused}
              className="h-14 rounded-full bg-[var(--brand)] text-base font-semibold text-[var(--on-brand)] shadow-md disabled:opacity-50"
            >
              {pending ? t.placing : t.place}
            </button>
            <p className="text-center text-xs text-zinc-500">{payFirst ? t.paymentFirst : t.paymentAtVenue}</p>
          </div>
        </div>
      )}
    </div>
  );
}
