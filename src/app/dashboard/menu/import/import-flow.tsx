"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { compressImage } from "@/lib/image";
import { strings } from "@/lib/strings";
import { importMenu } from "./actions";

const t = strings.importMenu;
const MAX_FILES = 5;
const MAX_BYTES = 3_800_000;
const PRICE = /^\d{1,7}([.,]\d{1,3})?$/;

const primary =
  "h-12 rounded-xl bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400";
const secondary = "h-12 rounded-xl border border-zinc-300 px-5 text-sm font-medium dark:border-zinc-700";
const field =
  "h-12 rounded-xl border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

type Picked = { file: File; url: string | null };
type Row = { key: string; name: string; description: string; price: string; note: string; on: boolean; dup: boolean };
type Cat = { key: string; name: string; rows: Row[] };

export function ImportFlow({ existing }: { existing: string[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const known = new Set(existing);

  // Leaving the review would lose the reading, so ask first.
  useEffect(() => {
    if (!cats) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [cats]);

  useEffect(() => () => picked.forEach((p) => p.url && URL.revokeObjectURL(p.url)), [picked]);

  async function onFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next = [...picked];
    for (const f of Array.from(list)) {
      const isPdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
      if (!isPdf && !/^image\/(jpeg|png|webp)$/.test(f.type)) {
        setError(t.badType);
        continue;
      }
      // Phone photos are huge; shrink them so the upload is fast and fits the size limit.
      const file = isPdf ? f : await compressImage(f, 2000).catch(() => f);
      next.push({ file, url: isPdf ? null : URL.createObjectURL(file) });
    }
    if (next.length > MAX_FILES) setError(t.tooMany);
    if (next.some((p) => p.file.type === "application/pdf") && next.length > 1) setError(t.pdfAlone);
    setPicked(next.slice(0, MAX_FILES));
    if (input.current) input.current.value = "";
  }

  async function read() {
    setError(null);
    if (picked.reduce((n, p) => n + p.file.size, 0) > MAX_BYTES) return setError(t.tooBig);
    if (picked.length > 1 && picked.some((p) => p.file.type === "application/pdf")) return setError(t.pdfAlone);
    setBusy(true);
    try {
      const body = new FormData();
      picked.forEach((p) => body.append("files", p.file));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 115_000);
      const res = await fetch("/api/menu-import", { method: "POST", body, signal: ctrl.signal });
      clearTimeout(timer);
      const data = await res.json().catch(() => null);
      if (!data?.ok) return setError(data?.error ?? (res.status === 413 ? t.tooBig : t.network));
      const result: Cat[] = (data.categories as { name: string; items: { name: string; description: string; price: string | null; note: string }[] }[]).map(
        (c, ci) => ({
          key: `c${ci}`,
          name: c.name,
          rows: c.items.map((i, ri) => {
            const dup = known.has(`${c.name.trim().toLowerCase()}|${i.name.trim().toLowerCase()}`);
            return { key: `c${ci}r${ri}`, name: i.name, description: i.description, price: i.price ?? "", note: i.note, on: !dup, dup };
          }),
        }),
      );
      setWarnings(data.warnings ?? []);
      if (result.length === 0) setError(data.warnings?.[0] ?? t.nothing);
      else setCats(result);
    } catch {
      setError(t.network);
    } finally {
      setBusy(false);
    }
  }

  const setRow = (ck: string, rk: string, patch: Partial<Row>) =>
    setCats((all) => all && all.map((c) => (c.key === ck ? { ...c, rows: c.rows.map((r) => (r.key === rk ? { ...r, ...patch } : r)) } : c)));

  const chosen = (cats ?? []).flatMap((c) => c.rows.filter((r) => r.on));
  const badPrice = (r: Row) => r.on && !PRICE.test(r.price.trim());
  const blocked = (cats ?? []).some((c) => c.rows.some(badPrice)) || chosen.some((r) => !r.name.trim());

  async function save() {
    if (!cats) return;
    setSaving(true);
    setError(null);
    const payload = cats
      .map((c) => ({
        name: c.name,
        items: c.rows.filter((r) => r.on).map((r) => ({ name: r.name, description: r.description, price: r.price.replace(",", ".") })),
      }))
      .filter((c) => c.items.length);
    const res = await importMenu(payload).catch(() => null);
    if (!res || !res.ok) {
      setSaving(false);
      return setError(res?.error ?? t.network);
    }
    setCats(null);
    router.push("/dashboard/menu");
  }

  if (!cats) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
        </div>

        <label
          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-zinc-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 ${
            picked.length >= MAX_FILES || busy ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <span className="text-lg font-semibold">{t.pick}</span>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">{t.pickHint}</span>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            onChange={(e) => void onFiles(e.target.files)}
          />
        </label>

        {picked.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {picked.map((p, i) => (
              <li key={i} className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900">
                {p.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.url} alt="" className="h-32 w-full rounded-lg object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-center rounded-lg bg-zinc-100 text-sm font-medium dark:bg-zinc-800">PDF</div>
                )}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="truncate text-xs text-zinc-600 dark:text-zinc-400">{(p.file.size / 1024).toFixed(0)} KB</span>
                  <button
                    type="button"
                    className="min-h-10 text-sm underline"
                    disabled={busy}
                    onClick={() => setPicked((all) => all.filter((_, j) => j !== i))}
                  >
                    {t.remove}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-100 p-3 text-sm text-red-900">
            {error}
          </p>
        )}
        {busy && (
          <p role="status" className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <span className="h-3 w-3 animate-pulse rounded-full bg-emerald-600" />
            {t.reading}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button type="button" className={primary} disabled={busy || picked.length === 0} onClick={() => void read()}>
            {busy ? strings.loading : t.read}
          </button>
          <Link href="/dashboard/menu" className="text-sm underline">
            {strings.menu.options.back}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-28">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.reviewTitle}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.reviewHint}</p>
      </div>

      {warnings.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          <h2 className="mb-1 font-semibold">{t.warnings}</h2>
          <ul className="list-disc pl-5">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {cats.map((c) => {
        const allOn = c.rows.every((r) => r.on);
        return (
          <section key={c.key} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="mb-3 flex items-center gap-3">
              <input
                type="checkbox"
                aria-label={c.name}
                checked={allOn}
                onChange={(e) => setCats((all) => all && all.map((x) => (x.key === c.key ? { ...x, rows: x.rows.map((r) => ({ ...r, on: e.target.checked })) } : x)))}
                className="h-6 w-6 shrink-0 accent-emerald-600"
              />
              <input
                aria-label={t.categoryName}
                value={c.name}
                maxLength={80}
                onChange={(e) => setCats((all) => all && all.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))}
                className={`${field} w-full min-w-0 text-lg font-semibold`}
              />
            </div>
            <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
              {c.rows.map((r) => (
                <li key={r.key} className={`flex gap-3 py-3 ${r.on ? "" : "opacity-50"}`}>
                  <input
                    type="checkbox"
                    aria-label={r.name}
                    checked={r.on}
                    onChange={(e) => setRow(c.key, r.key, { on: e.target.checked })}
                    className="mt-3 h-6 w-6 shrink-0 accent-emerald-600"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex gap-2">
                      <input
                        aria-label={t.dishName}
                        value={r.name}
                        maxLength={120}
                        onChange={(e) => setRow(c.key, r.key, { name: e.target.value })}
                        className={`${field} min-w-0 flex-1`}
                      />
                      <input
                        aria-label={t.price}
                        inputMode="decimal"
                        placeholder={t.needsPrice}
                        value={r.price}
                        onChange={(e) => setRow(c.key, r.key, { price: e.target.value })}
                        className={`${field} w-28 shrink-0 text-right ${badPrice(r) ? "border-red-500 dark:border-red-500" : ""}`}
                      />
                    </div>
                    <input
                      aria-label={t.description}
                      placeholder={t.description}
                      value={r.description}
                      maxLength={300}
                      onChange={(e) => setRow(c.key, r.key, { description: e.target.value })}
                      className="h-10 w-full rounded-lg border border-transparent bg-transparent px-3 text-sm text-zinc-600 outline-none hover:border-zinc-300 focus:border-emerald-600 dark:text-zinc-400 dark:hover:border-zinc-700"
                    />
                    {badPrice(r) && (
                      <p className="px-1 text-xs text-red-700 dark:text-red-400">{t.rowNeedsPrice}</p>
                    )}
                    {(r.dup || r.note) && (
                      <p className="px-1 text-xs text-amber-800 dark:text-amber-300">
                        {r.dup ? t.onMenu : ""}
                        {r.dup && r.note ? " · " : ""}
                        {r.note ? `Printed: "${r.note}"` : ""}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 p-3 text-sm text-red-900">
          {error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 p-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <button
            type="button"
            className={secondary}
            disabled={saving}
            onClick={() => {
              setCats(null);
              setWarnings([]);
            }}
          >
            {t.again}
          </button>
          <div className="flex items-center gap-3">
            {blocked && <span className="max-w-48 text-right text-xs text-red-700 sm:max-w-none sm:text-sm dark:text-red-400">{t.fixPrices}</span>}
            <button type="button" className={primary} disabled={saving || blocked || chosen.length === 0} onClick={() => void save()}>
              {saving ? t.adding : t.addN(chosen.length)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
