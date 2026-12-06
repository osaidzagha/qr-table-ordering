import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

// Already signed in? Skip the form. Runs at request time inside Suspense so the page shell stays static.
async function RedirectIfSignedIn() {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));
  return null;
}

export default function LoginPage() {
  return (
    <main className="grid min-h-full flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      <section className="relative hidden flex-col justify-between overflow-hidden bg-emerald-700 p-12 text-white lg:flex">
        <span className="font-[family-name:'Playfair_Display_Variable',Georgia,serif] text-2xl font-semibold tracking-tight">{strings.appName}</span>
        <div className="max-w-md">
          <p className="font-[family-name:'Playfair_Display_Variable',Georgia,serif] text-4xl leading-tight font-semibold">
            Orders from every table, straight to your staff.
          </p>
          <p className="mt-4 text-base text-emerald-100/80">Guests scan, order and pay at the table. Your team sees every order the moment it is placed.</p>
        </div>
        <div className="h-px w-16 bg-[#e6cf98]" />
      </section>

      <section className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
          <span className="font-[family-name:'Playfair_Display_Variable',Georgia,serif] text-xl font-semibold tracking-tight lg:hidden">{strings.appName}</span>
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">{strings.login.title}</h1>
            <p className="text-base text-zinc-600 dark:text-zinc-400">{strings.login.subtitle}</p>
          </div>
          <LoginForm />
          <p className="text-sm text-zinc-500">Forgot your password? Staff ask the owner. Owners contact support.</p>
        </div>
      </section>
    </main>
  );
}
