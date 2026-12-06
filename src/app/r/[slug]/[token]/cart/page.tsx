import type { Metadata } from "next";
import { Suspense } from "react";
import { getCustomerContext } from "@/lib/customer/data";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { Notice } from "@/components/notice";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: { absolute: "Your order" } };

const t = strings.customer;

export default function CartPage({ params }: PageProps<"/r/[slug]/[token]/cart">) {
  return (
    <Suspense fallback={<Loading />}>
      <Cart params={params} />
    </Suspense>
  );
}

async function Cart({ params }: { params: PageProps<"/r/[slug]/[token]/cart">["params"] }) {
  const { slug, token } = await params;
  const ctx = await getCustomerContext(slug, token);
  if (ctx.state === "invalid") return <Notice title={t.invalidTitle} body={t.invalidBody} />;
  if (ctx.state === "unavailable") return <Notice title={t.unavailableTitle} body={t.unavailableBody} />;
  return <CartView slug={slug} token={token} paused={ctx.restaurant.paused} offline={ctx.restaurant.offline} payFirst={ctx.restaurant.payFirst} table={ctx.table.label} theme={ctx.theme} />;
}
