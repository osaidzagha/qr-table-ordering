import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { OrdersBoard } from "./board";
import { SetupChecklist } from "./setup-checklist";
import { BOARD_ORDER_SELECT, BOARD_REQUEST_SELECT, type BoardOrder, type BoardRequest } from "./types";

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
  const [orders, requests, restaurant] = await Promise.all([
    supabase.from("orders").select(BOARD_ORDER_SELECT).eq("restaurant_id", restaurantId)
      .in("status", ["awaiting_payment", "new", "preparing", "ready"]).order("created_at"),
    supabase.from("table_requests").select(BOARD_REQUEST_SELECT).eq("restaurant_id", restaurantId)
      .eq("status", "open").order("created_at"),
    supabase.from("restaurants").select("ordering_paused, pay_first").eq("id", restaurantId).single(),
  ]);
  return (
    <>
      {session.role === "owner" && <SetupChecklist restaurantId={restaurantId} slug={session.restaurant!.slug} />}
      <OrdersBoard
        initialOrders={(orders.data ?? []) as unknown as BoardOrder[]}
        initialRequests={(requests.data ?? []) as unknown as BoardRequest[]}
        initialPaused={restaurant.data?.ordering_paused ?? false}
        payFirst={restaurant.data?.pay_first ?? false}
      />
    </>
  );
}
