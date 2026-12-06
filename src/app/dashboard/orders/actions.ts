"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const STATUSES = ["awaiting_payment", "new", "preparing", "ready", "served", "cancelled"] as const;
type Status = (typeof STATUSES)[number];

async function context() {
  const session = await requireSession(["owner", "staff"]);
  if (!session.restaurant) throw new Error("User without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

/** Compare-and-set: only changes the order if it is still in the status the staff member saw. */
export async function setOrderStatus(id: string, expected: Status, next: Status): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  if (typeof id !== "string" || !STATUSES.includes(expected) || !STATUSES.includes(next) || expected === next) {
    return false;
  }
  if (next === "cancelled" && expected === "served") return false;
  const { data, error } = await supabase
    .from("orders")
    .update({ status: next })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .eq("status", expected)
    .select("id");
  return !error && !!data?.length;
}

export async function resolveRequest(id: string): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  if (typeof id !== "string") return false;
  const { data, error } = await supabase
    .from("table_requests")
    .update({ status: "done" })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .eq("status", "open")
    .select("id");
  return !error && !!data?.length;
}

export async function setOrderingPaused(paused: boolean): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  const { error } = await supabase.from("restaurants").update({ ordering_paused: !!paused }).eq("id", restaurantId);
  if (error) return false;
  revalidatePath("/dashboard/orders");
  return true;
}

/** Called by the open board every 30 s so customers are only offered ordering while someone can see orders. */
export async function boardHeartbeat(): Promise<void> {
  const session = await requireSession(["owner", "staff"]);
  if (!session.restaurant) return;
  await createAdminClient()
    .from("restaurants")
    .update({ board_seen_at: new Date().toISOString() })
    .eq("id", session.restaurant.id);
}

/** Staff and owners mark a dish sold out (or back) from the board. RLS and a trigger limit staff to this one column. */
export async function setItemAvailable(id: string, available: boolean): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  if (typeof id !== "string") return false;
  const { data, error } = await supabase
    .from("items")
    .update({ is_available: !!available })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("id");
  return !error && !!data?.length;
}
