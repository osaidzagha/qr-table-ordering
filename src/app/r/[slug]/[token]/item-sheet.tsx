"use client";

import { useEffect, useRef, useState } from "react";
import type { MenuGroup, MenuItem } from "@/lib/customer/data";
import { formatFils } from "@/lib/customer/format";
import { addLine } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { Check, Minus, Plus, X } from "@/components/icons";

const t = strings.customer;

function rule(g: MenuGroup) {
  if (g.required) return g.min === 1 && g.max === 1 ? t.chooseOne : t.chooseRange(g.min, g.max);
  return t.optionalUpTo(g.max);
}

export function ItemSheet({
  item,
  token,
  paused,
  onClose,
}: {
  item: MenuItem;
  token: string;
  paused: boolean;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      opener?.focus?.();
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const selected = item.groups.flatMap((g) =>
    (picked[g.id] ?? []).map((id) => ({ g, c: g.choices.find((c) => c.id === id)! })),
  );
  const unit = item.price + selected.reduce((n, s) => n + (s.g.type === "removals" ? 0 : s.c.delta), 0);
  const valid = item.groups.every((g) => {
    const n = (picked[g.id] ?? []).length;
    return n <= g.max && n >= (g.required ? g.min : 0);
  });

  function toggle(g: MenuGroup, id: string) {
    setPicked((p) => {
      const cur = p[g.id] ?? [];
      if (g.max === 1) return { ...p, [g.id]: cur[0] === id && !g.required ? [] : [id] };
      if (cur.includes(id)) return { ...p, [g.id]: cur.filter((x) => x !== id) };
      if (cur.length >= g.max) return p;
      return { ...p, [g.id]: [...cur, id] };
    });
  }

  function add() {
    addLine(token, {
      itemId: item.id,
      name: item.name,
      unit,
      qty,
      choiceIds: selected.map((s) => s.c.id),
      options: selected.map((s) => ({ type: s.g.type, name: s.c.name, delta: s.g.type === "removals" ? 0 : s.c.delta })),
      note: note.trim(),
    });
    onClose();
  }

  const groupDone = (g: MenuGroup) => {
    const n = (picked[g.id] ?? []).length;
    return n >= (g.required ? g.min : 0) && n <= g.max;
  };

  const closeButton = (overlay: boolean) => (
    <button
      type="button"
      onClick={onClose}
      aria-label={t.close}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
        overlay ? "bg-white/90 text-zinc-900 shadow-md backdrop-blur" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
      }`}
    >
      <X className="h-5 w-5" />
    </button>
  );

  return (
    <div className="fade-in fixed inset-0 z-30 flex items-end justify-center bg-black/55 sm:items-center sm:p-6" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        onClick={(e) => e.stopPropagation()}
        className="sheet-in flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[var(--background)] outline-none sm:rounded-3xl"
      >
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {item.imageUrl ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl} alt="" className="aspect-[4/3] max-h-80 w-full object-cover" />
              <div className="absolute top-3 right-3">{closeButton(true)}</div>
            </div>
          ) : (
            <div className="flex justify-center pt-2.5 sm:hidden">
              <span aria-hidden className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>
          )}

          <div className="flex flex-col gap-2 px-5 pt-5 pb-2">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[28px] leading-tight font-semibold">{item.name}</h2>
              {!item.imageUrl && closeButton(false)}
            </div>
            {item.description && <p className="text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{item.description}</p>}
            <p className="tnum text-lg font-semibold">{formatFils(item.price)}</p>
          </div>

          {item.groups.map((g) => (
            <fieldset key={g.id} className="mt-4 border-t border-zinc-200 px-5 pt-5 dark:border-zinc-800">
              <legend className="contents">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{g.name}</div>
                    <div className="text-xs text-zinc-500">{rule(g)}</div>
                  </div>
                  {g.required &&
                    (groupDone(g) ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                        <Check className="h-3.5 w-3.5" /> {t.done}
                      </span>
                    ) : (
                      <span className="rounded-full bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">{t.required}</span>
                    ))}
                </div>
              </legend>
              <div className="flex flex-col">
                {g.choices.map((c) => {
                  const on = (picked[g.id] ?? []).includes(c.id);
                  const full = !on && g.max > 1 && (picked[g.id] ?? []).length >= g.max;
                  const radio = g.max === 1;
                  return (
                    <label
                      key={c.id}
                      className={`flex min-h-13 cursor-pointer items-center gap-3 border-b border-zinc-100 py-3 last:border-0 dark:border-zinc-900 ${
                        !c.available || full ? "cursor-not-allowed opacity-45" : ""
                      }`}
                    >
                      <input
                        type={radio ? "radio" : "checkbox"}
                        name={g.id}
                        checked={on}
                        disabled={!c.available || full}
                        onChange={() => toggle(g, c.id)}
                        onClick={() => radio && on && !g.required && toggle(g, c.id)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden
                        className={`flex h-6 w-6 shrink-0 items-center justify-center border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand)] peer-focus-visible:ring-offset-2 ${
                          radio ? "rounded-full" : "rounded-md"
                        } ${on ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]" : "border-zinc-300 dark:border-zinc-600"}`}
                      >
                        {on && (radio ? <span className="h-2 w-2 rounded-full bg-[var(--on-brand)]" /> : <Check className="h-4 w-4" />)}
                      </span>
                      <span className="flex-1 text-[15px]">
                        {g.type === "removals" ? `${t.noRemove} ${c.name}` : c.name}
                        {!c.available && <span className="ml-2 text-xs text-zinc-500">{t.unavailableChoice}</span>}
                      </span>
                      {g.type !== "removals" && c.delta > 0 && (
                        <span className="tnum text-sm text-zinc-600 dark:text-zinc-400">+{formatFils(c.delta)}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div className="mt-4 border-t border-zinc-200 px-5 pt-5 pb-6 dark:border-zinc-800">
            <label className="flex flex-col gap-2">
              <span className="font-semibold">{t.note}</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={140}
                rows={2}
                placeholder={t.notePlaceholder}
                className="resize-none rounded-2xl bg-white px-4 py-3 text-[15px] ring-1 ring-zinc-200 outline-none focus:ring-2 focus:ring-[var(--brand)] dark:bg-zinc-900 dark:ring-zinc-800"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-zinc-200 bg-[var(--background)] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800">
          <div className="flex h-14 items-center rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700" aria-label={t.quantity}>
            <button type="button" aria-label={t.decrease} disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="flex h-14 w-12 items-center justify-center disabled:opacity-30">
              <Minus className="h-5 w-5" />
            </button>
            <span className="tnum w-6 text-center text-lg font-semibold" aria-live="polite">{qty}</span>
            <button type="button" aria-label={t.increase} disabled={qty >= 20} onClick={() => setQty(qty + 1)} className="flex h-14 w-12 items-center justify-center disabled:opacity-30">
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={add}
            disabled={!valid || paused}
            className="flex h-14 flex-1 items-center justify-between gap-3 rounded-full bg-[var(--brand)] px-6 font-semibold text-[var(--on-brand)] shadow-md transition-opacity disabled:opacity-40"
          >
            <span>{valid ? t.add : t.chooseRequired}</span>
            <span className="tnum">{formatFils(unit * qty)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
