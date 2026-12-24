import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { all } from "@/lib/db";
import { getCachedAnime } from "@/lib/jikan";
import { memberStats } from "@/lib/stats";
import { computeBadges } from "@/lib/badges";
import { Avatar } from "@/components/avatar";
import { Poster } from "@/components/poster";
import { ShareButton } from "@/components/share";

export const metadata = { title: "Your Wrapped" };

// A verdict on someone's taste, from their biggest genre + how deep they're in.
function vibe(genre: string | null, hours: number): string {
  if (!genre) return "The Fresh Start";
  if (hours >= 500) return `The ${genre} Lifer`;
  if (hours >= 100) return `The ${genre} Devotee`;
  if (hours >= 20) return `The ${genre} Regular`;
  return `The ${genre} Curious`;
}

export default async function Wrapped() {
  const me = await requireMember("/wrapped");
  const [stats, rows] = await Promise.all([
    memberStats(me.id),
    all<{ mal_id: number; title: string; image: string | null; status: string | null; score: number | null; favorite: number; progress: number }>(
      "select mal_id, title, image, status, score, favorite, progress from library where user_id = ? order by favorite desc, score desc, progress desc limit 120",
      me.id,
    ),
  ]);

  const cached = await getCachedAnime(rows.slice(0, 90).map((r) => r.mal_id));
  const genreCount: Record<string, number> = {};
  for (const r of rows) {
    const a = cached.get(r.mal_id);
    if (a && (r.status === "completed" || r.status === "watching" || r.favorite)) for (const g of a.genres) genreCount[g] = (genreCount[g] ?? 0) + 1;
  }
  const topGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([g]) => g);
  const topShows = rows.filter((r) => r.image).slice(0, 5);
  const earnedBadges = computeBadges(stats).filter((b) => b.earned);
  const title = vibe(topGenres[0] ?? null, stats.hours);

  const lines: [string, React.ReactNode][] = [
    ["hours watched", stats.hours.toLocaleString()], ["episodes", stats.episodes.toLocaleString()], ["finished", stats.completed.toLocaleString()],
    ["mean score", stats.mean ?? "–"], ["favourites", stats.favs], ["badges", earnedBadges.length],
    ...(stats.streak > 1 ? [["day streak", stats.streak] as [string, React.ReactNode]] : []),
  ];
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-5 px-3 pb-16 pt-4 sm:px-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <Link href="/home" className="flex min-h-11 items-center gap-1.5 font-hand text-[20px] leading-none text-frost-text hover:underline"><ArrowLeft className="size-4" />home</Link>
        <ShareButton path="/wrapped" title={`My cupcake Wrapped: ${title}`} variant="outline" />
      </div>

      {/* the shareable receipt */}
      <section aria-label="Your Wrapped" className="paper paper-torn rounded-t-2xl px-5 pb-12 pt-6 shadow-shell sm:px-9">
        <p className="text-center font-display text-[30px] leading-none">cupcake.gg</p>
        <p className="mt-1 text-center font-hand text-[20px] leading-none text-[var(--ink-2)]">your wrapped receipt</p>
        <span className="perforation my-4 block" />

        <div className="flex items-center gap-4">
          <span className="flex-none -rotate-3 rounded-full bg-white p-1 shadow-[0_6px_10px_-6px_rgb(30_0_14/.7)]"><Avatar src={me.avatar_url} name={me.handle} size={60} ring={me.accent} /></span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[var(--ink-2)]">@{me.handle} is</p>
            <h1 className="text-balance font-display text-[clamp(30px,7vw,44px)] leading-[1.02]">
              <span style={{ background: `linear-gradient(transparent 62%, color-mix(in srgb, ${me.accent} 40%, transparent) 62% 94%, transparent 94%)` }}>{title}</span>
            </h1>
          </div>
        </div>

        <span className="perforation my-4 block" />
        <dl className="flex flex-col gap-2">
          {lines.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-2 font-mono text-[14px]">
              <dt className="flex-none">{k}</dt>
              <span aria-hidden className="min-w-3 flex-1 -translate-y-[3px] border-b-2 border-dotted border-current opacity-30" />
              <dd className="flex-none text-[19px] font-medium">{v}</dd>
            </div>
          ))}
        </dl>

        {topShows.length > 0 && (
          <>
            <span className="perforation my-4 block" />
            <p className="font-hand text-[21px] leading-none">the ones that defined it</p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {topShows.map((r, i) => (
                <Link key={r.mal_id} href={`/anime/${r.mal_id}`} title={r.title} aria-label={r.title} className="block rounded-md bg-white p-1 shadow-[0_8px_12px_-8px_rgb(30_0_14/.75)] transition hover:-translate-y-1 hover:!rotate-0" style={{ rotate: `${[-3, 2, -1, 3, -2][i]}deg` }}>
                  <Poster src={r.image} label={r.title} className="aspect-[2/3] rounded-sm" />
                </Link>
              ))}
            </div>
          </>
        )}

        {topGenres.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {topGenres.map((g) => <span key={g} className="rounded-md border-1.5 border-[rgb(75_34_53/.3)] px-2.5 py-1 text-[12.5px] font-extrabold">{g}</span>)}
          </div>
        )}

        <span className="perforation my-4 block" />
        <span aria-hidden className="barcode mx-auto block h-11 w-[200px]" />
        <p className="mt-2 text-center font-hand text-[20px] leading-tight">share it and drag your friends onto cupcake</p>
      </section>
    </div>
  );
}
