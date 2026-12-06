import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { OrdersBoard } from "./board";
import { SetupChecklist } from "./setup-checklist";
import { BOARD_ORDER_SELECT, BOARD_REQUEST_SELECT, type BoardOrder, type BoardRequest } from "./types";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  const session = await requireSession(["owner", "staff"]);
  const supabase = await createClient();
  const restaurantId = session.restaurant!.id;
  const [orders, requests, restaurant, items, cats] = await Promise.all([
    supabase.from("orders").select(BOARD_ORDER_SELECT).eq("restaurant_id", restaurantId)
      .in("status", ["awaiting_payment", "new", "preparing", "ready"]).order("created_at"),
    supabase.from("table_requests").select(BOARD_REQUEST_SELECT).eq("restaurant_id", restaurantId)
      .eq("status", "open").order("created_at"),
    supabase.from("restaurants").select("ordering_paused, pay_first").eq("id", restaurantId).single(),
    supabase.from("items").select("id, name, is_available, category_id, sort_order").eq("restaurant_id", restaurantId).is("deleted_at", null).order("sort_order"),
    supabase.from("categories").select("id, name, sort_order").eq("restaurant_id", restaurantId).is("deleted_at", null).order("sort_order"),
  ]);
  const catOrder = new Map((cats.data ?? []).map((c, i) => [c.id, i]));
  const catName = new Map((cats.data ?? []).map((c) => [c.id, c.name]));
  const dishes = (items.data ?? [])
    .slice()
    .sort((a, b) => (catOrder.get(a.category_id ?? "") ?? 999) - (catOrder.get(b.category_id ?? "") ?? 999) || a.sort_order - b.sort_order)
    .map((i) => ({ id: i.id, name: i.name, available: i.is_available, category: catName.get(i.category_id ?? "") ?? "Other" }));
  return (
    <>
      {session.role === "owner" && <SetupChecklist restaurantId={restaurantId} slug={session.restaurant!.slug} />}
      <OrdersBoard
        initialOrders={(orders.data ?? []) as unknown as BoardOrder[]}
        initialRequests={(requests.data ?? []) as unknown as BoardRequest[]}
        initialPaused={restaurant.data?.ordering_paused ?? false}
        payFirst={restaurant.data?.pay_first ?? false}
        dishes={dishes}
      />
    </>
  );
}
