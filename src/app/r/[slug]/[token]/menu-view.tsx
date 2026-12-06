"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { MenuData, MenuItem } from "@/lib/customer/data";
import { formatFils, tableName } from "@/lib/customer/format";
import { addLine, readActiveOrder, useCart, type ActiveOrder } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle, type Theme } from "@/lib/branding";
import { ItemSheet } from "./item-sheet";
import { ServiceButtons } from "./service-buttons";

const t = strings.customer;
const SEARCH_FROM = 14; // short menus do not need a search box

export function MenuView({
  slug,
  token,
  restaurant,
  theme,
  table,
  menu,
}: {
  slug: string;
  token: string;
  restaurant: { name: string; logoUrl: string | null; paused: boolean; offline: boolean };
  theme: Theme;
  table: { label: string };
  menu: MenuData;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [active, setActive] = useState<ActiveOrder | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  const tabsRef = useRef<HTMLElement>(null);
  const cart = useCart(token);

  useEffect(() => {
    // Read after mount: localStorage does not exist on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(readActiveOrder(token));
  }, [token]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (i: MenuItem) => !q || `${i.name} ${i.description ?? ""}`.toLowerCase().includes(q);
    const out: { id: string; name: string; items: MenuItem[] }[] = [];
    const loose = menu.items.filter((i) => !i.categoryId && match(i));
    if (loose.length) out.push({ id: "loose", name: menu.categories.length ? t.menuSection : "", items: loose });
    for (const c of menu.categories) {
      const items = menu.items.filter((i) => i.categoryId === c.id && match(i));
      if (items.length) out.push({ id: c.id, name: c.name, items });
    }
    return out;
  }, [menu, query]);

  const showTabs = menu.categories.length > 1 && !query;

  // Highlight the category being read. One observer, no scroll listeners.
  useEffect(() => {
    if (!showTabs) return;
    const els = sections.map((s) => document.getElementById(`sec-${s.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setCurrent(hit.target.id.replace("sec-", ""));
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections, showTabs]);

  useEffect(() => {
    const tab = tabsRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const bar = tabsRef.current;
    if (tab && bar) bar.scrollTo({ left: tab.offsetLeft - 16, behavior: "smooth" });
  }, [current]);

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const total = cart.reduce((n, l) => n + l.unit * l.qty, 0);

  function quickAdd(item: MenuItem) {
    if (restaurant.paused || !item.orderable) return;
    if (item.groups.length > 0) return setOpen(item);
    addLine(token, { itemId: item.id, name: item.name, unit: item.price, qty: 1, choiceIds: [], options: [], note: "" });
    setBump((n) => n + 1);
  }

  const current_ = current ?? sections[0]?.id;

  return (
    <div style={themeStyle(theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-2xl flex-col pb-28">
      <header>
        <div className="h-4 border-b-2 border-[var(--gold)] bg-[var(--brand)]" />
        <div className="flex items-center gap-4 px-5 pt-6 pb-5">
          {restaurant.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logoUrl} alt="" className="h-14 w-14 shrink-0 rounded-full border border-zinc-200 object-cover dark:border-zinc-800" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">{restaurant.name}</h1>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{tableName(table.label)}</p>
          </div>
        </div>
      </header>

      <ServiceButtons slug={slug} token={token} />

      {restaurant.paused && (
        <p role="status" className="mx-5 mt-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          {restaurant.offline ? t.offlineBanner : t.pausedBanner}
        </p>
      )}
      {active && (
        <div className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
          <span>{t.activeOrder(active.number)}</span>
          <Link href={`/o/${active.id}?s=${active.secret}`} className="font-medium underline">
            {t.viewOrder}
          </Link>
        </div>
      )}

      <div className="sticky top-0 z-10 mt-4 border-b border-zinc-200 bg-[var(--background)] dark:border-zinc-800">
        {menu.items.length >= SEARCH_FROM && (
          <div className="px-5 pt-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search}
              aria-label={t.search}
              className="h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-[var(--brand)] dark:border-zinc-700"
            />
          </div>
        )}
        {showTabs && (
          <nav ref={tabsRef} className="no-scrollbar relative flex gap-6 overflow-x-auto px-5">
            {sections.map((s) => {
              const on = s.id === current_;
              return (
                <a
                  key={s.id}
                  href={`#sec-${s.id}`}
                  aria-current={on ? "true" : undefined}
                  className={`shrink-0 border-b-2 py-3.5 text-[15px] ${
                    on
                      ? "border-[var(--brand)] font-semibold"
                      : "border-transparent text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {s.name || t.menuSection}
                </a>
              );
            })}
          </nav>
        )}
      </div>

      <main className="flex flex-col gap-10 px-5 pt-8">
        {menu.items.length === 0 ? (
          <p className="text-center text-zinc-600 dark:text-zinc-400">{t.noItems}</p>
        ) : sections.length === 0 ? (
          <p className="text-center text-zinc-600 dark:text-zinc-400">{t.noMatches}</p>
        ) : (
          sections.map((s) => (
            <section key={s.id} id={`sec-${s.id}`} className="scroll-mt-16">
              {s.name && <h2 className="mb-1 text-2xl font-semibold tracking-tight">{s.name}</h2>}
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {s.items.map((item) => {
                  const can = item.orderable && !restaurant.paused;
                  const inCart = cart.filter((l) => l.itemId === item.id).reduce((n, l) => n + l.qty, 0);
                  return (
                    <li key={item.id} className="flex gap-4 py-5">
                      <button
                        type="button"
                        onClick={() => setOpen(item)}
                        disabled={!item.orderable}
                        className="flex min-w-0 flex-1 flex-col gap-1.5 text-left disabled:opacity-60"
                      >
                        <span className="text-[17px] leading-snug font-medium">{item.name}</span>
                        {item.description && (
                          <span className="line-clamp-3 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {item.description}
                          </span>
                        )}
                        <span className="tnum mt-1 flex items-center gap-2 text-[15px] font-medium">
                          {formatFils(item.price)}
                          {!item.orderable && (
                            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-normal dark:bg-zinc-700">
                              {t.soldOut}
                            </span>
                          )}
                        </span>
                      </button>
                      <div className="relative shrink-0 self-start">
                        {item.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            width={112}
                            height={112}
                            className="h-28 w-28 rounded-xl object-cover"
                          />
                        )}
                        {can && (
                          <button
                            type="button"
                            onClick={() => quickAdd(item)}
                            aria-label={item.groups.length ? t.customise(item.name) : t.addItem(item.name)}
                            className={`flex h-11 w-11 items-center justify-center rounded-full border border-[var(--brand)] ${inCart > 0 ? "bg-[var(--brand)] text-[var(--on-brand)]" : "bg-white text-[var(--brand)] dark:border-zinc-500 dark:bg-zinc-900 dark:text-zinc-100"} text-2xl leading-none shadow-sm active:bg-[var(--brand)] active:text-[var(--on-brand)] ${
                              item.imageUrl ? "absolute -right-2 -bottom-2" : ""
                            }`}
                          >
                            {inCart > 0 ? <span className="tnum text-base font-semibold">{inCart}</span> : "+"}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </main>

      {count > 0 && (
        <div className="bar-in fixed inset-x-0 bottom-0 z-20 p-4">
          <Link
            href={`/r/${slug}/${token}/cart`}
            key={bump}
            className="bump mx-auto flex max-w-2xl items-center justify-between rounded-2xl bg-[var(--brand)] px-5 py-4 font-medium text-[var(--on-brand)] shadow-lg"
          >
            <span>
              {t.viewCart} · {t.cartCount(count)}
            </span>
            <span className="tnum font-semibold text-[var(--gold-on-brand)]">{formatFils(total)}</span>
          </Link>
        </div>
      )}

      {open && (
        <ItemSheet item={open} token={token} paused={restaurant.paused} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
