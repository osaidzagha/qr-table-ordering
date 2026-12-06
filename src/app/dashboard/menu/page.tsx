import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { MenuEditor, type Cat, type Dish } from "./editor";

export const metadata: Metadata = { title: "Menu" };

export default function MenuPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <Suspense fallback={<Loading />}>
        <Editor />
      </Suspense>
    </main>
  );
}

async function Editor() {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();

  const [cats, items, links, groups, tables] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, is_active")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("items")
      .select("id, name, description, base_price, image_url, is_available, category_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    supabase.from("item_option_groups").select("item_id, group_id").eq("restaurant_id", restaurantId),
    supabase
      .from("option_groups")
      .select("id, name")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("name"),
    supabase
      .from("tables")
      .select("token")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .eq("is_active", true)
      .limit(1),
  ]);

  const groupIdsByItem = new Map<string, string[]>();
  (links.data ?? []).forEach((l) => groupIdsByItem.set(l.item_id, [...(groupIdsByItem.get(l.item_id) ?? []), l.group_id]));

  const initialCategories: Cat[] = (cats.data ?? []).map((c) => ({ id: c.id, name: c.name, active: c.is_active }));
  const initialItems: Dish[] = (items.data ?? []).map((i) => ({
    id: i.id,
    name: i.name,
    description: i.description ?? "",
    price: Number(i.base_price),
    imageUrl: i.image_url,
    available: i.is_available,
    categoryId: i.category_id,
    groupIds: groupIdsByItem.get(i.id) ?? [],
  }));
  const token = tables.data?.[0]?.token;

  return (
    <MenuEditor
      initialCategories={initialCategories}
      initialItems={initialItems}
      groups={groups.data ?? []}
      previewUrl={token ? `/r/${session.restaurant!.slug}/${token}` : null}
    />
  );
}
