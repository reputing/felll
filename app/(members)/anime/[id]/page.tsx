import { Franchise } from "@/components/anime/franchise";
import { BingeClock } from "@/components/box/binge-clock";
import { durationMinutes } from "@/lib/utils";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Dice5, Play } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatLabel, getAnime, nextAiring, episodeAt, episodesLabel } from "@/lib/jikan";
import { refOf } from "@/lib/anime-ref";
import { compact } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FrostStage } from "@/components/bake/frosting/stage";
import { Candle } from "@/components/bake/candles";
import { PanelHead } from "@/components/bake/head";
import { Poster } from "@/components/poster";
import { Countdown } from "@/components/countdown";
import { TrailerButton } from "@/components/trailer";
import { LibraryControls } from "@/components/anime/library-controls";
import { FollowShow } from "@/components/anime/follow-show";
import { QueueButton } from "@/components/queue/queue-button";
import { AddToCollection } from "@/components/collections/add-button";
import { RatingPicker } from "@/components/anime/rating";
import { Comments } from "@/components/comments/comments";
import { ShareButton } from "@/components/share";
import { Characters, Episodes, Recommendations, ScoreSpread, SectionSkeleton, card } from "@/components/anime/sections";
import { ShelfSkeleton } from "@/components/shelf";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ surprise?: string }> };

export async function generateMetadata({ params }: Props) {
  const a = await getAnime(Number((await params).id)).catch(() => null);
  return { title: a?.title ?? "Anime" };
}

export default async function AnimePage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const me = await requireMember(`/anime/${id}`);
  const d = await db();
  const [a, [community, watchingNow, resume, mine]] = await Promise.all([
    getAnime(id),
    d.batch<Record<string, number | null>>([
      d.prepare("select round(avg(score), 2) as avg, count(score) as n, count(*) as saves from library where mal_id = ?").bind(id),
      d.prepare("select count(*) as n from presence where mal_id = ? and updated_at > unixepoch() - 90").bind(id),
      d.prepare("select episode, position, duration from watch_progress where user_id = ? and mal_id = ? order by updated_at desc limit 1").bind(me.id, id),
      d.prepare("select progress, rewatching from library where user_id = ? and mal_id = ?").bind(me.id, id),
    ]),
  ]);
  if (!a) notFound();
  const { surprise } = await searchParams;

  // Follow state for airing shows (own query so a lagging migration can't break the page).
  let following = false;
  try { following = !!(await d.prepare("select 1 from show_follows where user_id = ? and mal_id = ?").bind(me.id, id).first()); } catch { /* table not ready */ }

  const c = community.results[0] as { avg: number | null; n: number; saves: number };
  const live = Number((watchingNow.results[0] as { n: number }).n);
  const r = resume.results[0] as { episode: number; position: number; duration: number } | undefined;
  const progress = Number((mine.results[0] as { progress: number } | undefined)?.progress ?? 0);
  const rewatching = !!(mine.results[0] as { rewatching?: number } | undefined)?.rewatching;
  const rawNext = r ? (r.duration && r.position / r.duration > 0.9 ? r.episode + 1 : r.episode) : progress ? progress + 1 : 1;
  // Finished the last episode: there is nothing to "continue" (it used to say EP 14 on a
  // 13-episode show and link to EP 13). Offer a rewatch from the top instead.
  const finishedAll = !!a.episodes && rawNext > a.episodes;
  const continueEp = finishedAll ? 1 : rawNext;
  const next = nextAiring(a);
  const ref = refOf(a);
  const info: [string, React.ReactNode][] = [
    ["Format", formatLabel(a)],
    ["Episodes", episodesLabel(a)],
    ["Status", a.status],
    ["Aired", a.aired],
    ["Season", a.season ? `${a.season[0].toUpperCase()}${a.season.slice(1)} ${a.year ?? ""}` : a.year ?? "-"],
    ["Broadcast", a.broadcast.day ? `${a.broadcast.day} ${a.broadcast.time ?? ""} JST` : "-"],
    ["Studios", a.studios.join(", ") || "-"],
    ["Source", a.source || "-"],
    ["Duration", a.duration || "-"],
    ["Rating", a.rating || "-"],
  ];

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      {surprise && (
        <div className="flex items-center justify-between gap-3 rounded-full border-1.5 border-line bg-cream-card py-2 pl-5 pr-2 text-[13.5px] font-bold animate-rise">
          <span>🎲 Surprise! The dice picked this one.</span>
          <Button size="sm" variant="soft" className="rounded-full" asChild><a href="/api/random"><Dice5 className="size-4" />Roll again</a></Button>
        </div>
      )}

      {/* the show's own cake: its name piped on top, its poster printed on sugar, its numbers as candles */}
      <FrostStage text={a.title} box={[0.3, 0.06, 0.66, 0.36]} seed={(a.id % 89) + 1} className="rounded-shell shadow-shell">
        <div className="relative grid gap-x-10 gap-y-4 px-4 pb-8 pt-9 sm:px-9 md:grid-cols-[minmax(180px,262px)_minmax(0,1fr)]">
          <div data-nosmear className="relative mx-auto w-[186px] self-start md:w-full">
            <div className="relative -rotate-[1.6deg]">
              <Poster src={a.poster} color={a.color} eager className="aspect-[2/3] rounded-[22px] shadow-[0_28px_44px_-18px_rgb(30_0_14/.8)]" />
              <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
                <rect width="100%" height="100%" rx="22" fill="none" stroke="var(--fr-icing)" strokeWidth="11" strokeLinecap="round" strokeDasharray="0.1 16" />
              </svg>
              {(a.airing || a.status === "Not yet aired" || live > 0) && (
                <span className="paper absolute -right-4 -top-5 grid size-[82px] rotate-12 place-items-center rounded-full text-center shadow-lift">
                  <span aria-hidden className="absolute inset-[5px] rounded-full border-2 border-dashed border-[#e58aa8]" />
                  <span className="font-hand text-[21px] leading-[.9] text-[#a81f53]">{a.airing ? <>on the<br />air!</> : a.status === "Not yet aired" ? <>coming<br />soon</> : <>{live} here<br />now</>}</span>
                </span>
              )}
            </div>
          </div>
          <div className="min-w-0">
            <div data-frost-box className="flex h-[140px] items-center justify-center [--frost-align:center] sm:h-[180px] md:justify-start md:[--frost-align:left] lg:h-[212px]">
              <h1 className="piped-fallback text-balance font-display text-[clamp(32px,4.4vw,56px)] leading-[1.04] text-[var(--fr-icing)]">{a.title}</h1>
            </div>
            <p data-frost-clear className="text-center font-hand text-[21px] leading-tight text-[var(--fr-icing)] md:text-left">
              {[formatLabel(a), a.year, a.romaji !== a.title ? a.romaji : null, a.native].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && " · "}<span className="inline-block">{x}</span></span>)}
            </p>
            <div data-frost-clear className="mt-2.5 flex flex-wrap justify-center gap-2 md:justify-start">
              {[...a.genres, ...a.themes, a.demographic].filter(Boolean).slice(0, 7).map((g, i) => (
                <Link key={g} href={`/browse?genre=${encodeURIComponent(g!)}`} className="paper flex min-h-9 items-center rounded-md px-3 text-[13px] font-extrabold shadow-[0_4px_8px_-4px_rgb(30_0_14/.7)] transition hover:-translate-y-0.5 hover:rotate-0" style={{ rotate: `${((i % 3) - 1) * 1.6}deg` }}>{g}</Link>
              ))}
            </div>
            <div data-frost-clear className="mt-5 grid grid-cols-4 items-end justify-items-center gap-x-1.5 gap-y-3 md:flex md:flex-wrap md:justify-start md:gap-x-4">
              <Candle value={a.score} label={a.scoredBy ? `${compact(a.scoredBy)} on MAL` : "MAL score"} color="#ff7ab0" tall={50} tilt={-2} />
              <Candle value={c.avg ? c.avg.toFixed(1) : "–"} label={`cupcake (${c.n})`} color="#4fc7a2" tall={40} tilt={1.5} />
              <Candle value={a.rank ? `#${a.rank}` : "–"} label={a.popularity ? `#${a.popularity} popular` : "ranked"} color="#9d83f0" tall={46} tilt={-1} />
              <Candle value={compact(a.members)} label={`fans · ${c.saves} here`} color="#f2b93b" tall={36} tilt={2.4} />
            </div>
          </div>
          <div data-nosmear className="md:col-span-2">
            <div className="mx-auto grid w-full grid-cols-2 gap-2.5 rounded-[30px] bg-cream-card p-3 shadow-[0_20px_34px_-22px_rgb(30_0_14/.85)] sm:flex sm:flex-wrap sm:items-center sm:justify-center md:mx-0 md:w-fit md:justify-start">
              <Button size="lg" asChild className="col-span-2 rounded-full pl-[18px] font-extrabold">
                <Link href={`/watch/${a.id}/${Math.min(continueEp, a.episodes ?? continueEp)}`}><Play className="size-4" fill="currentColor" />{a.status === "Not yet aired" ? "See when it drops" : finishedAll ? (a.group === "film" ? "Watch it again" : "Rewatch from EP 1") : continueEp > 1 ? `Continue · EP ${continueEp}` : a.group === "film" ? "Watch the film" : "Watch episode 1"}</Link>
              </Button>
              {a.trailer && (
                <TrailerButton id={a.trailer} title={a.title}>
                  <Button size="lg" variant="outline" className="rounded-full"><Play className="size-4" />Trailer</Button>
                </TrailerButton>
              )}
              {a.airing && <FollowShow malId={a.id} initial={following} />}
              <QueueButton item={{ id: a.id, title: a.title, image: a.poster }} />
              <AddToCollection kind="anime" refId={String(a.id)} title={a.title} cover={a.poster} className="h-12 justify-center rounded-full border-line bg-paper text-[14px] hover:border-frost-hot" />
              <ShareButton path={`/anime/${a.id}`} title={a.title} variant="outline" />
            </div>
          </div>
        </div>
      </FrostStage>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section className={card}>
            <PanelHead title="your slice" note="where you're up to, and what you thought" />
            <div className="flex flex-col gap-4">
              {rewatching && <span className="w-fit rounded-full bg-sprinkle-lilac/20 px-3 py-1 text-[12px] font-extrabold text-sprinkle-lilac">Rewatching</span>}
              <LibraryControls anime={ref} />
              <RatingPicker anime={ref} />
            </div>
          </section>
          {/* the synopsis, on a card from the recipe box */}
          <section className="paper relative mt-2 rounded-[18px] px-5 pb-6 pt-7 shadow-lift sm:px-7">
            <span aria-hidden className="tape -top-3 left-9 -rotate-3" />
            <h2 className="font-display text-[25px] leading-none">what it&apos;s about</h2>
            <p className="mt-3 max-w-[72ch] whitespace-pre-line text-pretty text-[15.5px] font-semibold leading-[1.75]">{a.description || "No synopsis yet."}</p>
            {a.background && <p className="mt-3 max-w-[72ch] whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--ink-2)]">{a.background}</p>}
          </section>
          <Suspense fallback={null}><Franchise id={a.id} title={a.title} /></Suspense>
          <Suspense fallback={<SectionSkeleton h={320} />}><Episodes a={a} progress={progress} current={continueEp} /></Suspense>
          <Suspense fallback={<SectionSkeleton h={260} />}><Characters id={a.id} /></Suspense>
          <Suspense fallback={<ShelfSkeleton />}><Recommendations id={a.id} /></Suspense>
          <Comments malId={a.id} title={a.title} image={a.posterSm} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[100px]">
          {next && (
            <section className="rounded-box border-[3px] border-frost-hot bg-cream-blush p-5 text-center">
              <h2 className="font-display text-[24px] leading-none text-frost-deep">in the oven</h2>
              <p className="mt-1 font-hand text-[19px] leading-tight text-plum-muted">{episodeAt(a, next) ? `episode ${episodeAt(a, next)}` : "the next one"} comes out in</p>
              <Countdown at={next} className="mt-2 block font-mono text-[28px] font-medium tracking-tight text-frost-deep" />
              <p className="mt-1 text-[12.5px] font-bold text-plum-muted">{a.broadcast.day} at {a.broadcast.time} JST</p>
            </section>
          )}
          <section className={card}>
            <PanelHead title="the details" />
            <dl className="flex flex-col gap-2">
              {info.map(([k, v]) => (
                <div key={k} className="flex items-baseline gap-2 text-[13.5px]">
                  <dt className="flex-none font-hand text-[19px] leading-none text-plum-muted">{k.toLowerCase()}</dt>
                  <span aria-hidden className="min-w-3 flex-1 -translate-y-[3px] border-b-2 border-dotted border-line" />
                  <dd className="max-w-[62%] text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          {a.group !== "film" && (a.episodes ?? 0) > 0 && (
            <BingeClock solo items={[{ id: a.id, title: a.title, status: "watching", episodes: a.episodes, progress, minutes: durationMinutes(a.duration), movie: false }]} />
          )}
          {a.relations.length > 0 && (
            <section className={card}>
              <PanelHead title="related" />
              <ul className="flex flex-col gap-2">
                {a.relations.flatMap((rel) => rel.entries.filter((e) => e.type === "anime").map((e) => (
                  <li key={rel.relation + e.id}>
                    <Link href={`/anime/${e.id}`} className="block rounded-xl px-2 py-1.5 hover:bg-cream-tint">
                      <span className="block font-hand text-[17px] leading-none text-plum-muted">{rel.relation.toLowerCase()}</span>
                      <span className="text-[13px] font-extrabold">{e.name}</span>
                    </Link>
                  </li>
                )))}
              </ul>
            </section>
          )}
          {(a.openings.length > 0 || a.endings.length > 0) && (
            <section className={card}>
              <PanelHead title="theme songs" note="what it sounds like" />
              <ul className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-plum-body">
                {a.openings.slice(0, 3).map((s) => <li key={s}><span className="font-bold text-frost-text">OP</span> {s}</li>)}
                {a.endings.slice(0, 3).map((s) => <li key={s}><span className="font-bold text-sprinkle-lilac">ED</span> {s}</li>)}
              </ul>
            </section>
          )}
          <Suspense fallback={<SectionSkeleton h={240} />}><ScoreSpread id={a.id} /></Suspense>
          {a.streaming.length > 0 && (
            <section className={card}>
              <PanelHead title="also served at" note="official places to watch" />
              <div className="flex flex-wrap gap-1.5">{a.streaming.map((s) => <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer"><Badge variant="outline" className="hover:border-frost-hot">{s.name}</Badge></a>)}</div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
