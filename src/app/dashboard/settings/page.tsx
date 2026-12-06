import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { SettingsForm } from "./settings-form";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Your logo, how customers pay, your Google reviews and your business day.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const { data } = await supabase.from("restaurants").select("logo_url, pay_first, google_review_url, day_start_hour").eq("id", session.restaurant!.id).single();
  return <SettingsForm logoUrl={data!.logo_url} payFirst={data!.pay_first} reviewUrl={data!.google_review_url ?? ""} dayStartHour={data!.day_start_hour} />;
}
