import Link from "next/link";
import { Suspense } from "react";
import { Crown } from "lucide-react";
import { all } from "@/lib/db";
import { formatLabel, getCatalogTop, getTop, TOP_LISTS, type TopList } from "@/lib/jikan";
import { popularBoards } from "@/lib/popular";
import { cn, compact } from "@/lib/utils";
import { PageHead } from "@/components/page-head";
import { Pager } from "@/components/pager";
import { Poster } from "@/components/poster";
import { SaveToggle } from "@/components/save-toggle";
import { Podium } from "@/components/rankings/podium";

export const metadata = { title: "Rankings" };

type SP = { list?: string; page?: string };
const LISTS = { week: "Popular this week", month: "Popular this month", ...Object.fromEntries(Object.entries(TOP_LISTS).map(([k, v]) => [k, v.label])), cupcake: "cupcake’s favourites" } as Record<string, string>;

export default async function Rankings({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const list = sp.list && sp.list in LISTS ? sp.list : "week";
  const page = Math.max(1, Number(sp.page) || 1);
  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      <PageHead eyebrow="what everyone's into" title="the charts" sub="The global rankings, plus what cupcake members rate highest." />
      <nav aria-label="ranking lists" className="scrollbar-none flex max-w-full gap-1 self-start overflow-x-auto rounded-full border-1.5 border-line bg-cream-card p-1">
        {Object.entries(LISTS).map(([k, l]) => (
          <Link key={k} href={`/rankings?list=${k}`} aria-current={k === list ? "page" : undefined}
            className={cn("flex h-10 flex-none items-center gap-1.5 rounded-full px-4 text-[13.5px] font-extrabold text-plum-body transition hover:text-plum", k === list && "bg-frost text-frost-ink shadow-press hover:text-frost-ink")}>
            {k === "cupcake" && <Crown className="size-3.5" />}{l}
          </Link>
        ))}
      </nav>
      <Suspense key={list + page} fallback={<div className="h-[640px] rounded-[22px] skeleton" />}>
        {list === "cupcake" ? <Community /> : list === "week" || list === "month" ? <Played range={list} /> : <Top list={list as TopList} page={page} />}
      </Suspense>
    </div>
  );
}

type Line = { id: number; title: string; image: string | null; sub: string; score: string; right: React.ReactNode };

/** The chart: the top three up on cakes (first page only), everyone after them on the menu. */
function Chart({ lines, from = 1 }: { lines: Line[]; from?: number }) {
  const top = from === 1 ? lines.slice(0, 3) : [];
  const rest = lines.slice(top.length);
  return (
    <>
      {top.length > 0 && <Podium entries={top.map((l) => ({ id: l.id, title: l.title, image: l.image, note: l.score ? `★ ${l.score}` : l.sub }))} />}
      {rest.length > 0 && (
        <ol start={from + top.length} className="paper grid gap-x-10 rounded-[22px] px-3 py-3 shadow-lift sm:px-6 md:grid-cols-2">
          {rest.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 border-b-2 border-dotted border-[rgb(75_34_53/.18)] py-2.5 last:border-0">
              <span className="w-9 flex-none text-center font-display text-[22px] leading-none text-[#a81f53]">{from + top.length + i}</span>
              <Link href={`/anime/${l.id}`} tabIndex={-1} aria-hidden className="flex-none"><Poster src={l.image} className="h-[62px] w-11 rounded-lg shadow-[0_4px_8px_-4px_rgb(30_0_14/.6)]" /></Link>
              <span className="min-w-0 flex-1">
                <Link href={`/anime/${l.id}`} className="line-clamp-2 text-[14.5px] font-extrabold leading-snug hover:text-[#a81f53]">{l.title}</Link>
                <span className="line-clamp-1 text-[12.5px] font-bold text-[var(--ink-2)]">{[l.score ? `★ ${l.score}` : null, l.sub].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="flex flex-none items-center gap-2">{l.right}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/** The save button as a stamp on the paper menu. */
const STAMP = "border-2 border-dashed border-[#c4173f]/50 bg-transparent text-[#a81f53] hover:border-[#c4173f]";

const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-box border-2 border-dashed border-line bg-cream-card p-10 text-center font-hand text-[22px] text-plum-muted">{children}</p>;

async function Top({ list, page }: { list: TopList; page: number }) {
  const res = await getTop(list, page);
  if (!res.items.length) return <Empty>The charts aren&apos;t answering right now.</Empty>;
  return (
    <>
      <Chart from={(page - 1) * 25 + 1} lines={res.items.map((a) => ({
        id: a.id, title: a.title, image: a.posterSm, score: a.score === "–" ? "" : a.score,
        sub: [formatLabel(a), a.episodes ? `${a.episodes} eps` : null, a.year, `${compact(a.members)} fans`].filter(Boolean).join(" · "),
        right: <SaveToggle className={STAMP} a={{ id: a.id, title: a.title, poster: a.posterSm, episodes: a.episodes, format: a.format }} />,
      }))} />
      <Pager page={page} last={Math.min(res.lastPage, 40)} href={(p) => `/rankings?list=${list}&page=${p}`} />
    </>
  );
}

async function Community() {
  const rows = await all<{ mal_id: number; title: string; image: string | null; avg: number; n: number; saves: number; favs: number }>(
    `select mal_id, max(title) as title, max(image) as image, avg(score) as avg, count(score) as n, count(*) as saves, sum(favorite) as favs
     from library group by mal_id having count(score) >= 1 order by (avg(score) * count(score) + 7 * 3) / (count(score) + 3) desc, count(*) desc limit 50`,
  );
  if (!rows.length) return <Empty>No one&apos;s rated anything yet. Rate a few shows and this chart comes alive.</Empty>;
  return <Chart lines={rows.map((r) => ({
    id: r.mal_id, title: r.title, image: r.image, score: r.avg.toFixed(2),
    sub: `${r.n} rating${r.n === 1 ? "" : "s"} · ${r.saves} in boxes · ${r.favs} favourites`,
    right: <SaveToggle className={STAMP} a={{ id: r.mal_id, title: r.title, poster: r.image, episodes: null, format: "TV" }} />,
  }))} />;
}

/** What members played here (week or month), topped up with the catalog's popular list when the community has been quiet. */
async function Played({ range }: { range: "week" | "month" }) {
  const boards = await popularBoards(await getCatalogTop(120), 50);
  return <Chart lines={boards[range].map((a) => ({
    id: a.id, title: a.title, image: a.image, score: "",
    sub: a.hot ? `${a.note} ${range === "week" ? "this week" : "this month"}` : `${a.note} on MyAnimeList`,
    right: <SaveToggle className={STAMP} a={{ id: a.id, title: a.title, poster: a.image, episodes: null, format: "TV" }} />,
  }))} />;
}
