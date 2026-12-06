"use client";

import { useEffect, useMemo, useState } from "react";
import { setItemAvailable } from "./actions";
import { Search, X } from "@/components/icons";

export type BoardDish = { id: string; name: string; available: boolean; category: string };

/** Panel for the kitchen: switch a dish off when it runs out, back on when it is ready again. */
export function SoldOutPanel({ dishes, onClose }: { dishes: BoardDish[]; onClose: () => void }) {
  const [state, setState] = useState(() => new Map(dishes.map((d) => [d.id, d.available])));
  const [q, setQ] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = new Map<string, BoardDish[]>();
    for (const d of dishes) {
      if (term && !d.name.toLowerCase().includes(term)) continue;
      out.set(d.category, [...(out.get(d.category) ?? []), d]);
    }
    return [...out.entries()];
  }, [dishes, q]);

  const soldOut = [...state.values()].filter((v) => !v).length;

  async function flip(id: string) {
    const next = !state.get(id);
    setState(new Map(state).set(id, next));
    setError(false);
    if (!(await setItemAvailable(id, next))) {
      setState((s) => new Map(s).set(id, !next));
      setError(true);
    }
  }

  return (
    <div className="fade-in fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Sold out dishes"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-zinc-950"
      >
        <header className="flex items-start justify-between gap-3 border-b border-zinc-200 p-5 dark:border-zinc-800">
          <div>
            <h2 className="text-xl font-semibold">Sold out</h2>
            <p className="text-sm text-zinc-500">
              {soldOut === 0 ? "Everything is available." : `${soldOut} ${soldOut === 1 ? "dish is" : "dishes are"} hidden from guests.`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="p-4 pb-2">
          <label className="flex h-11 items-center gap-2 rounded-full bg-zinc-100 px-4 dark:bg-zinc-900">
            <Search className="h-4 w-4 text-zinc-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a dish" className="h-full w-full bg-transparent outline-none" />
          </label>
        </div>
        {error && <p role="alert" className="mx-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not save. Check the connection and try again.</p>}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {groups.length === 0 && <p className="py-10 text-center text-sm text-zinc-500">No dishes found.</p>}
          {groups.map(([cat, list]) => (
            <section key={cat} className="mt-4">
              <h3 className="mb-1 px-1 text-xs font-semibold tracking-wide text-zinc-500">{cat}</h3>
              <ul className="divide-y divide-zinc-100 rounded-2xl ring-1 ring-zinc-200 dark:divide-zinc-800 dark:ring-zinc-800">
                {list.map((d) => {
                  const on = state.get(d.id);
                  return (
                    <li key={d.id}>
                      <button type="button" onClick={() => void flip(d.id)} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left">
                        <span className={on ? "font-medium" : "text-zinc-400 line-through"}>{d.name}</span>
                        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"}`}>
                          {on ? "Available" : "Sold out"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}
