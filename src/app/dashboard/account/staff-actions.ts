"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type StaffState = { error?: string; success?: string } | undefined;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Owner creates a login for the restaurant tablet or a staff member. Staff only see the Orders board. */
export async function createStaff(_prev: StaffState, formData: FormData): Promise<StaffState> {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!name) return { error: "Enter a name, for example Kitchen tablet." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email." };
  if (password.length < 10) return { error: "The password must be at least 10 characters." };

  const admin = createAdminClient();
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .eq("role", "staff");
  if ((count ?? 0) >= 10) return { error: "You can have up to 10 staff logins." };

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !created.user) {
    return { error: error?.message?.toLowerCase().includes("already") ? "An account with that email already exists." : "Could not create the login. Try again." };
  }
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: created.user.id, restaurant_id: restaurantId, role: "staff", name });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "Could not create the login. Try again." };
  }
  revalidatePath("/dashboard/account");
  return { success: `Created. Staff sign in with ${email} and the password you chose.` };
}

export async function removeStaff(formData: FormData): Promise<void> {
  const session = await requireSession(["owner"]);
  const id = String(formData.get("id") ?? "");
  const admin = createAdminClient();
  const { data: staff } = await admin
    .from("profiles")
    .select("id")
    .eq("id", id)
    .eq("role", "staff")
    .eq("restaurant_id", session.restaurant!.id)
    .maybeSingle();
  if (!staff) return;
  await admin.auth.admin.deleteUser(id);
  revalidatePath("/dashboard/account");
}
