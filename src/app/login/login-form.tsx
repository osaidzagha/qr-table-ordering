"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";
import { strings } from "@/lib/strings";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    signIn,
    undefined,
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.login.email}
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-12 rounded-xl border border-zinc-300 bg-white px-4 text-base shadow-sm dark:bg-zinc-900 outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.login.password}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 rounded-xl border border-zinc-300 bg-white px-4 text-base shadow-sm dark:bg-zinc-900 outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-xl bg-emerald-700 text-base hover:bg-emerald-800 font-medium text-white transition-opacity disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
      >
        {pending ? strings.login.submitting : strings.login.submit}
      </button>
    </form>
  );
}
