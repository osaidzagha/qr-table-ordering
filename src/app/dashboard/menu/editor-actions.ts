"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "menu-images";
const PRICE = /^\d{1,7}(\.\d{1,3})?$/;

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const GENERIC = "Could not save. Check your connection and try again.";

// Server Actions are public endpoints: every one re-checks the role first.
// RLS in the database is the second lock (owners only, own restaurant only).
async function ctx() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

const refresh = () => revalidatePath("/dashboard/menu", "layout");

function cleanPrice(v: string) {
  return v.replace(/\b(JOD|JD)\b/gi, "").replace(/\s/g, "").replace(",", ".");
}

// ---- categories ----

export async function createCategory(name: string): Promise<Result<{ id: string }>> {
  const { restaurantId, supabase } = await ctx();
  name = name.trim();
  if (!name || name.length > 80) return fail("Enter a name up to 80 characters.");
  const { data: last } = await supabase
    .from("categories")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("categories")
    .insert({ restaurant_id: restaurantId, name, sort_order: (last?.sort_order ?? -1) + 1 })
    .select("id")
    .single();
  if (error || !data) return fail(GENERIC);
  refresh();
  return { ok: true, id: data.id };
}

/** Creates several categories in one round trip (the quick start). */
export async function createCategories(names: string[]): Promise<Result<{ created: { id: string; name: string }[] }>> {
  const { restaurantId, supabase } = await ctx();
  const clean = names.map((n) => n.trim()).filter((n) => n && n.length <= 80).slice(0, 20);
  if (clean.length === 0) return fail("Enter a name up to 80 characters.");
  const { data: last } = await supabase
    .from("categories")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const start = (last?.sort_order ?? -1) + 1;
  const { data, error } = await supabase
    .from("categories")
    .insert(clean.map((name, i) => ({ restaurant_id: restaurantId, name, sort_order: start + i })))
    .select("id, name, sort_order");
  if (error || !data) return fail(GENERIC);
  refresh();
  return { ok: true, created: [...data].sort((a, b) => a.sort_order - b.sort_order).map(({ id, name }) => ({ id, name })) };
}

export async function renameCategory(id: string, name: string): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  name = name.trim();
  if (!name || name.length > 80) return fail("Enter a name up to 80 characters.");
  const { error } = await supabase.from("categories").update({ name }).eq("id", id).eq("restaurant_id", restaurantId);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}

/** Writes the whole order at once, so ties and gaps cannot happen. */
export async function reorderCategories(ids: string[]): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  const results = await Promise.all(
    ids.map((id, i) =>
      supabase.from("categories").update({ sort_order: i }).eq("id", id).eq("restaurant_id", restaurantId),
    ),
  );
  if (results.some((r) => r.error)) return fail(GENERIC);
  refresh();
  return { ok: true };
}

/** Soft delete. Dishes in it stay on the menu, uncategorised. */
export async function removeCategory(id: string): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  await supabase.from("items").update({ category_id: null }).eq("category_id", id).eq("restaurant_id", restaurantId);
  const { error } = await supabase
    .from("categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}

// ---- dishes ----

export type ItemInput = { name: string; price: string; description: string };

function checkItem(i: ItemInput): { error: string } | { name: string; price: string; description: string } {
  const name = i.name.trim();
  const description = i.description.trim();
  const price = cleanPrice(i.price);
  if (!name || name.length > 120) return { error: "Enter a dish name up to 120 characters." };
  if (!PRICE.test(price)) return { error: "Enter a price like 9.5 or 9.500." };
  if (description.length > 1000) return { error: "The description is too long." };
  return { name, price, description };
}

export async function createItem(categoryId: string | null, input: ItemInput): Promise<Result<{ id: string; price: number }>> {
  const { restaurantId, supabase } = await ctx();
  const v = checkItem(input);
  if ("error" in v) return fail(v.error);
  const { data: last } = await supabase
    .from("items")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("items")
    .insert({
      restaurant_id: restaurantId,
      category_id: categoryId,
      name: v.name,
      description: v.description || null,
      base_price: v.price,
      sort_order: (last?.sort_order ?? -1) + 1,
    })
    .select("id")
    .single();
  if (error || !data) return fail(GENERIC);
  refresh();
  return { ok: true, id: data.id, price: Number(v.price) };
}

export async function updateItem(
  id: string,
  input: ItemInput & { categoryId: string | null; groupIds: string[] },
): Promise<Result<{ price: number }>> {
  const { restaurantId, supabase } = await ctx();
  const v = checkItem(input);
  if ("error" in v) return fail(v.error);
  const { error } = await supabase
    .from("items")
    .update({
      name: v.name,
      description: v.description || null,
      base_price: v.price,
      category_id: input.categoryId,
    })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null);
  if (error) return fail(GENERIC);

  // Option groups: composite FKs reject groups from other restaurants.
  const groupIds = [...new Set(input.groupIds)];
  await supabase.from("item_option_groups").delete().eq("item_id", id).eq("restaurant_id", restaurantId);
  if (groupIds.length) {
    const { error: linkErr } = await supabase.from("item_option_groups").insert(
      groupIds.map((group_id, sort_order) => ({ item_id: id, group_id, restaurant_id: restaurantId, sort_order })),
    );
    if (linkErr) return fail(GENERIC);
  }
  refresh();
  return { ok: true, price: Number(v.price) };
}

export async function setItemAvailability(id: string, available: boolean): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  const { error } = await supabase
    .from("items")
    .update({ is_available: available })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}

export async function reorderItems(ids: string[]): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  // Items share one global sort_order; rewrite only these ids, keeping their relative slots.
  const { data: rows } = await supabase
    .from("items")
    .select("id, sort_order")
    .eq("restaurant_id", restaurantId)
    .in("id", ids);
  const slots = (rows ?? []).map((r) => r.sort_order).sort((a, b) => a - b);
  if (slots.length !== ids.length) return fail(GENERIC);
  const results = await Promise.all(
    ids.map((id, i) =>
      supabase.from("items").update({ sort_order: slots[i] }).eq("id", id).eq("restaurant_id", restaurantId),
    ),
  );
  if (results.some((r) => r.error)) return fail(GENERIC);
  refresh();
  return { ok: true };
}

/** Soft delete: order history keeps referencing the row. */
export async function removeItem(id: string): Promise<Result> {
  const { restaurantId, supabase } = await ctx();
  const { error } = await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) return fail(GENERIC);
  refresh();
  return { ok: true };
}

function pathFromUrl(url: string | null | undefined, restaurantId: string) {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  const path = url.slice(i + marker.length);
  return path.startsWith(`${restaurantId}/`) ? path : null;
}

/** Photo: validated here again (never trust the client-side resize). Pass no file to remove. */
export async function setItemPhoto(formData: FormData): Promise<Result<{ url: string | null }>> {
  const { restaurantId, supabase } = await ctx();
  const id = String(formData.get("id") ?? "");
  const photo = formData.get("photo");
  const { data: existing } = await supabase
    .from("items")
    .select("image_url")
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!existing) return fail("That dish no longer exists. Refresh the page.");

  const admin = createAdminClient();
  let url: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) return fail("Use a JPG, PNG or WebP photo.");
    if (photo.size > 2 * 1024 * 1024) return fail("That photo is too large. Use one under 2 MB.");
    const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
    const path = `${restaurantId}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage
      .from(BUCKET)
      .upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
    if (upErr) return fail("The photo could not be uploaded. Try again.");
    url = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }
  const { error } = await supabase
    .from("items")
    .update({ image_url: url })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) return fail(GENERIC);

  const old = pathFromUrl(existing.image_url, restaurantId);
  if (old) await admin.storage.from(BUCKET).remove([old]);
  refresh();
  return { ok: true, url };
}
