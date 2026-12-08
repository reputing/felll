import { requireMember } from "@/lib/auth";
import { ClashClient } from "@/components/games/clash-client";

export const metadata = { title: "cupcake clash", robots: { index: false, follow: false } };

export default async function ClashPage() {
  await requireMember("/games/clash");
  return <ClashClient />;
}
