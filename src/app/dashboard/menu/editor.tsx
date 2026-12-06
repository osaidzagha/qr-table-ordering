"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, ChevronDown, ChevronUp, Trash } from "@/components/icons";
import { compressImage } from "@/lib/image";
import { formatAmount } from "@/lib/customer/format";
import { strings } from "@/lib/strings";
import {
  createCategory,
  createCategories,
  createItem,
  removeCategory,
  removeItem,
  renameCategory,
  reorderCategories,
  reorderItems,
  setItemAvailability,
  setItemPhoto,
  updateItem,
  type Result,
} from "./editor-actions";

const t = strings.menu.editor;

export type Cat = { id: string; name: string; active: boolean };
export type Dish = {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  available: boolean;
  categoryId: string | null;
  groupIds: string[];
};
export type Group = { id: string; name: string };

const input =
  "h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";
const iconBtn =
  "flex h-9 w-9 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-zinc-800";
const primary =
  "h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 text-sm font-medium text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400";
const secondary = "h-11 rounded-lg border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700";

const fmt = (n: number) => formatAmount(n);

export function MenuEditor({
  initialCategories,
  initialItems,
  groups,
  previewUrl,
}: {
  initialCategories: Cat[];
  initialItems: Dish[];
  groups: Group[];
  previewUrl: string | null;
}) {
  const [cats, setCats] = useState(initialCategories);
  const [items, setItems] = useState(initialItems);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null); // category id, or "none"
  const [newCat, setNewCat] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  /** Runs a server action; shows its error, returns the result when it worked. */
  async function run<T extends object>(fn: () => Promise<Result<T>>): Promise<(T & { ok: true }) | null> {
    setError(null);
    try {
      const res = await fn();
      if (!res.ok) {
        setError(res.error);
        return null;
      }
      return res;
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      return null;
    }
  }

  const patch = (id: string, p: Partial<Dish>) => setItems((all) => all.map((i) => (i.id === id ? { ...i, ...p } : i)));

  async function addCategory(name: string) {
    const res = await run(() => createCategory(name));
    if (!res) return false;
    setCats((c) => [...c, { id: res.id, name: name.trim(), active: true }]);
    return res.id;
  }

  async function quickStart() {
    const res = await run(() => createCategories(["Starters", "Mains", "Desserts", "Drinks"]));
    if (res) setCats((c) => [...c, ...res.created.map((x) => ({ ...x, active: true }))]);
  }

  function moveCat(index: number, dir: -1 | 1) {
    const next = [...cats];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setCats(next);
    void run(() => reorderCategories(next.map((c) => c.id)));
  }

  function moveDish(catId: string | null, id: string, dir: -1 | 1) {
    const inCat = items.filter((i) => i.categoryId === catId);
    const index = inCat.findIndex((i) => i.id === id);
    const j = index + dir;
    if (j < 0 || j >= inCat.length) return;
    const reordered = [...inCat];
    [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
    // Keep the other categories' positions; replace this category's dishes in order.
    let k = 0;
    setItems((all) => all.map((i) => (i.categoryId === catId ? reordered[k++] : i)));
    void run(() => reorderItems(reordered.map((i) => i.id)));
  }

  const uncategorised = items.filter((i) => !i.categoryId);
  const empty = cats.length === 0 && items.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
        </div>
        <div className="flex gap-2">
          {!empty && (
            <Link href="/dashboard/menu/import" className={`${secondary} flex items-center`}>
              {t.importLink}
            </Link>
          )}
          {previewUrl && (
            <Link href={previewUrl} target="_blank" className={`${secondary} flex items-center`}>
              {t.preview}
            </Link>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-900">
          {error}
        </p>
      )}

      {empty && newCat === null && (
        <section className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <h2 className="text-lg font-semibold">{t.startTitle}</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-600 dark:text-zinc-400">{t.startBody}</p>
          <div className="mx-auto mt-6 flex max-w-xs flex-col items-stretch gap-3">
            <Link href="/dashboard/menu/import" className={`${primary} flex items-center justify-center`}>
              {t.importLink}
            </Link>
            <button type="button" className={`${secondary} h-auto min-h-11 py-2`} onClick={() => start(() => quickStart())} disabled={pending}>
              {t.startQuick}
            </button>
            <button type="button" className="py-1 text-sm text-zinc-500 underline" onClick={() => setNewCat("")}>
              {t.startOwn}
            </button>
          </div>
        </section>
      )}

      {uncategorised.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-white p-4 shadow-sm dark:border-amber-700 dark:bg-zinc-900/60">
          <h2 className="text-lg font-semibold">{t.uncategorised}</h2>
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{t.uncategorisedHint}</p>
          <DishList
            catId={null}
            dishes={uncategorised}
            cats={cats}
            groups={groups}
            openId={openId}
            setOpenId={setOpenId}
            patch={patch}
            setItems={setItems}
            run={run}
            move={moveDish}
          />
        </section>
      )}

      {cats.map((c, index) => {
        const dishes = items.filter((i) => i.categoryId === c.id);
        return (
          <section key={c.id} aria-label={c.name} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
            <CategoryHeader
              cat={c}
              count={dishes.length}
              first={index === 0}
              last={index === cats.length - 1}
              onRename={async (name) => {
                const ok = await run(() => renameCategory(c.id, name));
                if (ok) setCats((all) => all.map((x) => (x.id === c.id ? { ...x, name: name.trim() } : x)));
                return !!ok;
              }}
              onMove={(d) => moveCat(index, d)}
              onDelete={async () => {
                if (!window.confirm(t.confirmDeleteCategory(c.name))) return;
                const ok = await run(() => removeCategory(c.id));
                if (!ok) return;
                setCats((all) => all.filter((x) => x.id !== c.id));
                setItems((all) => all.map((i) => (i.categoryId === c.id ? { ...i, categoryId: null } : i)));
              }}
            />
            <DishList
              catId={c.id}
              dishes={dishes}
              cats={cats}
              groups={groups}
              openId={openId}
              setOpenId={setOpenId}
              patch={patch}
              setItems={setItems}
              run={run}
              move={moveDish}
            />
            {adding === c.id ? (
              <AddDish
                onCreate={async (v) => {
                  const res = await run(() => createItem(c.id, v));
                  if (!res) return false;
                  setItems((all) => [
                    ...all,
                    {
                      id: res.id,
                      name: v.name.trim(),
                      description: v.description.trim(),
                      price: res.price,
                      imageUrl: null,
                      available: true,
                      categoryId: c.id,
                      groupIds: [],
                    },
                  ]);
                  return true;
                }}
                onClose={() => setAdding(null)}
              />
            ) : (
              <button
                type="button"
                onClick={() => setAdding(c.id)}
                className="mt-2 flex h-11 w-full items-center justify-center rounded-lg border border-dashed border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                + {t.addDish}
              </button>
            )}
          </section>
        );
      })}

      {newCat !== null ? (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newCat.trim()) return;
            const id = await addCategory(newCat);
            if (id) {
              setNewCat(null);
              setAdding(id);
            }
          }}
        >
          <input
            autoFocus
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            maxLength={80}
            aria-label={t.categoryName}
            placeholder={t.categoryName}
            className={input}
            onKeyDown={(e) => e.key === "Escape" && setNewCat(null)}
          />
          <button type="submit" className={primary}>
            {t.add}
          </button>
          <button type="button" className={secondary} onClick={() => setNewCat(null)}>
            {t.cancel}
          </button>
        </form>
      ) : (
        !empty && (
          <button type="button" onClick={() => setNewCat("")} className={`${secondary} self-start`}>
            + {t.addCategory}
          </button>
        )
      )}

    </div>
  );
}

function CategoryHeader({
  cat,
  count,
  first,
  last,
  onRename,
  onMove,
  onDelete,
}: {
  cat: Cat;
  count: number;
  first: boolean;
  last: boolean;
  onRename: (name: string) => Promise<boolean>;
  onMove: (d: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cat.name);

  async function commit() {
    if (name.trim() && name.trim() !== cat.name) {
      if (!(await onRename(name))) setName(cat.name);
    } else setName(cat.name);
    setEditing(false);
  }

  return (
    <div className="flex items-center gap-1 border-b border-zinc-200 pb-2 dark:border-zinc-800">
      {editing ? (
        <input
          autoFocus
          value={name}
          maxLength={80}
          aria-label={t.renameLabel}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setName(cat.name);
              setEditing(false);
            }
          }}
          className={`${input} max-w-xs text-lg font-semibold`}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`${t.renameLabel}: ${cat.name}`}
          className="min-w-0 truncate rounded-md px-1 py-1 text-left text-xl font-semibold tracking-tight hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          {cat.name}
        </button>
      )}
      <span className="ml-2 text-sm text-zinc-500">{count}</span>
      <div className="ml-auto flex items-center">
        <button type="button" className={iconBtn} aria-label={t.moveUp} disabled={first} onClick={() => onMove(-1)}>
          <ChevronUp />
        </button>
        <button type="button" className={iconBtn} aria-label={t.moveDown} disabled={last} onClick={() => onMove(1)}>
          <ChevronDown />
        </button>
        <button type="button" className={iconBtn} aria-label={t.deleteCategory} onClick={onDelete}>
          <Trash />
        </button>
      </div>
    </div>
  );
}

function DishList({
  catId,
  dishes,
  cats,
  groups,
  openId,
  setOpenId,
  patch,
  setItems,
  run,
  move,
}: {
  catId: string | null;
  dishes: Dish[];
  cats: Cat[];
  groups: Group[];
  openId: string | null;
  setOpenId: (id: string | null) => void;
  patch: (id: string, p: Partial<Dish>) => void;
  setItems: React.Dispatch<React.SetStateAction<Dish[]>>;
  run: <T extends object>(fn: () => Promise<Result<T>>) => Promise<(T & { ok: true }) | null>;
  move: (catId: string | null, id: string, d: -1 | 1) => void;
}) {
  if (dishes.length === 0) return <p className="py-4 text-sm text-zinc-500">{t.emptyCategory}</p>;
  return (
    <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {dishes.map((d, i) => (
        <li key={d.id} className="py-3">
          <div className="flex items-center gap-3">
            <PhotoButton dish={d} patch={patch} run={run} />
            <button
              type="button"
              onClick={() => setOpenId(openId === d.id ? null : d.id)}
              aria-expanded={openId === d.id}
              className="min-w-0 flex-1 text-left"
            >
              <span className={`block truncate font-medium ${d.available ? "" : "text-zinc-500 line-through"}`}>{d.name}</span>
              {d.description && <span className="block truncate text-sm text-zinc-600 dark:text-zinc-400">{d.description}</span>}
            </button>
            <span className="shrink-0 text-sm tabular-nums">{fmt(d.price)}</span>
            <button
              type="button"
              role="switch"
              aria-checked={d.available}
              aria-label={`${t.available}: ${d.name}`}
              onClick={async () => {
                const next = !d.available;
                patch(d.id, { available: next });
                const ok = await run(() => setItemAvailability(d.id, next));
                if (!ok) patch(d.id, { available: !next });
              }}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${d.available ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-600"}`}
            >
              <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${d.available ? "translate-x-5" : ""}`} />
            </button>
            <div className="hidden shrink-0 sm:flex">
              <button type="button" className={iconBtn} aria-label={t.moveUp} disabled={i === 0} onClick={() => move(catId, d.id, -1)}>
                <ChevronUp />
              </button>
              <button type="button" className={iconBtn} aria-label={t.moveDown} disabled={i === dishes.length - 1} onClick={() => move(catId, d.id, 1)}>
                <ChevronDown />
              </button>
            </div>
          </div>
          {openId === d.id && (
            <DishEditor
              dish={d}
              cats={cats}
              groups={groups}
              run={run}
              patch={patch}
              onClose={() => setOpenId(null)}
              onDelete={async () => {
                if (!window.confirm(t.confirmDeleteDish(d.name))) return;
                const ok = await run(() => removeItem(d.id));
                if (ok) setItems((all) => all.filter((x) => x.id !== d.id));
              }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function PhotoButton({
  dish,
  patch,
  run,
}: {
  dish: Dish;
  patch: (id: string, p: Partial<Dish>) => void;
  run: <T extends object>(fn: () => Promise<Result<T>>) => Promise<(T & { ok: true }) | null>;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      let small = file;
      try {
        small = await compressImage(file);
      } catch {
        // Keep the original; the server validates type and size.
      }
      const fd = new FormData();
      fd.set("id", dish.id);
      fd.set("photo", small);
      const res = await run(() => setItemPhoto(fd));
      if (res) patch(dish.id, { imageUrl: res.url });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        aria-label={`${dish.imageUrl ? t.changePhoto : t.photo}: ${dish.name}`}
        className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900"
      >
        {dish.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          busy ? <span aria-hidden>…</span> : <Camera className="h-5 w-5" />
        )}
        {busy && dish.imageUrl && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">…</span>}
      </button>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={onFile} />
    </>
  );
}

function DishEditor({
  dish,
  cats,
  groups,
  run,
  patch,
  onClose,
  onDelete,
}: {
  dish: Dish;
  cats: Cat[];
  groups: Group[];
  run: <T extends object>(fn: () => Promise<Result<T>>) => Promise<(T & { ok: true }) | null>;
  patch: (id: string, p: Partial<Dish>) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(fmt(dish.price));
  const [description, setDescription] = useState(dish.description);
  const [categoryId, setCategoryId] = useState(dish.categoryId ?? "");
  const [groupIds, setGroupIds] = useState(dish.groupIds);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await run(() => updateItem(dish.id, { name, price, description, categoryId: categoryId || null, groupIds }));
    setSaving(false);
    if (!res) return;
    patch(dish.id, {
      name: name.trim(),
      description: description.trim(),
      price: res.price,
      categoryId: categoryId || null,
      groupIds,
    });
    onClose();
  }

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-3 rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-200 dark:bg-zinc-800/60 dark:ring-zinc-700">
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.dishName}
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.price}
          <input value={price} onChange={(e) => setPrice(e.target.value)} required inputMode="decimal" className={input} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.description}
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          rows={2}
          className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.category}
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
          <option value="">{t.noCategory}</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {groups.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{t.choices}</legend>
          {groups.map((g) => (
            <label key={g.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={groupIds.includes(g.id)}
                onChange={(e) => setGroupIds((ids) => (e.target.checked ? [...ids, g.id] : ids.filter((x) => x !== g.id)))}
                className="h-4 w-4"
              />
              {g.name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={saving} className={primary}>
          {saving ? t.saving : t.save}
        </button>
        <button type="button" onClick={onClose} className={secondary}>
          {t.cancel}
        </button>
        {dish.imageUrl && (
          <button
            type="button"
            className="text-sm underline"
            onClick={async () => {
              const fd = new FormData();
              fd.set("id", dish.id);
              const res = await run(() => setItemPhoto(fd));
              if (res) patch(dish.id, { imageUrl: null });
            }}
          >
            {t.removePhoto}
          </button>
        )}
        <button type="button" onClick={onDelete} className="ml-auto text-sm text-red-600 underline">
          {t.deleteDish}
        </button>
      </div>
    </form>
  );
}

function AddDish({ onCreate, onClose }: { onCreate: (v: { name: string; price: string; description: string }) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = await onCreate({ name, price, description });
    setBusy(false);
    if (ok) {
      // Stay open so several dishes can be added quickly.
      setName("");
      setPrice("");
      setDescription("");
      nameRef.current?.focus();
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-3 rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-200 dark:bg-zinc-800/60 dark:ring-zinc-700" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <input ref={nameRef} autoFocus value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} aria-label={t.dishName} placeholder={t.dishName} className={input} />
        <input value={price} onChange={(e) => setPrice(e.target.value)} required inputMode="decimal" aria-label={t.price} placeholder={t.price} className={input} />
      </div>
      <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} aria-label={t.description} placeholder={t.description} className={input} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primary}>
          {busy ? t.adding : t.add}
        </button>
        <button type="button" onClick={onClose} className={secondary}>
          {t.done}
        </button>
      </div>
    </form>
  );
}
