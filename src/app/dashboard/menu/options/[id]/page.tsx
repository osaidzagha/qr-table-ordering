import { ChevronDown, ChevronUp } from "@/components/icons";
import { formatAmount } from "@/lib/customer/format";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { GroupForm } from "../group-form";
import { AddChoiceForm } from "../add-choice-form";
import { saveChoice, setChoiceAvailable, moveChoice, deleteChoice } from "../actions";

const t = strings.menu.options;
const smallButton =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700";
const input =
  "h-10 min-w-0 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export default function EditGroupPage({ params }: PageProps<"/dashboard/menu/options/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 p-4 py-6">
      <Suspense fallback={<Loading />}>
        <Editor params={params} />
      </Suspense>
    </main>
  );
}

async function Editor({ params }: { params: PageProps<"/dashboard/menu/options/[id]">["params"] }) {
  const { id } = await params;
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const [{ data: group }, { data: choices }] = await Promise.all([
    supabase
      .from("option_groups")
      .select("id, name, type, required, min_select, max_select")
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("option_choices")
      .select("id, name, price_delta, is_available")
      .eq("group_id", id)
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
  ]);
  if (!group) notFound();
  const free = group.type === "removals";

  return (
    <>
      <section className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">{t.editTitle}</h1>
        <GroupForm group={group as React.ComponentProps<typeof GroupForm>["group"]} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t.choices}</h2>
        {!choices?.length ? (
          <p className="text-zinc-600 dark:text-zinc-400">{t.noChoices}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {choices.map((c, index) => (
              <li key={c.id} className="flex flex-col gap-3 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={moveChoice}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="group_id" value={id} />
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" disabled={index === 0} aria-label={t.moveUp} className={smallButton}><ChevronUp /></button>
                  </form>
                  <form action={moveChoice}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="group_id" value={id} />
                    <input type="hidden" name="direction" value="down" />
                    <button type="submit" disabled={index === choices.length - 1} aria-label={t.moveDown} className={smallButton}><ChevronDown /></button>
                  </form>
                  <form action={saveChoice} className="flex min-w-0 flex-1 items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="group_id" value={id} />
                    <input name="name" required maxLength={80} defaultValue={c.name} aria-label={c.name} className={input + " flex-1"} />
                    {!free && (
                      <input
                        name="price"
                        inputMode="decimal"
                        defaultValue={formatAmount(Number(c.price_delta))}
                        aria-label={t.choicePrice}
                        className={input + " w-28"}
                      />
                    )}
                    <button type="submit" className={smallButton}>{t.saveChoice}</button>
                  </form>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {!c.is_available && (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-800">{t.unavailable}</span>
                  )}
                  <form action={setChoiceAvailable}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="group_id" value={id} />
                    <input type="hidden" name="available" value={String(!c.is_available)} />
                    <button type="submit" className={smallButton}>
                      {c.is_available ? t.markUnavailable : t.markAvailable}
                    </button>
                  </form>
                  <form action={deleteChoice}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="group_id" value={id} />
                    <ConfirmButton message={t.confirmDeleteChoice(c.name)} className={smallButton}>
                      {t.deleteChoice}
                    </ConfirmButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <AddChoiceForm groupId={id} free={free} />
      </section>
    </>
  );
}
