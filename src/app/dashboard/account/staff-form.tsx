"use client";

import { useActionState } from "react";
import { createStaff, type StaffState } from "./staff-actions";

const field =
  "h-12 w-full rounded-xl border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export function StaffForm() {
  const [state, action, pending] = useActionState<StaffState, FormData>(createStaff, undefined);
  return (
    <form action={action} key={state?.success ?? "form"} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Name
          <input name="name" required maxLength={80} placeholder="Kitchen tablet" className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Email
          <input name="email" type="email" required autoComplete="off" className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Password
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className={field} />
        <span className="text-xs font-normal text-zinc-500">At least 10 characters. Write it down and give it to your staff.</span>
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {state?.success && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.success}</p>}
      <button type="submit" disabled={pending} className="h-12 self-start rounded-xl bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950">
        {pending ? "Creating..." : "Create staff login"}
      </button>
    </form>
  );
}
