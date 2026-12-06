import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { SettingsForm } from "./settings-form";
import { brandOf } from "@/lib/branding";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">How your menu looks, how guests pay, and your Google reviews.</p>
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
  const { data } = await supabase.from("restaurants").select("name, logo_url, cover_url, brand_color, pay_first, google_review_url, day_start_hour").eq("id", session.restaurant!.id).single();
  return <SettingsForm name={data!.name} coverUrl={data!.cover_url} brandColor={brandOf(data!.brand_color)} logoUrl={data!.logo_url} payFirst={data!.pay_first} reviewUrl={data!.google_review_url ?? ""} dayStartHour={data!.day_start_hour} />;
}
