import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { PROXIED_GAMES } from "@/lib/games/proxied";

export const metadata = { title: "arcade", robots: { index: false, follow: false } };

export default async function ArcadePage() {
  await requireMember("/arcade");
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-plum">arcade</h1>
      <p className="mt-1 text-sm text-ink-soft">played right here in your tab. nothing to install.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href="/arcade/clash" className="block rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot">
          <div className="text-lg font-extrabold text-plum">cupcake clash</div>
          <div className="mt-1 text-sm text-ink-soft">2 player anime arena fighter. 140+ fighters, ultimates with cutscenes, parry, throws, vs cpu. made by jah.</div>
          <div className="mt-3 text-xs font-bold text-frost-text">play →</div>
        </Link>
        {PROXIED_GAMES.map((g) => (
          <Link key={g.id} href={`/arcade/play/${g.id}`} className="block rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot">
            <div className="text-lg font-extrabold text-plum">{g.name}</div>
            <div className="mt-1 text-sm text-ink-soft">{g.blurb}</div>
            <div className="mt-3 text-xs font-bold text-frost-text">play →</div>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-xs text-ink-soft">the side games are open source and served through cupcake.gg, so everything you play loads from here.</p>
    </div>
  );
}
