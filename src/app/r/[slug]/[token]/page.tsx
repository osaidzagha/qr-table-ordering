import { Suspense } from "react";
import type { Metadata } from "next";
import { getCustomerContext, getMenu } from "@/lib/customer/data";
import { Loading } from "@/components/loading";
import { strings } from "@/lib/strings";
import { Notice } from "@/components/notice";
import { MenuView } from "./menu-view";

const t = strings.customer;

export async function generateMetadata({ params }: PageProps<"/r/[slug]/[token]">): Promise<Metadata> {
  const { slug, token } = await params;
  const ctx = await getCustomerContext(slug, token);
  // Guests see the restaurant's name in the tab, never ours.
  return { title: { absolute: ctx.state === "ok" ? `${ctx.restaurant.name} · Menu` : "Menu" } };
}

export default function MenuPage({ params }: PageProps<"/r/[slug]/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Menu params={params} />
    </Suspense>
  );
}

async function Menu({ params }: { params: PageProps<"/r/[slug]/[token]">["params"] }) {
  const { slug, token } = await params;
  const ctx = await getCustomerContext(slug, token);
  if (ctx.state === "invalid") return <Notice title={t.invalidTitle} body={t.invalidBody} />;
  if (ctx.state === "unavailable") return <Notice title={t.unavailableTitle} body={t.unavailableBody} />;
  const menu = await getMenu(ctx.restaurant.id);
  return (
    <MenuView
      slug={slug}
      token={token}
      restaurant={ctx.restaurant}
      theme={ctx.theme}
      table={ctx.table}
      menu={menu}
    />
  );
}
