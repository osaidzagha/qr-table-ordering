"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { brandOf, makeTheme, type Theme } from "@/lib/branding";

export type OrderStatusData = {
  number: number;
  status: "awaiting_payment" | "new" | "preparing" | "ready" | "served" | "cancelled";
  table: string;
  total: string;
  payFirst: boolean;
  lines: { name: string; qty: number; options: string; note: string }[];
  orderMoreUrl: string;
  reviewUrl: string | null;
  restaurantName: string;
  logoUrl: string | null;
  theme: Theme;
} | null;

// Public: access requires order id + secret.
export async function getOrderStatus(id: string, secret: string): Promise<OrderStatusData> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f]{64}$/.test(secret)) return null;
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("order_number, status, total, secret, restaurant_id, table_id")
    .eq("id", id)
    .maybeSingle();
  if (!order || order.secret !== secret) return null;
  const [{ data: table }, { data: restaurant }, { data: lines }] = await Promise.all([
    admin.from("tables").select("label, token").eq("id", order.table_id).maybeSingle(),
    admin.from("restaurants").select("name, slug, pay_first, google_review_url, brand_color, logo_url").eq("id", order.restaurant_id).maybeSingle(),
    admin.from("order_items").select("item_name, quantity, selected_options, note").eq("order_id", id),
  ]);
  return {
    number: order.order_number,
    status: order.status,
    table: table?.label ?? "",
    total: Number(order.total).toFixed(3),
    payFirst: restaurant?.pay_first ?? false,
    lines: (lines ?? []).map((l) => ({
      name: l.item_name,
      qty: l.quantity,
      options: ((l.selected_options ?? []) as { type: string; choice: string }[])
        .map((o) => (o.type === "removals" ? `No ${o.choice}` : o.choice))
        .join(", "),
      note: l.note ?? "",
    })),
    orderMoreUrl: restaurant && table ? `/r/${restaurant.slug}/${table.token}` : "/",
    reviewUrl: restaurant?.google_review_url ?? null,
    restaurantName: restaurant?.name ?? "",
    logoUrl: restaurant?.logo_url ?? null,
    theme: makeTheme(brandOf(restaurant?.brand_color)),
  };
}
