"use client";

import { useActionState } from "react";
import { changePassword, type PasswordState } from "./actions";

const field =
  "h-12 w-full rounded-xl border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, undefined);
  return (
    <form action={action} key={state?.success ?? "form"} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        New password
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Repeat it
        <input name="again" type="password" required minLength={10} autoComplete="new-password" className={field} />
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {state?.success && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.success}</p>}
      <button type="submit" disabled={pending} className="h-12 rounded-xl bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 self-start">
        {pending ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
