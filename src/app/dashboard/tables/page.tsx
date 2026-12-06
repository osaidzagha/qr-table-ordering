import type { Metadata } from "next";
import { brandOf } from "@/lib/branding";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { AddTablesForm } from "./add-form";
import { TableList } from "./table-list";

export const metadata: Metadata = { title: "Tables" };

const t = strings.tables;

export default function TablesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      </div>
      <AddTablesForm />
      <Suspense fallback={<Loading />}>
        <Tables />
      </Suspense>
    </main>
  );
}

async function Tables() {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();
  const [{ data: tables }, { data: restaurant }] = await Promise.all([
    supabase
      .from("tables")
      .select("id, label, token, is_active")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null),
    supabase.from("restaurants").select("name, slug, logo_url, brand_color").eq("id", restaurantId).single(),
  ]);
  const sorted = (tables ?? []).sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" }),
  );
  return (
    <TableList
      tables={sorted}
      branding={{
        slug: restaurant!.slug,
        name: restaurant!.name,
        logoUrl: restaurant!.logo_url,
        brandColor: brandOf(restaurant!.brand_color),
      }}
    />
  );
}
