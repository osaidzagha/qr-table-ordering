"use client";

import { useActionState, useEffect, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { downloadPdf, type CardInput } from "@/lib/qr-card";
import { strings } from "@/lib/strings";
import { deleteTable, regenerateToken, renameTable, type TableFormState } from "./actions";

const t = strings.tables;
const smallButton = "min-h-10 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm disabled:opacity-40 dark:border-zinc-700";
const bigButton = "h-11 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700";

/** Small live preview of the table's QR code. */
function QrThumb({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    import("qrcode").then((q) =>
      q.toDataURL(url, { margin: 1, width: 160, errorCorrectionLevel: "Q" }).then((d) => alive && setSrc(d)),
    );
    return () => {
      alive = false;
    };
  }, [url]);
  return (
    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full" /> : null}
    </div>
  );
}

export type TableRowData = { id: string; label: string; token: string; is_active: boolean };
export type Branding = { slug: string; name: string; logoUrl: string | null; brandColor: string };

function RenameForm({ table }: { table: TableRowData }) {
  const [state, action, pending] = useActionState<TableFormState, FormData>(renameTable, undefined);
  const [value, setValue] = useState(table.label);
  const dirty = value.trim() !== table.label && value.trim() !== "";
  return (
    <form action={action} className="flex min-w-0 flex-col gap-1">
      <input type="hidden" name="id" value={table.id} />
      <span className="text-xs text-zinc-500">{t.label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <input
          name="label"
          required
          maxLength={20}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={t.label}
          className="h-10 w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 -ml-2 text-xl font-semibold outline-none hover:border-zinc-300 focus:border-emerald-600 dark:hover:border-zinc-700 dark:focus:border-emerald-500"
        />
        {dirty && (
          <button type="submit" disabled={pending} className="h-10 shrink-0 rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white dark:bg-emerald-500 dark:text-emerald-950">
            {t.save}
          </button>
        )}
      </div>
      {state?.error && <span role="alert" className="text-sm text-red-600">{state.error}</span>}
    </form>
  );
}

export function TableList({ tables, branding }: { tables: TableRowData[]; branding: Branding }) {
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The address customers will scan depends on where the owner opens this page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(window.location.origin);
  }, []);

  const card = (table: TableRowData): CardInput => ({
    restaurantName: branding.name,
    logoUrl: branding.logoUrl,
    brandColor: branding.brandColor,
    label: table.label,
    url: `${origin}/r/${branding.slug}/${table.token}`,
  });

  const isLocal = origin !== "" && /localhost|127\.0\.0\.1|\[::1\]/.test(origin);

  return (
    <div className="flex flex-col gap-4">
      {isLocal && (
        <p role="alert" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">{t.localWarning}</p>
      )}
      {tables.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t.countLabel(tables.length)}</h2>
          <button
            type="button"
            disabled={busy || !origin}
            className="h-11 rounded-full bg-emerald-700 px-5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
            onClick={async () => {
              setBusy(true);
              try {
                await downloadPdf(tables.filter((x) => x.is_active).map(card), `${branding.slug}-qr-cards.pdf`);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? t.preparing : t.downloadAll}
          </button>
        </div>
      )}
      {tables.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {t.empty}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => (
            <li
              key={table.id}
              className={`flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 `}
            >
              <div className="flex items-center gap-4">
                <QrThumb url={origin ? `${origin}/r/${branding.slug}/${table.token}` : ""} />
                <div className="min-w-0 flex-1">
                  <RenameForm table={table} />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className={`${bigButton} flex-1`}
                  disabled={!origin}
                  onClick={() => void downloadPdf([card(table)], `table-${table.label}.pdf`)}
                >
                  {t.download}
                </button>
              </div>
              <details className="group">
                <summary className="cursor-pointer list-none text-sm text-zinc-600 select-none dark:text-zinc-400">
                  <span className="underline-offset-2 hover:underline">{t.more}</span>
                </summary>
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={regenerateToken}>
                    <input type="hidden" name="id" value={table.id} />
                    <ConfirmButton message={t.confirmRegenerate(table.label)} className={smallButton}>{t.regenerate}</ConfirmButton>
                  </form>
                  <form action={deleteTable}>
                    <input type="hidden" name="id" value={table.id} />
                    <ConfirmButton message={t.confirmDelete(table.label)} className={`${smallButton} text-red-700 dark:text-red-400`}>{t.delete}</ConfirmButton>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
