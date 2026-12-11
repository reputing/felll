import { requireMember } from "@/lib/auth";
import { ClashClient } from "@/components/arcade/clash-client";

export const metadata = { title: "cupcake clash", robots: { index: false, follow: false } };

export default async function ClashPage() {
  await requireMember("/arcade/clash");
  return <ClashClient />;
}
