import { requireMember } from "@/lib/auth";
import { BrowserClient } from "@/components/browser/browser-client";

export const metadata = { title: "browser", robots: { index: false, follow: false } };

export default async function BrowserPage() {
  await requireMember("/browser");
  return <BrowserClient />;
}
