import Link from "next/link";
import { requireMember } from "@/lib/auth";

export const metadata = { title: "games", robots: { index: false, follow: false } };

export default async function GamesPage() {
  await requireMember("/games");
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-plum">games</h1>
      <p className="mt-1 text-sm text-ink-soft">played right here in your tab. nothing to install.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href="/games/clash" className="block rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot">
          <div className="text-lg font-extrabold text-plum">cupcake clash</div>
          <div className="mt-1 text-sm text-ink-soft">2 player anime arena fighter. 140+ fighters, ultimates with cutscenes, parry, throws, vs cpu. made by jah.</div>
          <div className="mt-3 text-xs font-bold text-frost-text">play →</div>
        </Link>
      </div>
    </div>
  );
}
