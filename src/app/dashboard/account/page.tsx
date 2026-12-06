import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ConfirmButton } from "@/components/confirm-button";
import { Loading } from "@/components/loading";
import { PasswordForm } from "./password-form";
import { StaffForm } from "./staff-form";
import { removeStaff } from "./staff-actions";

export const metadata: Metadata = { title: "Account" };

const card = "flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-6">
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const session = await requireSession(["owner", "staff"]);
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {session.name} · {user?.email}
        </p>
      </div>
      {session.role === "owner" && <Staff restaurantId={session.restaurant!.id} />}
      <section className={card}>
        <h2 className="text-lg font-semibold">Change your password</h2>
        <PasswordForm />
      </section>
    </>
  );
}

async function Staff({ restaurantId }: { restaurantId: string }) {
  const admin = createAdminClient();
  const { data: staff } = await admin.from("profiles").select("id, name").eq("restaurant_id", restaurantId).eq("role", "staff").order("created_at");
  const emails = new Map<string, string>();
  await Promise.all(
    (staff ?? []).map(async (s) => {
      const { data } = await admin.auth.admin.getUserById(s.id);
      if (data.user?.email) emails.set(s.id, data.user.email);
    }),
  );
  return (
    <section className={card}>
      <div>
        <h2 className="text-lg font-semibold">Staff logins</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Use a staff login on the restaurant tablet. Staff only see the Orders board, never your menu, prices or settings.
        </p>
      </div>
      {staff && staff.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {staff.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <div className="truncate font-medium">{s.name}</div>
                <div className="truncate text-sm text-zinc-500">{emails.get(s.id)}</div>
              </div>
              <form action={removeStaff}>
                <input type="hidden" name="id" value={s.id} />
                <ConfirmButton message={`Remove the login for ${s.name}? They will be signed out.`} className="rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950">
                  Remove
                </ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <StaffForm />
    </section>
  );
}
