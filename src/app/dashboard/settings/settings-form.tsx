"use client";

import { useActionState, useState, type ReactNode } from "react";
import { saveSettings, type SettingsState } from "./actions";
import { compressImage } from "@/lib/image";
import { BRAND_PALETTE, onColor } from "@/lib/branding";
import { Camera, Check } from "@/components/icons";

const MODES = [
  { value: false, title: "Pay after eating", body: "Orders go straight to the kitchen. Guests pay at the end." },
  { value: true, title: "Pay at the counter first", body: "Orders wait until staff tap Paid. Unpaid orders cancel after 15 minutes. Best for cafes." },
] as const;

const card = "flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
const field = "h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-950";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={card}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Swaps the chosen file for a smaller WebP before the form sends it. */
async function shrinkInto(input: HTMLInputElement, maxSide: number): Promise<string | null> {
  const file = input.files?.[0];
  if (!file) return null;
  try {
    const small = await compressImage(file, maxSide);
    const dt = new DataTransfer();
    dt.items.add(small);
    input.files = dt.files;
    return URL.createObjectURL(small);
  } catch {
    return URL.createObjectURL(file);
  }
}

export function SettingsForm({
  name,
  logoUrl,
  coverUrl,
  brandColor,
  payFirst,
  reviewUrl,
  dayStartHour,
}: {
  name: string;
  logoUrl: string | null;
  coverUrl: string | null;
  brandColor: string;
  payFirst: boolean;
  reviewUrl: string;
  dayStartHour: number;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, undefined);
  const [logo, setLogo] = useState<string | null>(logoUrl);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [cover, setCover] = useState<string | null>(coverUrl);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [brand, setBrand] = useState(brandColor);
  const [mode, setMode] = useState(payFirst);
  const on = onColor(brand);

  return (
    <form action={action} className="flex flex-col gap-5 pb-24">
      <Section title="How your menu looks" hint="Guests see this when they scan the QR code. The preview updates as you choose.">
        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          {/* Live preview of the top of the guest menu */}
          <div className="overflow-hidden rounded-3xl bg-[var(--background)] shadow-md ring-1 ring-zinc-200 dark:ring-zinc-800">
            <div className="relative h-36 overflow-hidden" style={cover ? undefined : { background: brand, color: on }}>
              {cover && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
                </>
              )}
              <span className="absolute top-3 right-3 rounded-full bg-white/15 px-2 py-0.5 text-[10px] text-white ring-1 ring-white/25">Table 1</span>
              <div className={`absolute inset-x-0 bottom-0 flex items-end gap-2.5 p-3 ${cover ? "text-white" : ""}`}>
                {logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="h-10 w-10 rounded-full bg-white object-cover ring-2 ring-white/90" />
                )}
                <span className="font-display text-xl leading-tight font-semibold">{name}</span>
              </div>
            </div>
            {!cover && <div className="h-[3px] bg-[var(--gold)] opacity-80" />}
            <div className="flex flex-col gap-2 p-3">
              <div className="flex gap-1.5">
                <span className="rounded-full px-2.5 py-1 text-[10px] font-medium" style={{ background: brand, color: on }}>Starters</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">Mains</span>
              </div>
              <div className="font-display text-sm font-semibold">Burrata &amp; tomato</div>
              <div className="h-2 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="mt-1 flex h-8 items-center justify-between rounded-full px-3 text-[10px] font-medium" style={{ background: brand, color: on }}>
                <span>View order</span>
                <span>9.50</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Colour</legend>
              <input type="hidden" name="brand_color" value={brand} />
              <div className="flex flex-wrap gap-3">
                {BRAND_PALETTE.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setBrand(c.hex)}
                    aria-pressed={brand === c.hex}
                    aria-label={c.name}
                    title={c.name}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-white ring-offset-2 ring-offset-white transition-transform dark:ring-offset-zinc-900 ${
                      brand === c.hex ? "scale-110 ring-2 ring-zinc-900 dark:ring-zinc-100" : "hover:scale-105"
                    }`}
                    style={{ background: c.hex }}
                  >
                    {brand === c.hex && <Check className="h-5 w-5" />}
                  </button>
                ))}
              </div>
              <span className="text-sm text-zinc-500">{BRAND_PALETTE.find((c) => c.hex === brand)?.name}</span>
            </fieldset>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Cover photo</span>
              <span className="text-sm text-zinc-500">A wide photo of your dining room or a signature dish. Optional, but it makes the menu feel like yours.</span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">
                  <Camera className="h-4 w-4" />
                  {cover ? "Change photo" : "Upload photo"}
                  <input
                    name="cover"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={async (e) => {
                      const url = await shrinkInto(e.target, 1800);
                      if (url) {
                        setCover(url);
                        setCoverRemoved(false);
                      }
                    }}
                  />
                </label>
                {cover && !coverRemoved && (
                  <button type="button" className="text-sm text-zinc-600 underline dark:text-zinc-400" onClick={() => { setCover(null); setCoverRemoved(true); }}>
                    Remove
                  </button>
                )}
                {coverRemoved && <input type="hidden" name="remove_cover" value="on" />}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Logo</span>
              <span className="text-sm text-zinc-500">Shown on your menu and printed on your QR cards. A square image works best.</span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">
                  <Camera className="h-4 w-4" />
                  {logo ? "Change logo" : "Upload logo"}
                  <input
                    name="logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={async (e) => {
                      const url = await shrinkInto(e.target, 600);
                      if (url) {
                        setLogo(url);
                        setLogoRemoved(false);
                      }
                    }}
                  />
                </label>
                {logo && !logoRemoved && (
                  <button type="button" className="text-sm text-zinc-600 underline dark:text-zinc-400" onClick={() => { setLogo(null); setLogoRemoved(true); }}>
                    Remove
                  </button>
                )}
                {logoRemoved && <input type="hidden" name="remove_logo" value="on" />}
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section title="How do guests pay?">
        <input type="hidden" name="pay_first" value={String(mode)} />
        <div className="grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => (
            <button
              key={String(m.value)}
              type="button"
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
              className={`flex gap-3 rounded-2xl border p-4 text-left transition-colors ${
                mode === m.value
                  ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700 dark:border-emerald-500 dark:bg-emerald-950 dark:ring-emerald-500"
                  : "border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
              }`}
            >
              <span
                aria-hidden
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                  mode === m.value ? "border-emerald-700 dark:border-emerald-400" : "border-zinc-300 dark:border-zinc-600"
                }`}
              >
                {mode === m.value && <span className="h-2.5 w-2.5 rounded-full bg-emerald-700 dark:bg-emerald-400" />}
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-semibold">{m.title}</span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">{m.body}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Google reviews" hint="After their food is served, guests see a button to rate you on Google. Leave empty to hide it.">
        <input name="google_review_url" type="text" inputMode="url" defaultValue={reviewUrl} placeholder="https://g.page/r/..." maxLength={500} className={field} />
        <p className="text-sm text-zinc-500">In Google Business Profile, open Get more reviews and copy the link.</p>
      </Section>

      <Section title="Business day" hint="History groups orders by day starting at this time. Open past midnight? Pick a time after you close.">
        <select name="day_start_hour" defaultValue={dayStartHour} className={`${field} max-w-xs`}>
          {Array.from({ length: 12 }, (_, h) => (
            <option key={h} value={h}>
              {h === 0 ? "Midnight" : `${h}:00 am`}
            </option>
          ))}
        </select>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-3xl items-center justify-end gap-4">
          {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
          {state?.saved && !pending && (
            <p role="status" className="flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" /> Saved
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="h-12 rounded-full bg-emerald-700 px-8 font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </div>
    </form>
  );
}
