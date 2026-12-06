import { redirect } from "next/navigation";

// No public landing page yet: the root sends people to sign in.
export default function Home() {
  redirect("/login");
}
