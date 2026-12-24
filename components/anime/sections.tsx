import { getFillers, type FillerKind } from "@/lib/fillers";
import Link from "next/link";
import { Play } from "lucide-react";
import { all } from "@/lib/db";
import { getCharacters, getEpisodeList, getRecommendations, getStatistics, nextAiring, episodeAt, premiereAt, type AnimeFull } from "@/lib/jikan";
import { EpisodeCake, type CakeEpisode } from "@/components/anime/episode-cake";
import { PanelHead } from "@/components/bake/head";
import { malToAnilist } from "@/lib/anivexa";
import { fetchAnizipEpisodes } from "@/lib/anizip";
import { Countdown, LocalTime } from "@/components/countdown";
import { Poster } from "@/components/poster";
import { Shelf } from "@/components/shelf";
import { cn, compact } from "@/lib/utils";

export const card = "rounded-box border-1.5 border-line bg-cream-card p-5 sm:p-6";

const FILLER_STYLE: Record<FillerKind, { label: string; text: string; dot: string; border: string }> = {
  filler: { label: "filler", text: "text-red-500", dot: "bg-red-500", border: "border-l-red-500" },
  mixed: { label: "mixed canon/filler", text: "text-amber-500", dot: "bg-amber-500", border: "border-l-amber-500" },
  anime: { label: "anime canon", text: "text-sky-500", dot: "bg-sky-500", border: "border-l-sky-500" },
};
const FILLER_STYLE_BORDER = (k: FillerKind | null) => (k ? cn("border-l-[5px]", FILLER_STYLE[k].border) : "");
function FillerLegend() {
  return (
    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] font-semibold text-plum-muted">
      {(Object.keys(FILLER_STYLE) as FillerKind[]).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", FILLER_STYLE[k].dot)} />{FILLER_STYLE[k].label}</span>)}
      <span>· uncoloured = manga canon · from animefillerlist.com</span>
    </p>
  );
}

/** The episodes (as a cake, or a list) with air dates, filler/recap flags, what's in the vault, and the drop dates still to come. */
export async function Episodes({ a, progress, current }: { a: AnimeFull; progress: number; current: number }) {
  const anilistId = await malToAnilist(a.id);
  const [list, vault, anizip] = await Promise.all([
    getEpisodeList(a.id),
    all<{ number: number; audio: string }>(
      `select e.number, group_concat(distinct s.audio) as audio from episodes e
       join video_sources s on s.episode_id = e.id and s.status = 'ready' where e.mal_id = ? group by e.number`,
      a.id,
    ),
    fetchAnizipEpisodes(anilistId),
  ]);
  const have = new Map(vault.map((v) => [v.number, v.audio]));
  // community filler list first (exact title + matching episode count); MAL's own flag only when it has none
  const fillers = await getFillers([a.title, a.romaji, a.native, ...a.synonyms], a.episodes).catch(() => null);
  const kindOf = (n: number, malFlag?: boolean): FillerKind | null => (fillers ? fillers[n] ?? null : malFlag ? "filler" : null);
  const known = list.items;
  const anizipNums = Object.keys(anizip).map(Number).filter((n) => n > 0);
  // upcoming drops, from the weekly broadcast slot. Jikan's own air dates win
  // over the estimate: the next drop is the one after the last aired episode.
  const upcoming: { n: number; at: number }[] = [];
  const unreleased = a.status === "Not yet aired";
  const premiere = unreleased ? premiereAt(a) : null;
  const lastAired = known.filter((k) => k.aired && Date.parse(k.aired) < Date.now()).reduce((m, k) => Math.max(m, k.number), 0);
  let at = premiere && premiere * 1000 > Date.now() ? premiere : nextAiring(a);
  if (at) {
    let n = unreleased ? 1 : Math.max(episodeAt(a, at) ?? 1, lastAired + 1);
    while (upcoming.length < 6 && (!a.episodes || n <= a.episodes)) {
      upcoming.push({ n, at });
      n++;
      at += 7 * 86400;
    }
  }
  // a finished show has the count it says it has (recaps/shorts from other lists must not pad it)
  const settled = !!a.episodes && !a.airing;
  const total = settled ? a.episodes! : Math.max(a.episodes ?? 0, known.length, anizipNums.length ? Math.max(...anizipNums) : 0, ...[...have.keys()]);
  const allNumbers = (known.length ? known.map((k) => k.number) : Array.from({ length: total }, (_, i) => i + 1)).filter((n) => !settled || n <= total);
  const numbers = allNumbers.slice(0, 120);
  const more = allNumbers.length - numbers.length;
  if (!numbers.length && !upcoming.length) return null;
  const film = a.group === "film";
  // every episode that exists gets a slice (the list below stops at 120)
  const slices = film ? 1 : Math.max(total, ...upcoming.map((u) => u.n), 1);
  const airedThrough = unreleased ? 0 : upcoming.length ? upcoming[0].n - 1 : a.airing && lastAired ? lastAired : slices;
  const date = (d: string) => new Date(d).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
  const byNumber = new Map(known.map((k) => [k.number, k]));
  const info: Record<number, CakeEpisode> = {};
  for (let n = 1; n <= slices; n++) {
    const k = byNumber.get(n), t = film ? a.title : anizip[n]?.title ?? k?.title, kind = kindOf(n, k?.filler), v = have.get(n);
    if (t || k?.aired || kind || k?.recap || v) info[n] = { t: t ?? undefined, d: k?.aired ? date(k.aired) : null, k: kind, r: k?.recap || undefined, v: v ?? undefined };
  }

  const rows = (
    <>
      {fillers && <div className="mb-3"><FillerLegend /></div>}
      <ol className="scrollbar-none grid max-h-[560px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
        {numbers.map((n) => {
          const k = byNumber.get(n);
          const art = anizip[n];
          const audio = have.get(n);
          const watched = n <= progress;
          const kind = kindOf(n, k?.filler);
          return (
            <li key={n}>
              <Link href={`/watch/${a.id}/${n}`} className={cn("group grid items-center gap-3 rounded-2xl border-1.5 border-line-soft bg-paper p-2 pr-3 transition hover:border-frost-hot", art?.image ? "grid-cols-[72px_1fr_auto]" : "grid-cols-[44px_1fr_auto]", watched && "opacity-70", FILLER_STYLE_BORDER(kind))}>
                {art?.image ? (
                  <span className="relative h-11 w-[72px] flex-none overflow-hidden rounded-lg bg-night">
                    <Poster src={art.image} className={cn("size-full transition group-hover:scale-105", watched && "saturate-[.6]")} />
                    <span className="absolute inset-0 grid place-items-center bg-black/35 font-mono text-[12px] font-bold text-white">
                      {audio ? <Play className="size-3.5" fill="currentColor" /> : String(n).padStart(2, "0")}
                    </span>
                  </span>
                ) : (
                  <span className={cn("grid h-11 place-items-center rounded-xl font-mono text-[14px]", audio ? "bg-frost text-frost-ink" : "bg-cream-tint text-plum-muted")}>
                    {audio ? <Play className="size-4" fill="currentColor" /> : String(n).padStart(2, "0")}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-[13.5px] font-extrabold leading-snug">{film ? a.title : art?.title ?? k?.title ?? `Episode ${n}`}</span>
                  <span className="flex flex-wrap gap-x-2 text-[12.5px] font-semibold text-plum-muted">
                    <span>{film ? "Film" : `EP ${n}`}</span>
                    {k?.aired && <span>{date(k.aired)}</span>}
                    {kind && <span className={FILLER_STYLE[kind].text}>{FILLER_STYLE[kind].label}</span>}
                    {k?.recap && <span className="text-sprinkle-sky">recap</span>}
                    {watched && <span className="text-sprinkle-mint">watched</span>}
                  </span>
                </span>
                <span className="text-[12px] font-extrabold text-plum-faint">{audio ? audio.replace(",", " · ") : k?.score ? `★ ${k.score.toFixed(1)}` : ""}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {more > 0 && <p className="mt-3 text-center text-[12.5px] font-semibold text-plum-muted">+{more} more episode{more === 1 ? "" : "s"}, in the cake view</p>}
    </>
  );

  const ovens = upcoming.length > 0 && (
    <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {upcoming.map((u, i) => (
        <div key={u.n} className={cn("flex items-center justify-between gap-3 rounded-2xl border-1.5 px-4 py-3", i === 0 ? "border-frost-hot bg-cream-blush" : "border-line-soft bg-paper")}>
          <div>
            <div className="font-hand text-[18px] leading-tight text-plum-muted">{i === 0 ? "next out of the oven" : "then"} · ep {u.n}</div>
            <LocalTime at={u.at} opts={{ weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }} className="text-[13px] font-extrabold" />
          </div>
          <Countdown at={u.at} compact={i > 0} className={cn("text-[13px]", i === 0 ? "font-medium text-frost-text" : "text-plum-muted")} />
        </div>
      ))}
    </div>
  );

  return (
    <section id="episodes" className={cn(card, "scroll-mt-28")}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-[30px] leading-none">{film ? "the film" : "the episode cake"}</h2>
          <p className="mt-1 font-hand text-[19px] leading-tight text-plum-muted">
            {film ? "one big slice" : `${total || "?"} episodes${have.size ? ` · ${have.size} uploaded here` : ""}${unreleased ? " · not out yet" : ""}`}
          </p>
        </div>
      </div>
      <EpisodeCake animeId={a.id} film={film} total={slices} progress={progress} current={current} airedThrough={airedThrough}
        drops={Object.fromEntries(upcoming.map((u) => [u.n, u.at]))} info={info} list={<>{ovens}<div className="mt-3">{rows}</div></>} upcoming={ovens} />
    </section>
  );
}

export async function Characters({ id }: { id: number }) {
  const chars = await getCharacters(id);
  if (!chars.length) return null;
  return (
    <section className={card}>
      <PanelHead title="who's in it" note="characters and their voices" />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {chars.map((c) => (
          <div key={c.id} className="grid grid-cols-[48px_1fr_auto_48px] items-center gap-2.5 rounded-2xl border-1.5 border-line-soft bg-paper p-1.5">
            <Poster src={c.image} className="h-16 w-12 rounded-xl" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-extrabold">{c.name}</span>
              <span className="text-[12.5px] font-semibold text-plum-muted">{c.role}</span>
            </span>
            <span className="min-w-0 max-w-[110px] text-right">
              <span className="block truncate text-[12px] font-bold">{c.va?.name ?? ""}</span>
              <span className="text-[12px] font-semibold text-plum-faint">{c.va ? "Japanese" : ""}</span>
            </span>
            <Poster src={c.va?.image} className="h-16 w-12 rounded-xl" />
          </div>
        ))}
      </div>
    </section>
  );
}

export async function Recommendations({ id }: { id: number }) {
  const recs = await getRecommendations(id);
  return <Shelf eyebrow="if you liked this one" title="More like it" items={recs.map((r) => ({ id: r.id, title: r.title, image: r.image, note: `${r.votes} votes` }))} />;
}

/** Score spread: cupcake members next to MyAnimeList. */
export async function ScoreSpread({ id }: { id: number }) {
  const [mal, here] = await Promise.all([
    getStatistics(id),
    all<{ score: number; n: number }>("select score, count(*) as n from library where mal_id = ? and score is not null group by score", id),
  ]);
  const malTotal = mal?.scores.reduce((s, x) => s + x.votes, 0) ?? 0;
  const hereTotal = here.reduce((s, x) => s + x.n, 0);
  if (!malTotal && !hereTotal) return null;
  return (
    <section className={card}>
      <PanelHead title="how people rate it" />
      <div className="mb-3 flex gap-4 text-[12px] font-bold">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-frost-hot" />cupcake ({hereTotal})</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-line-hot" />Everyone ({compact(malTotal)})</span>
      </div>
      <div className="flex h-40 items-end gap-1.5">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((s) => {
          const h = hereTotal ? (here.find((x) => x.score === s)?.n ?? 0) / hereTotal : 0;
          const m = malTotal ? (mal?.scores.find((x) => x.score === s)?.votes ?? 0) / malTotal : 0;
          return (
            <div key={s} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <span className="w-1/2 rounded-t-md bg-frost-hot transition-all" style={{ height: `${Math.max(h * 100, h ? 4 : 0)}%` }} title={`${Math.round(h * 100)}% on cupcake`} />
                <span className="w-1/2 rounded-t-md bg-line-hot" style={{ height: `${Math.max(m * 100, m ? 4 : 0)}%` }} title={`${Math.round(m * 100)}% everyone`} />
              </div>
              <span className="font-mono text-[12px] text-plum-muted">{s}</span>
            </div>
          );
        })}
      </div>
      {mal && (
        <dl className="mt-4 grid grid-cols-2 gap-2 border-t-1.5 border-line-soft pt-4 sm:grid-cols-4">
          {[["Watching", mal.watching], ["Completed", mal.completed], ["Plan to watch", mal.planning], ["Dropped", mal.dropped]].map(([k, v]) => (
            <div key={k as string}><dt className="font-hand text-[16px] leading-none text-plum-muted">{(k as string).toLowerCase()}</dt><dd className="font-mono text-[15px]">{compact(v as number)}</dd></div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function SectionSkeleton({ h = 220 }: { h?: number }) {
  return <div className="rounded-box skeleton" style={{ height: h }} />;
}
