import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFils } from "./format";
import { brandOf, makeTheme, type Theme } from "@/lib/branding";

export type MenuChoice = { id: string; name: string; delta: number; available: boolean };
export type MenuGroup = {
  id: string;
  name: string;
  type: "choose" | "extras" | "removals";
  required: boolean;
  min: number;
  max: number;
  choices: MenuChoice[];
};
export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price: number; // fils
  imageUrl: string | null;
  orderable: boolean;
  categoryId: string | null;
  groups: MenuGroup[];
};
export type MenuData = { categories: { id: string; name: string }[]; items: MenuItem[] };

export type CustomerContext =
  | { state: "invalid" }
  | { state: "unavailable" }
  | {
      state: "ok";
      restaurant: { id: string; name: string; logoUrl: string | null; coverUrl: string | null; paused: boolean; offline: boolean; payFirst: boolean };
      theme: Theme;
      table: { id: string; label: string };
    };

/** Tablet is considered gone after this long without a heartbeat (it sends one every 30 s). */
const BOARD_STALE_MS = 150_000;

/** Resolves slug + table token. Both must match the same restaurant. */
export async function getCustomerContext(slug: string, token: string): Promise<CustomerContext> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) return { state: "invalid" };
  const admin = createAdminClient();
  // One round trip: the table, joined to its restaurant by slug.
  const { data: row } = await admin
    .from("tables")
    .select(
      "id, label, is_active, restaurants!inner(id, name, logo_url, cover_url, brand_color, is_active, ordering_paused, pay_first, board_seen_at, watch_board)",
    )
    .eq("token", token)
    .eq("restaurants.slug", slug)
    .is("deleted_at", null)
    .maybeSingle();
  if (!row) return { state: "invalid" };
  const restaurant = Array.isArray(row.restaurants) ? row.restaurants[0] : row.restaurants;
  if (!restaurant) return { state: "invalid" };
  const table = row;
  if (!restaurant.is_active || !table.is_active) return { state: "unavailable" };
  // No tablet has been open lately: nobody would see an order, so do not take one.
  const seen = restaurant.board_seen_at ? new Date(restaurant.board_seen_at).getTime() : 0;
  const offline = restaurant.watch_board && Date.now() - seen > BOARD_STALE_MS;
  return {
    state: "ok",
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      logoUrl: restaurant.logo_url,
      coverUrl: restaurant.cover_url,
      paused: restaurant.ordering_paused || offline,
      offline,
      payFirst: restaurant.pay_first,
    },
    theme: makeTheme(brandOf(restaurant.brand_color)),
    table: { id: table.id, label: table.label },
  };
}

export async function getMenu(restaurantId: string): Promise<MenuData> {
  const admin = createAdminClient();
  const [cats, items, links, groups, choices] = await Promise.all([
    admin
      .from("categories")
      .select("id, name")
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    admin
      .from("items")
      .select("id, name, description, base_price, image_url, is_available, category_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    admin.from("item_option_groups").select("item_id, group_id, sort_order").eq("restaurant_id", restaurantId),
    admin
      .from("option_groups")
      .select("id, name, type, required, min_select, max_select")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null),
    admin
      .from("option_choices")
      .select("id, group_id, name, price_delta, is_available")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
  ]);

  const categories = cats.data ?? [];
  const visibleCats = new Set(categories.map((c) => c.id));

  const choicesByGroup = new Map<string, MenuChoice[]>();
  (choices.data ?? []).forEach((c) => {
    const list = choicesByGroup.get(c.group_id) ?? [];
    list.push({ id: c.id, name: c.name, delta: toFils(c.price_delta), available: c.is_available });
    choicesByGroup.set(c.group_id, list);
  });
  const groupById = new Map<string, MenuGroup>();
  (groups.data ?? []).forEach((g) =>
    groupById.set(g.id, {
      id: g.id,
      name: g.name,
      type: g.type as MenuGroup["type"],
      required: g.required,
      min: g.min_select,
      max: g.max_select,
      choices: choicesByGroup.get(g.id) ?? [],
    }),
  );

  const linksByItem = new Map<string, { group_id: string; sort_order: number }[]>();
  (links.data ?? []).forEach((l) => {
    const list = linksByItem.get(l.item_id) ?? [];
    list.push(l);
    linksByItem.set(l.item_id, list);
  });

  const menuItems: MenuItem[] = [];
  for (const i of items.data ?? []) {
    // Items in a hidden category are hidden too.
    if (i.category_id && !visibleCats.has(i.category_id)) continue;
    const itemGroups = (linksByItem.get(i.id) ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((l) => groupById.get(l.group_id))
      .filter((g): g is MenuGroup => !!g);
    const groupsOk = itemGroups.every(
      (g) => !g.required || g.choices.filter((c) => c.available).length >= g.min,
    );
    menuItems.push({
      id: i.id,
      name: i.name,
      description: i.description,
      price: toFils(i.base_price),
      imageUrl: i.image_url,
      orderable: i.is_available && groupsOk,
      categoryId: i.category_id,
      groups: itemGroups,
    });
  }
  return { categories, items: menuItems };
}
