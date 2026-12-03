import { requireMember } from "@/lib/auth";
import { PageHead } from "@/components/page-head";
import { YoutClient } from "@/components/yout/yout-client";

// Hidden on purpose: a beta, so nothing links here (no nav item, no palette entry) and search engines are told to skip it.
export const metadata = { title: "yout", robots: { index: false, follow: false } };

export default async function Yout() {
  await requireMember("/yout");
  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      <PageHead eyebrow="beta · experimental" title="yout" sub="paste a youtube link. cupcake downloads it to its own server and you can grab or watch it from here." />
      <YoutClient />
    </div>
  );
}
