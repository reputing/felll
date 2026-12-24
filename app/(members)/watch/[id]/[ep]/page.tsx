import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAnime, getEpisodeList, getRecommendations, getSimilar, nextAiring, episodeAt, premiereAt } from "@/lib/jikan";
import { anivexaEnabled, fetchAnivexaCatalog, malToAnilist } from "@/lib/anivexa";
import { fetchAnizipEpisodes } from "@/lib/anizip";
import { getFillers } from "@/lib/fillers";
import { refOf } from "@/lib/anime-ref";
import { cn } from "@/lib/utils";
import { Shelf } from "@/components/shelf";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { ShareButton } from "@/components/share";
import { Comments } from "@/components/comments/comments";
import { LibraryControls } from "@/components/anime/library-controls";
import { Player, type Source, type Track } from "@/components/watch/player";
import { EpisodeRail, type EpisodeEntry } from "@/components/watch/episode-rail";
import { FlixServers } from "@/components/watch/flix-servers";
import { Reactions, WatchBeacon } from "@/components/watch/bits";
import { NoVideo } from "@/components/watch/no-video";
import { FilmCard } from "@/components/watch/film-card";
import { PipedFrame } from "@/components/bake/piped-frame";

type Props = { params: Promise<{ id: string; ep: string }>; searchParams: Promise<{ t?: string }> };

export async function generateMetadata({ params }: Props) {
  const { id, ep } = await params;
  const a = await getAnime(Number(id)).catch(() => null);
  return { title: a ? (a.group === "film" ? a.title : `${a.title} · EP ${ep}`) : "Watch" };
}

type EpRow = { id: number; number: number; title: string | null; intro_start: number | null; intro_end: number | null; outro_start: number | null };

export default async function WatchPage({ params, searchParams }: Props) {
  const p = await params;
  const id = Number(p.id), ep = Number(p.ep);
  if (!Number.isInteger(id) || !Number.isInteger(ep) || ep < 1) notFound();
  const me = await requireMember(`/watch/${id}/${ep}`);
  const d = await db();
  const [a, list, [vault, resume, watchers, req]] = await Promise.all([
    getAnime(id),
    getEpisodeList(id),
    d.batch<Record<string, unknown>>([
      d.prepare(
        `select e.id, e.number, e.title, e.intro_start, e.intro_end, e.outro_start, group_concat(distinct s.audio) as audio
         from episodes e join video_sources s on s.episode_id = e.id and s.status = 'ready' where e.mal_id = ? group by e.id order by e.number`,
      ).bind(id),
      d.prepare("select position, duration from watch_progress where user_id = ? and mal_id = ? and episode = ?").bind(me.id, id, ep),
      d.prepare(
        `select u.handle, u.avatar_url, u.accent from presence p join users u on u.id = p.user_id
         where p.mal_id = ? and p.episode = ? and p.updated_at > unixepoch() - 90 and p.user_id != ? limit 12`,
      ).bind(id, ep, me.id),
      d.prepare("select r.votes, exists(select 1 from request_votes v where v.mal_id = r.mal_id and v.user_id = ?) as voted from requests r where r.mal_id = ?").bind(me.id, id),
    ]),
  ]);
  if (!a) notFound();

  const inVault = vault.results as (EpRow & { audio: string })[];
  const here = inVault.find((e) => e.number === ep);
  const [sources, subtitles]: [Source[], Track[]] = here
    ? await d.batch<Source & Track>([
        d.prepare("select id, label, audio from video_sources where episode_id = ? and status = 'ready' order by priority, id").bind(here.id),
        d.prepare("select id, language, label, url, is_default from subtitles where episode_id = ?").bind(here.id),
      ]).then(([s, t]): [Source[], Track[]] => [s.results as Source[], t.results as Track[]])
    : [[], []];

  // Everything keyed by AniList id: the Anivexa servers (this catalog is
  // MAL-keyed, so map MAL -> AniList first) and ani.zip's per-episode art and
  // summaries. Subtitles for external streams arrive with the stream at play time.
  const anilistId = await malToAnilist(id);
  const enabled = anilistId ? await anivexaEnabled() : false;
  const [catalog, anizip, recs, similar] = await Promise.all([
    enabled && anilistId ? fetchAnivexaCatalog(anilistId) : Promise.resolve(null),
    fetchAnizipEpisodes(anilistId),
    getRecommendations(id).catch(() => []),
    getSimilar(a).catch(() => []),
  ]);
  // Live Jikan recommendations when we have them, else similar titles from the
  // local catalog (Jikan is often disabled, which left this row empty).
  const suggestions = recs.length
    ? recs.map((r) => ({ id: r.id, title: r.title, image: r.image }))
    : similar.map((s) => ({ id: s.id, title: s.title, image: s.poster }));
  const anivexaSources: Source[] = [];
  let anivexaEps = new Set<number>();
  if (catalog && anilistId) {
    anivexaEps = new Set(catalog.episodeNumbers);
    for (const prov of catalog.providers) {
      if (prov.sub.includes(ep)) anivexaSources.push({ id: `anivexa:${prov.slug}:${anilistId}:sub:${ep}`, label: prov.name, audio: "sub" });
      if (prov.dub.includes(ep)) anivexaSources.push({ id: `anivexa:${prov.slug}:${anilistId}:dub:${ep}`, label: prov.name, audio: "dub" });
    }
  }
  // Before a premiere there is nothing to stream: outside listings sometimes invent an "episode 1" for one, which put a
  // dead player where the countdown belongs. Only our own uploads count until it's out.
  const now = Math.floor(Date.now() / 1000);
  const premiere = a.status === "Not yet aired" ? premiereAt(a) : null;
  const unreleased = a.status === "Not yet aired" && (premiere == null || premiere > now);
  if (unreleased) {
    anivexaEps = new Set();
    anivexaSources.length = 0;
  }
  const allSources: Source[] = [...sources, ...anivexaSources];

  // Episode count spans the self-hosted vault and Anivexa, so ongoing shows
  // (episodes = null, e.g. One Piece) list every streamable episode — not one.
  const extMax = anivexaEps.size ? Math.max(...anivexaEps) : 0;
  // A finished show has the episode count it says it has: stream providers also number recaps and
  // shorts as extra "episodes" (27/25 on Attack on Titan), which bunched them into the list. Airing and
  // open-ended shows still grow with whatever is streamable.
  const settled = !!a.episodes && !a.airing;
  const total = settled ? Math.max(a.episodes!, ep) : Math.max(a.episodes ?? 0, list.items.length, extMax, ep);
  if (a.episodes && ep > Math.max(a.episodes, extMax)) notFound();

  const sp = await searchParams;
  // resume where you left off, unless you'd basically finished: then from the top
  const saved = resume.results[0] as { position: number; duration: number } | undefined;
  const startAt = Number(sp.t) || (saved && !(saved.duration && saved.position / saved.duration > 0.9) ? saved.position : 0);
  const info = list.items.find((e) => e.number === ep);
  const az = anizip[ep];
  const film = a.group === "film";
  // a film is one sitting: it's never "episode 1"
  const epTitle = film ? a.title : here?.title || az?.title || info?.title || `Episode ${ep}`;
  const epOverview = film ? null : az?.overview ?? null;
  const nextHref = ep < total ? `/watch/${id}/${ep + 1}` : null;
  const prevHref = ep > 1 ? `/watch/${id}/${ep - 1}` : null;
  const others = watchers.results as { handle: string; avatar_url: string | null; accent: string }[];
  const request = req.results[0] as { votes: number; voted: number } | undefined;
  const vaultSet = new Map(inVault.map((e) => [e.number, e.audio]));
  const streamableSet = new Set<number>([...vaultSet.keys(), ...anivexaEps]);
  const numbers = Array.from({ length: settled ? total : Math.max(total, extMax, ...inVault.map((e) => e.number)) }, (_, i) => i + 1);
  const fillers = await getFillers([a.title, a.romaji, a.native, ...a.synonyms], a.episodes).catch(() => null);
  const episodeEntries: EpisodeEntry[] = numbers.map((n) => {
    const meta = list.items.find((e) => e.number === n);
    const art = anizip[n];
    const audio = vaultSet.get(n) ?? null;
    return {
      n,
      title: art?.title ?? meta?.title ?? `Episode ${n}`,
      overview: art?.overview ?? null,
      image: art?.image ?? null,
      audio,
      streamable: !!audio || anivexaEps.has(n),
      // the curated list when it has this show; MAL's flag only as a fallback
      filler: fillers ? fillers[n] === "filler" : !!meta?.filler,
      fillerKind: fillers ? fillers[n] ?? null : null,
    };
  });
  // Not out yet: a show that hasn't premiered counts down to its premiere; an airing one to the weekly slot (Jikan's own
  // air dates win over the estimate). Without either we can't tell, so nothing is locked.
  const next = unreleased ? premiere : nextAiring(a);
  const nextEp = unreleased ? 1 : next ? episodeAt(a, next) : null;
  const airedAlready = !!info?.aired && Date.parse(info.aired) < Date.now();
  const lastAired = list.items.filter((e) => e.aired && Date.parse(e.aired) < Date.now()).reduce((m, e) => Math.max(m, e.number), 0);
  const unaired = !allSources.length && !here && !airedAlready && (unreleased || (nextEp != null && ep >= nextEp) || (a.airing && !next && lastAired > 0 && ep > lastAired));
  const dropsAt = unaired && next && nextEp != null && ep >= nextEp ? next + (ep - nextEp) * 7 * 86400 : null;
  const expected = a.season && a.year ? `${a.season} ${a.year}` : a.year ? String(a.year) : null;
  const airedThrough = unreleased ? 0 : a.airing && nextEp != null ? nextEp - 1 : total;
  // follow state for "tell me when it drops" (own query so a lagging migration can't break the page)
  let following = false;
  if (unaired && !film) try { following = !!(await d.prepare("select 1 from show_follows where user_id = ? and mal_id = ?").bind(me.id, id).first()); } catch { /* table not ready */ }

  return (
    <div className="mx-auto flex max-w-[1560px] flex-col gap-5 px-3 pb-12 pt-4 sm:px-5">
      <WatchBeacon malId={id} episode={ep} title={a.title} />
      <nav aria-label="breadcrumb" className="flex min-w-0 items-center gap-2 px-1">
        <Link href={`/anime/${id}`} className="flex min-h-9 min-w-0 items-center gap-1.5 rounded-full text-[13.5px] font-extrabold text-plum-muted hover:text-frost-text">
          <ChevronLeft className="size-4 flex-none" /><span className="truncate">{a.title}</span>
        </Link>
        <span className="flex-none font-hand text-[20px] leading-none text-frost-text">{film ? "the film" : `episode ${ep}`}</span>
      </nav>

      <div className="watch-grid grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="player-plate">
            <PipedFrame inset={4} radius={29} dot={6} gap={12} />
            {allSources.length ? (
              <Player
                key={here?.id ?? `ext-${ep}`}
                sources={allSources}
                subtitles={subtitles}
                intro={{ start: here?.intro_start ?? null, end: here?.intro_end ?? null }}
                outroStart={here?.outro_start ?? null}
                nextHref={nextHref && (vaultSet.has(ep + 1) || anivexaEps.has(ep + 1)) ? nextHref : null}
                prevHref={prevHref}
                startAt={startAt}
                // the episode's own still when there is one (a show's banner is its trailer's title card)
                poster={az?.image ?? (film ? a.poster : a.banner)}
                meta={{ malId: id, ep, title: a.title, image: a.posterSm, episodes: a.episodes, format: a.format }}
              />
            ) : (
              <NoVideo malId={id} title={a.title} image={a.posterSm} ep={ep} film={film} trailer={a.trailer}
                unaired={unaired} dropsAt={dropsAt} expected={expected} follow={film ? null : following}
                request={{ votes: request?.votes ?? 0, voted: !!request?.voted }} streaming={a.streaming} />
            )}
          </div>

          {/* optional extra servers from another site's player: collapsed, labelled, sandboxed (components/watch/flix-servers.tsx) */}
          {a.format !== "Movie" && !unaired && <FlixServers anilistId={anilistId} episode={ep} />}

          <div className="flex flex-wrap items-start justify-between gap-4 rounded-box border-1.5 border-line bg-cream-card p-5">
            <div className="min-w-0">
              <p className="font-hand text-[19px] leading-none text-plum-muted">
                {[film ? "film" : epTitle === `Episode ${ep}` ? null : `episode ${ep}`, info?.aired ? `aired ${new Date(info.aired).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}` : null, film ? null : info?.filler ? "filler" : null].filter(Boolean).join(" · ")}
              </p>
              <h2 className="mt-1.5 text-balance font-display text-[26px] leading-[1.1]">{epTitle}</h2>
              {!film && <Link href={`/anime/${id}`} className="mt-1 inline-block text-[14px] font-extrabold text-frost-text hover:text-frost-deep">{a.title}</Link>}
              {epOverview && <p className="mt-2 max-w-prose text-[14px] leading-relaxed text-plum-muted">{epOverview}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {prevHref && <Button variant="outline" asChild><Link href={prevHref}><ChevronLeft className="size-4" />Prev</Link></Button>}
              {nextHref && <Button asChild><Link href={nextHref}>Next<ChevronRight className="size-4" /></Link></Button>}
              <ShareButton path={`/watch/${id}/${ep}`} title={film ? a.title : `${a.title} · EP ${ep}`} variant="outline" />
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-line-soft pt-4">
              <Reactions malId={id} ep={ep} />
              <LibraryControls anime={refOf(a)} compact />
            </div>
            {others.length > 0 && (
              <div className="flex w-full items-center gap-2.5 rounded-2xl bg-cream-tint px-3.5 py-2.5 text-[13px] font-bold">
                <span className="flex -space-x-2">{others.slice(0, 6).map((o) => <Link key={o.handle} href={`/u/${o.handle}`}><Avatar src={o.avatar_url} name={o.handle} size={28} className="ring-2 ring-cream-tint" /></Link>)}</span>
                <span><span className="text-frost-text">{others.length}</span> {others.length === 1 ? "member is" : "members are"} {film ? "watching this" : "on this episode"} with you</span>
                <span className="ml-auto size-2 rounded-full bg-sprinkle-mint animate-pulse-dot" />
              </div>
            )}
          </div>

          {suggestions.length > 0 && (
            <Shelf eyebrow="If you’re enjoying this" title="You might also like" items={suggestions} />
          )}

          <Comments malId={id} episode={ep} film={film} title={a.title} image={a.posterSm} heading={film ? "film talk" : `episode ${ep} talk`} />
        </div>

        {film ? <FilmCard a={a} /> : (
          <EpisodeRail id={id} current={ep} total={total} streamableCount={streamableSet.size} episodes={episodeEntries}
            airing={a.airing || unreleased} airedThrough={airedThrough} nextEp={nextEp} nextAt={next} broadcast={a.broadcast} />
        )}
      </div>
    </div>
  );
}
