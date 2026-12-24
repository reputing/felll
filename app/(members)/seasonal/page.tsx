import { Suspense } from "react";
import { currentSeason, episodeAt, getUpcoming, getWholeSeason, nextAiring, premiereAt, SEASONS, type Anime, type SeasonName } from "@/lib/jikan";
import { SeasonBoard, type SeasonItem } from "@/components/seasonal/board";
import { SeasonSign } from "@/components/seasonal/sign";

export const metadata = { title: "Seasonal" };

const label = (s: string) => s[0].toUpperCase() + s.slice(1);
function shift(year: number, season: SeasonName, by: number) {
  const i = SEASONS.indexOf(season) + by;
  return { year: year + Math.floor(i / 4), season: SEASONS[((i % 4) + 4) % 4] };
}

type SP = { year?: string; season?: string };

export default async function Seasonal({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const cur = currentSeason();
  const upcoming = sp.season === "upcoming";
  const season = (SEASONS as readonly string[]).includes(sp.season ?? "") ? (sp.season as SeasonName) : cur.season;
  const year = Number(sp.year) || cur.year;
  const prev = shift(year, season, -1), next = shift(year, season, 1);
  const order = (y: number, s: SeasonName) => y * 4 + SEASONS.indexOf(s);
  const away = order(year, season) - order(cur.year, cur.season);
  const href = (y: number, s: string) => `/seasonal?year=${y}&season=${s}`;
  const tabs = [
    { label: "This season", href: "/seasonal", on: !upcoming && year === cur.year && season === cur.season },
    { label: `${label(shift(cur.year, cur.season, 1).season)} ${shift(cur.year, cur.season, 1).year}`, href: href(shift(cur.year, cur.season, 1).year, shift(cur.year, cur.season, 1).season), on: !upcoming && year === shift(cur.year, cur.season, 1).year && season === shift(cur.year, cur.season, 1).season },
    { label: "Upcoming & TBA", href: "/seasonal?season=upcoming", on: upcoming },
  ];

  return (
    <div className="mx-auto flex max-w-[1560px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      <SeasonSign
        season={upcoming ? "upcoming" : season}
        eyebrow={upcoming ? "the next batches" : away === 0 ? "on the menu this season" : away > 0 ? "coming up on the menu" : "from an earlier batch"}
        title={upcoming ? "coming soon" : `${season} ${year}`}
        note="Every show in the season, ranked how you like, with a live timer to the next episode or premiere."
        prev={upcoming ? undefined : { href: href(prev.year, prev.season), label: `${label(prev.season)} ${prev.year}` }}
        next={upcoming ? undefined : { href: href(next.year, next.season), label: `${label(next.season)} ${next.year}` }}
        tabs={tabs}
      />
      <Suspense key={`${year}-${season}-${upcoming}`} fallback={<BoardSkeleton />}>
        <Board year={year} season={season} upcoming={upcoming} />
      </Suspense>
    </div>
  );
}

async function Board({ year, season, upcoming }: { year: number; season: SeasonName; upcoming: boolean }) {
  const list: Anime[] = upcoming ? await getUpcoming() : await getWholeSeason(year, season);
  if (!list.length) return <p className="rounded-box border-2 border-dashed border-line bg-cream-card p-10 text-center font-hand text-[22px] text-plum-muted">nothing on this menu yet, or the catalog is having a moment.</p>;
  const items: SeasonItem[] = list.map((a) => {
    const nextAt = nextAiring(a);
    return { ...a, nextAt, nextEp: nextAt ? episodeAt(a, nextAt) : null, premiere: premiereAt(a) };
  });
  return <SeasonBoard items={items} upcoming={upcoming} />;
}

function BoardSkeleton() {
  return (
    <div className="grid gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 9 }, (_, i) => <div key={i} className="h-[200px] rounded-3xl skeleton" />)}
    </div>
  );
}
