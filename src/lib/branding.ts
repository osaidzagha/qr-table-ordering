// Shared by server and client: approved fonts, brand color contrast.

export const FONT_KEYS = ["geist", "inter", "nunito", "playfair"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

export const FONTS: Record<FontKey, { label: string; family: string }> = {
  geist: { label: "Modern", family: "var(--font-geist-sans), system-ui, sans-serif" },
  inter: { label: "Clean", family: "'Inter Variable', system-ui, sans-serif" },
  nunito: { label: "Friendly", family: "'Nunito Variable', system-ui, sans-serif" },
  playfair: { label: "Elegant", family: "'Playfair Display Variable', Georgia, serif" },
};

export const isFontKey = (v: string): v is FontKey => (FONT_KEYS as readonly string[]).includes(v);
export const isHexColor = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const MIN_CONTRAST = 4.5;

/** Text color that reads best on the given background. */
export function onColor(hex: string): "#ffffff" | "#111111" {
  return contrast(hex, "#ffffff") >= contrast(hex, "#111111") ? "#ffffff" : "#111111";
}

/** Darkens a color until text on it meets the minimum contrast. Returns the color unchanged if it already does. */
export function enforceContrast(hex: string): { color: string; adjusted: boolean } {
  const hexLower = hex.toLowerCase();
  const ok = (c: string) => contrast(c, onColor(c)) >= MIN_CONTRAST;
  if (ok(hexLower)) return { color: hexLower, adjusted: false };
  const n = parseInt(hexLower.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  for (let i = 0; i < 40; i++) {
    r = Math.round(r * 0.93);
    g = Math.round(g * 0.93);
    b = Math.round(b * 0.93);
    const c = "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
    if (ok(c)) return { color: c, adjusted: true };
  }
  return { color: "#111827", adjusted: true };
}

/** Platform default: a deep forest green with an elegant serif. */
export const SITE_BRAND = "#1f3d2f";
export const SITE_FONT: FontKey = "playfair";

/**
 * Curated colours a restaurant can pick for its customer menu. All are dark enough
 * for white text and look good on the oat page and in dark mode. A fixed list keeps
 * every menu looking premium: no neon, no clashes.
 */
export const BRAND_PALETTE = [
  { hex: "#1f3d2f", name: "Forest" },
  { hex: "#5a1f2b", name: "Bordeaux" },
  { hex: "#3b2a20", name: "Espresso" },
  { hex: "#1c2a3a", name: "Midnight" },
  { hex: "#24474a", name: "Teal" },
  { hex: "#4a4f2a", name: "Olive" },
  { hex: "#8a3f24", name: "Terracotta" },
  { hex: "#1d1d1b", name: "Black" },
] as const;

export const isPaletteColor = (v: string | null | undefined): v is string =>
  !!v && BRAND_PALETTE.some((c) => c.hex === v.toLowerCase());

/** The restaurant's chosen colour, or the platform default when unset or not in the palette. */
export const brandOf = (v: string | null | undefined) => (isPaletteColor(v) ? v.toLowerCase() : SITE_BRAND);

export type Theme = { brand: string; onBrand: string; fontKey: FontKey };

export function makeTheme(brand: string = SITE_BRAND, fontKey: string = SITE_FONT): Theme {
  const color = isHexColor(brand) ? brand : "#111827";
  return { brand: color, onBrand: onColor(color), fontKey: isFontKey(fontKey) ? fontKey : "inter" };
}

/** Lightens a color until it stands out (3:1) against the dark page background. */
export function darkVariant(hex: string): string {
  const bg = "#0a0a0a";
  if (contrast(hex, bg) >= 3) return hex;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  for (let i = 0; i < 40; i++) {
    r = Math.round(r + (255 - r) * 0.1);
    g = Math.round(g + (255 - g) * 0.1);
    b = Math.round(b + (255 - b) * 0.1);
    const c = "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
    if (contrast(c, bg) >= 3) return c;
  }
  return "#ffffff";
}

/** `fixedLight` is for previews on a forced white background: skips the dark-mode variant. */
export function themeStyle(theme: Theme, fixedLight = false): React.CSSProperties {
  const dark = darkVariant(theme.brand);
  return {
    ["--brand-d" as string]: dark,
    ["--on-brand-d" as string]: onColor(dark),
    ["--brand-l" as string]: theme.brand,
    ["--on-brand-l" as string]: theme.onBrand,
    ...(fixedLight ? { ["--brand" as string]: theme.brand, ["--on-brand" as string]: theme.onBrand } : {}),
  };
}
