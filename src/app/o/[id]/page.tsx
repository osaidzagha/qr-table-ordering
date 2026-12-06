import type { Metadata } from "next";
import { Suspense } from "react";
import { getOrderStatus } from "./actions";
import { StatusView } from "./status-view";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: { absolute: "Your order" } };

export default function OrderPage({ params, searchParams }: PageProps<"/o/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Order params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Order({
  params,
  searchParams,
}: {
  params: PageProps<"/o/[id]">["params"];
  searchParams: PageProps<"/o/[id]">["searchParams"];
}) {
  const { id } = await params;
  const sp = await searchParams;
  const secret = typeof sp.s === "string" ? sp.s : "";
  const initial = await getOrderStatus(id, secret);
  if (!initial) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center p-6 text-center">
        <p>{strings.customer.status.invalid}</p>
      </main>
    );
  }
  return <StatusView id={id} secret={secret} initial={initial} />;
}
