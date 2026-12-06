import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { ImportFlow } from "./import-flow";

export default function ImportPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <Suspense fallback={<Loading />}>
        <Flow />
      </Suspense>
    </main>
  );
}

async function Flow() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const [{ data: cats }, { data: items }] = await Promise.all([
    supabase.from("categories").select("id, name").eq("restaurant_id", session.restaurant!.id).is("deleted_at", null),
    supabase.from("items").select("name, category_id").eq("restaurant_id", session.restaurant!.id).is("deleted_at", null),
  ]);
  const nameOf = new Map((cats ?? []).map((c) => [c.id, c.name.trim().toLowerCase()]));
  // "category|dish" keys of what is already on the menu, to flag repeats.
  const existing = (items ?? []).map((i) => `${nameOf.get(i.category_id ?? "") ?? ""}|${i.name.trim().toLowerCase()}`);
  return <ImportFlow existing={existing} />;
}
