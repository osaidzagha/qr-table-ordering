"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { MenuData, MenuItem } from "@/lib/customer/data";
import { formatFils, tableName } from "@/lib/customer/format";
import { addLine, markOrderDone, readActiveOrder, useCart, type ActiveOrder } from "@/lib/customer/cart-store";
import { getOrderStatus } from "@/app/o/[id]/actions";
import { strings } from "@/lib/strings";
import { themeStyle, type Theme } from "@/lib/branding";
import { ChevronRight, Plus, Search } from "@/components/icons";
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
  restaurant: { name: string; logoUrl: string | null; coverUrl: string | null; paused: boolean; offline: boolean };
  theme: Theme;
  table: { label: string };
  menu: MenuData;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [active, setActive] = useState<ActiveOrder | null>(null);
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  const tabsRef = useRef<HTMLElement>(null);
  const cart = useCart(token);

  useEffect(() => {
    // Read after mount: localStorage does not exist on the server.
    const a = readActiveOrder(token);
    if (!a) return;
    let alive = true;
    // Only show the banner for an order that is still in progress.
    getOrderStatus(a.id, a.secret)
      .then((d) => {
        if (!alive) return;
        if (!d || d.status === "served" || d.status === "cancelled") return markOrderDone(a.id);
        setActive(a);
        setActiveStep(d.status === "new" && d.payFirst ? strings.customer.status.paidReceived : strings.customer.status.steps[d.status]);
      })
      .catch(() => alive && setActive(a));
    return () => {
      alive = false;
    };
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

  const showTabs = sections.length > 1 && !query;
  const showSearch = menu.items.length >= SEARCH_FROM;

  // Highlight the category being read. One observer, no scroll listeners.
  useEffect(() => {
    if (!showTabs) return;
    const els = sections.map((s) => document.getElementById(`sec-${s.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setCurrent(hit.target.id.replace("sec-", ""));
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections, showTabs]);

  useEffect(() => {
    const tab = tabsRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const bar = tabsRef.current;
    if (tab && bar) bar.scrollTo({ left: tab.offsetLeft - 20, behavior: "smooth" });
  }, [current]);

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const total = cart.reduce((n, l) => n + l.unit * l.qty, 0);
  const qtyOf = (id: string) => cart.reduce((n, l) => (l.itemId === id ? n + l.qty : n), 0);

  function quickAdd(item: MenuItem) {
    if (restaurant.paused || !item.orderable) return;
    if (item.groups.length > 0) return setOpen(item);
    addLine(token, { itemId: item.id, name: item.name, unit: item.price, qty: 1, choiceIds: [], options: [], note: "" });
    setBump((n) => n + 1);
  }

  const current_ = current ?? sections[0]?.id;

  return (
    <div style={themeStyle(theme)} className="adapt mx-auto flex min-h-dvh w-full max-w-2xl flex-col pb-32">
      <Hero name={restaurant.name} logoUrl={restaurant.logoUrl} coverUrl={restaurant.coverUrl} table={tableName(table.label)} />

      <div className="flex flex-col gap-3 px-5 pt-5">
        <ServiceButtons slug={slug} token={token} />

        {restaurant.paused && (
          <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
            {restaurant.offline ? t.offlineBanner : t.pausedBanner}
          </p>
        )}
        {active && (
          <Link
            href={`/o/${active.id}?s=${active.secret}`}
            className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
          >
            <span aria-hidden className="pulse-dot h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--brand)] dark:bg-[var(--gold)]" />
            <span className="flex-1 text-sm">
              <span className="font-semibold">{t.activeOrderTitle(active.number)}</span>
              <span className="text-zinc-500"> · {activeStep ?? t.trackIt}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-zinc-400" />
          </Link>
        )}
      </div>

      {(showTabs || showSearch) && (
        <div className="sticky top-0 z-10 mt-5 bg-[var(--background)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--background)]/85">
          {showSearch && (
            <div className="px-5 pt-3">
              <label className="flex h-11 items-center gap-2 rounded-full bg-white px-4 ring-1 ring-zinc-200 focus-within:ring-2 focus-within:ring-[var(--brand)] dark:bg-zinc-900 dark:ring-zinc-800">
                <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.search}
                  aria-label={t.search}
                  className="h-full w-full bg-transparent text-[15px] outline-none"
                />
              </label>
            </div>
          )}
          {showTabs && (
            <nav ref={tabsRef} aria-label={t.sections} className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
              {sections.map((s) => {
                const on = s.id === current_;
                return (
                  <a
                    key={s.id}
                    href={`#sec-${s.id}`}
                    aria-current={on ? "true" : undefined}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                      on
                        ? "bg-[var(--brand)] text-[var(--on-brand)]"
                        : "bg-white text-zinc-700 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
                    }`}
                  >
                    {s.name || t.menuSection}
                  </a>
                );
              })}
            </nav>
          )}
          <div className="h-px bg-zinc-200 dark:bg-zinc-800" />
        </div>
      )}

      <main className="flex flex-col gap-12 px-5 pt-8">
        {menu.items.length === 0 ? (
          <p className="py-16 text-center text-zinc-500">{t.noItems}</p>
        ) : sections.length === 0 ? (
          <p className="py-16 text-center text-zinc-500">{t.noMatches}</p>
        ) : (
          sections.map((s) => (
            <section key={s.id} id={`sec-${s.id}`} className="scroll-mt-32" aria-labelledby={`h-${s.id}`}>
              {s.name && (
                <div className="mb-2 flex items-baseline gap-3">
                  <h2 id={`h-${s.id}`} className="font-display text-[26px] leading-tight font-semibold">
                    {s.name}
                  </h2>
                  <span aria-hidden className="h-px flex-1 translate-y-[-4px] bg-[var(--gold)] opacity-40" />
                </div>
              )}
              <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {s.items.map((item) => (
                  <Dish
                    key={item.id}
                    item={item}
                    qty={qtyOf(item.id)}
                    canOrder={item.orderable && !restaurant.paused}
                    onOpen={() => setOpen(item)}
                    onAdd={() => quickAdd(item)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
        <p className="pb-4 text-center text-xs text-zinc-400">{t.pricesNote}</p>
      </main>

      {count > 0 && (
        <div className="bar-in fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/90 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href={`/r/${slug}/${token}/cart`}
            key={bump}
            className="bump mx-auto flex h-14 max-w-2xl items-center gap-3 rounded-full bg-[var(--brand)] pr-6 pl-2 text-[var(--on-brand)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.45)]"
          >
            <span className="tnum flex h-10 min-w-10 items-center justify-center rounded-full bg-white/15 px-2 text-sm font-semibold">{count}</span>
            <span className="flex-1 font-medium">{t.viewCart}</span>
            <span className="tnum font-semibold">{formatFils(total)}</span>
          </Link>
        </div>
      )}

      {open && <ItemSheet item={open} token={token} paused={restaurant.paused} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Hero({ name, logoUrl, coverUrl, table }: { name: string; logoUrl: string | null; coverUrl: string | null; table: string }) {
  const logo = logoUrl && (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoUrl} alt="" className="h-16 w-16 shrink-0 rounded-full bg-white object-cover shadow-md ring-2 ring-white/90" />
  );
  const chip = (
    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide text-white ring-1 ring-white/25 backdrop-blur">{table}</span>
  );
  if (coverUrl) {
    return (
      <header className="relative h-64 overflow-hidden sm:mt-4 sm:rounded-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
        <div className="absolute top-4 right-4">{chip}</div>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5">
          {logo}
          <h1 className="font-display min-w-0 text-[34px] leading-[1.05] font-semibold text-balance text-white">{name}</h1>
        </div>
      </header>
    );
  }
  return (
    <header className="relative overflow-hidden bg-[var(--brand)] text-[var(--on-brand)] sm:mt-4 sm:rounded-3xl">
      <div aria-hidden className="absolute -top-24 -right-16 h-64 w-64 rounded-full border border-white/10" />
      <div aria-hidden className="absolute -top-10 -right-28 h-64 w-64 rounded-full border border-white/10" />
      <div className="relative flex flex-col gap-6 px-5 pt-5 pb-7">
        <div className="flex justify-end">{chip}</div>
        <div className="flex items-end gap-4">
          {logo}
          <h1 className="font-display min-w-0 text-[34px] leading-[1.05] font-semibold text-balance">{name}</h1>
        </div>
      </div>
      <div aria-hidden className="h-[3px] bg-[var(--gold)] opacity-80" />
    </header>
  );
}

function Dish({
  item,
  qty,
  canOrder,
  onOpen,
  onAdd,
}: {
  item: MenuItem;
  qty: number;
  canOrder: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const addButton = canOrder && (
    <button
      type="button"
      onClick={onAdd}
      aria-label={item.groups.length ? t.customise(item.name) : t.addItem(item.name)}
      className={`flex h-10 min-w-10 items-center justify-center rounded-full px-2.5 shadow-sm transition-transform active:scale-95 ${
        qty > 0
          ? "bg-[var(--brand)] text-[var(--on-brand)]"
          : "bg-white text-[var(--brand)] ring-1 ring-zinc-300 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-600"
      }`}
    >
      {qty > 0 ? <span className="tnum text-sm font-semibold">{qty}</span> : <Plus className="h-5 w-5" />}
    </button>
  );

  return (
    <li className={`flex gap-4 py-5 ${item.orderable ? "" : "opacity-55"}`}>
      <button type="button" onClick={onOpen} disabled={!item.orderable} className="flex min-w-0 flex-1 flex-col gap-1 text-left">
        <span className="font-display text-[18px] leading-snug font-semibold">{item.name}</span>
        {item.description && (
          <span className="line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{item.description}</span>
        )}
        <span className="mt-1.5 flex items-center gap-2">
          <span className="tnum text-[15px] font-semibold">{formatFils(item.price)}</span>
          {!item.orderable && (
            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{t.soldOut}</span>
          )}
          {item.orderable && item.groups.length > 0 && <span className="text-xs text-zinc-500">{t.hasOptions}</span>}
        </span>
      </button>
      {item.imageUrl ? (
        <div className="relative shrink-0 self-start">
          <button type="button" onClick={onOpen} disabled={!item.orderable} aria-label={item.name} className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              width={104}
              height={104}
              className="h-[104px] w-[104px] rounded-2xl object-cover"
            />
          </button>
          {addButton && <div className="absolute -right-1.5 -bottom-1.5">{addButton}</div>}
        </div>
      ) : (
        addButton && <div className="shrink-0 self-center">{addButton}</div>
      )}
    </li>
  );
}
