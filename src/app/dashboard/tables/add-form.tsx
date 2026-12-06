"use client";

import { useActionState } from "react";
import { addTables, type TableFormState } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.tables;

export function AddTablesForm() {
  const [state, action, pending] = useActionState<TableFormState, FormData>(addTables, undefined);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
      <div className="min-w-0">
        <h2 className="font-semibold">{t.addTitle}</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.addHint}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <input
          name="count"
          type="number"
          min={1}
          max={100}
          required
          defaultValue={1}
          aria-label={t.count}
          className="h-11 w-20 rounded-lg border border-zinc-300 bg-transparent px-3 text-center text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg border border-zinc-300 px-5 text-sm font-medium hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {pending ? t.adding : t.add}
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
