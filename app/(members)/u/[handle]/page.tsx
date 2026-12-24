import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CalendarDays, Crown, Flame, Pencil, Sparkles } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { all, db, first } from "@/lib/db";
import { getCachedAnime } from "@/lib/jikan";
import { memberStats } from "@/lib/stats";
import { ProfileCollections } from "@/components/collections/profile-collections";
import { computeBadges } from "@/lib/badges";
import { ago } from "@/lib/utils";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Poster } from "@/components/poster";
import { BoxGrid, type BoxRow } from "@/components/box/box-grid";
import { FollowButton } from "@/components/profile/follow-button";
import { describe } from "@/components/home/friends-now";
import { LiveDrip } from "@/components/bake/live-drip";
import { PanelHead } from "@/components/bake/head";
import { Receipt } from "@/components/bake/receipt";
import { StampCard } from "@/components/profile/stamp-card";
import type { User } from "@/lib/auth";
import { EmptyPlate } from "@/components/bake/empty";

type Props = { params: Promise<{ handle: string }> };

/** a member who keeps their lists private shows none of their films and series either */
const hiddenSafe = <T,>(rows: T[], hide: boolean): T[] => (hide ? [] : rows);
interface MangaRow { manga_id: string; status: string | null; favorite: number; title: string; cover: string | null; updated_at: number }
const MANGA_STATUS: Record<string, string> = { reading: "Reading", planning: "Plan to read", completed: "Completed", paused: "On hold", dropped: "Dropped" };

export async function generateMetadata({ params }: Props) {
  return { title: `@${(await params).handle}` };
}

export default async function Profile({ params }: Props) {
  const handle = decodeURIComponent((await params).handle).toLowerCase();
  const me = await requireMember(`/u/${handle}`);
  const u = await first<User>("select * from users where handle = ?", handle);
  if (!u) notFound();
  const self = u.id === me.id;
  const d = await db();
  const [[counts, following, live], stats, rows, activity, comments, mangaRows, reading, mangaComments] = await Promise.all([
    d.batch<Record<string, number | string | null>>([
      d.prepare("select (select count(*) from follows where followee_id = ?1) as followers, (select count(*) from follows where follower_id = ?1) as following").bind(u.id),
      d.prepare("select count(*) as n from follows where follower_id = ? and followee_id = ?").bind(me.id, u.id),
      d.prepare("select mal_id, episode, title from presence where user_id = ? and updated_at > unixepoch() - 90").bind(u.id),
    ]),
    memberStats(u.id),
    all<BoxRow>("select mal_id, title, image, episodes, kind, updated_at, status, score, favorite, progress, rewatching from library where user_id = ? order by updated_at desc", u.id),
    all<{ kind: string; mal_id: number | null; episode: number | null; title: string | null; image: string | null; detail: string | null; created_at: number }>(
      "select kind, mal_id, episode, title, image, detail, created_at from activity where user_id = ? order by created_at desc limit 14", u.id),
    all<{ id: number; mal_id: number; episode: number | null; body: string; spoiler: number; created_at: number; likes: number }>(
      "select id, mal_id, episode, body, spoiler, created_at, likes from comments where user_id = ? and deleted = 0 order by created_at desc limit 5", u.id),
    all<MangaRow>("select manga_id, status, favorite, title, cover, updated_at from manga_library where user_id = ? order by (status = 'reading') desc, updated_at desc", u.id).catch(() => []),
    first<{ manga_id: string; title: string; cover: string | null; chapter_num: string }>("select manga_id, title, cover, chapter_num from manga_progress where user_id = ? order by updated_at desc limit 1", u.id).catch(() => null),
    all<{ id: number; manga_id: string; body: string; spoiler: number; created_at: number; likes: number }>(
      "select id, manga_id, body, spoiler, created_at, likes from manga_comments where user_id = ? and deleted = 0 order by created_at desc limit 5", u.id).catch(() => []),
  ]);
  const movieRows = hiddenSafe(await all<{ imdb_id: string; media: string; title: string; poster: string | null; favorite: number; status: string | null }>("select imdb_id, media, title, poster, favorite, status from movie_library where user_id = ? order by favorite desc, updated_at desc limit 24", u.id).catch(() => []), !!u.private_lists && !self);
  // what they are watching right now: films and series marked "watching", with the episode they are on
  const watchingNow = hiddenSafe(await all<{ imdb_id: string; media: string; title: string; poster: string | null; last: string | null }>(
    `select l.imdb_id, l.media, l.title, l.poster,
       (select 'S' || p.season || ' E' || p.episode from movie_progress p where p.user_id = l.user_id and p.imdb_id = l.imdb_id and l.media = 'tv' order by p.updated_at desc limit 1) as last
       from movie_library l where l.user_id = ? and l.status = 'watching' order by l.updated_at desc limit 8`, u.id).catch(() => []), !!u.private_lists && !self);
  const c = counts.results[0] as { followers: number; following: number };
  const now = live.results[0] as { mal_id: number | null; episode: number | null; title: string | null } | undefined;
  const showcaseIds: number[] = (() => { try { return JSON.parse(u.showcase); } catch { return []; } })();
  const showcase = showcaseIds.map((id) => rows.find((r) => r.mal_id === id)).filter(Boolean) as BoxRow[];
  const favs = rows.filter((r) => r.favorite);
  const hidden = !!u.private_lists && !self;

  // Latest comments across anime and manga, newest first.
  const latestComments = [
    ...comments.map((c) => ({ key: `a${c.id}`, href: `${c.episode ? `/watch/${c.mal_id}/${c.episode}` : `/anime/${c.mal_id}`}#c${c.id}`, body: c.body, spoiler: c.spoiler, created_at: c.created_at, likes: c.likes })),
    ...mangaComments.map((c) => ({ key: `m${c.id}`, href: `/manga/${c.manga_id}`, body: c.body, spoiler: c.spoiler, created_at: c.created_at, likes: c.likes })),
  ].sort((a, b) => b.created_at - a.created_at).slice(0, 6);
  const mangaShelf = hidden ? [] : mangaRows;

  // genre mix from whatever of their list is already in the cache (no live calls)
  const cached = await getCachedAnime(rows.filter((r) => r.status === "completed" || r.status === "watching" || r.favorite).slice(0, 80).map((r) => r.mal_id));
  const genreCount: Record<string, number> = {};
  for (const a of cached.values()) for (const g of a.genres) genreCount[g] = (genreCount[g] ?? 0) + 1;
  const genres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const gMax = genres[0]?.[1] ?? 1;

  const accent = u.accent;
  // earned first, so the page opens on what they have rather than a wall of locks
  const badges = [...computeBadges(stats)].sort((a, b) => Number(b.earned) - Number(a.earned));
  const lines: [string, React.ReactNode][] = [
    ["finished", stats.completed], ["episodes", stats.episodes], ["hours (about)", stats.hours], ["mean score", stats.mean ?? "–"],
    ["ratings", stats.rated], ["comments", stats.comments], ["manga read", stats.mangaRead],
  ];

  return (
    <div className="mx-auto flex max-w-[1300px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5" style={{ ["--accent" as string]: accent }}>
      <section className="relative overflow-hidden rounded-shell border-1.5 border-night-line bg-night text-night-text">
        <div className="relative h-[220px] sm:h-[280px]" style={{ background: `linear-gradient(135deg, ${accent}, var(--night))` }}>
          {u.banner_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={u.banner_url} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
          )}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent" />
          <LiveDrip seed={(u.handle.length % 7) + 3} color={accent} base={14} min={8} max={44} every={52} className="absolute inset-x-0 top-0" />
        </div>
        <div className="relative -mt-20 flex flex-wrap items-end gap-x-3 gap-y-4 px-5 pb-6 sm:gap-5 sm:px-8">
          <Avatar src={u.avatar_url} name={u.handle} size={132} ring={accent} className="border-4 border-night" />
          <div className="order-3 min-w-0 basis-full pb-1 sm:order-2 sm:flex-1 sm:basis-0">
            <h1 className="flex items-center gap-2 font-display text-[clamp(32px,4vw,48px)] leading-none">
              {u.display_name}{u.is_plus ? <Crown className="size-6 text-sprinkle-star" /> : null}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-semibold text-night-muted">
              <span style={{ color: accent }}>@{u.handle}</span>
              {u.pronouns && <span>{u.pronouns}</span>}
              <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />joined {new Date(u.created_at * 1000).toLocaleDateString("en", { month: "short", year: "numeric" })}</span>
              <span><b className="text-night-text">{c.followers}</b> followers · <b className="text-night-text">{c.following}</b> following</span>
              {stats.streak > 1 && <span className="flex items-center gap-1 text-sprinkle-peach"><Flame className="size-3.5" />{stats.streak}-day streak</span>}
              {stats.readStreak > 1 && <span className="flex items-center gap-1 text-frost"><BookOpen className="size-3.5" />{stats.readStreak}-day reading</span>}
            </div>
          </div>
          <div className="order-2 ml-auto flex gap-2 pb-1 sm:order-3 sm:ml-0">
            {self ? (
              <Button variant="night" size="lg" asChild><Link href="/settings"><Pencil className="size-4" />Customize</Link></Button>
            ) : (
              <FollowButton handle={u.handle} following={Number((following.results[0] as { n: number }).n) > 0} followers={c.followers} />
            )}
          </div>
        </div>
        {(u.bio || u.status_text || now?.title || reading?.title) && (
          <div className="relative grid gap-3 border-t border-night-line px-5 py-5 sm:px-8 md:grid-cols-[1fr_auto]">
            {u.bio ? <p className="max-w-[70ch] whitespace-pre-line text-[14.5px] leading-relaxed text-night-muted">{u.bio}</p> : <span />}
            <div className="flex flex-col items-start gap-2 md:items-end">
              {now?.title ? (
                <Link href={now.mal_id && now.episode ? `/watch/${now.mal_id}/${now.episode}` : "#"} className="flex items-center gap-2 rounded-full border border-night-edge px-3.5 py-1.5 text-[12.5px] font-bold hover:border-frost">
                  <span className="size-2 rounded-full bg-sprinkle-mint animate-pulse-dot" />watching {now.title}{now.episode ? ` · ep ${now.episode}` : ""}
                </Link>
              ) : null}
              {reading?.title && !hidden ? (
                <Link href={`/manga/${reading.manga_id}`} className="flex items-center gap-2 rounded-full border border-night-edge px-3.5 py-1.5 text-[12.5px] font-bold hover:border-frost">
                  <BookOpen className="size-3.5 text-frost" />reading {reading.title}{reading.chapter_num ? ` · ch ${reading.chapter_num}` : ""}
                </Link>
              ) : null}
              {u.status_text && <span className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold" style={{ background: `color-mix(in srgb, ${accent} 22%, transparent)`, color: accent }}><Sparkles className="size-3.5" />{u.status_text}</span>}
            </div>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Receipt label="Stats" title="cupcake.gg" note={<>@{u.handle}&apos;s order so far</>} lines={lines} />
        <StampCard badges={badges} self={self} />
      </div>

      <ProfileCollections handle={u.handle} self={self} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {showcase.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="the ones that matter" note={self ? "your showcase" : "their showcase"} />
              <div className="grid grid-cols-2 gap-4 pt-3 sm:grid-cols-4">
                {showcase.map((r, i) => (
                  <Link key={r.mal_id} href={`/anime/${r.mal_id}`} className="paper group relative block rounded-md p-2 pb-3 shadow-lift transition duration-300 hover:-translate-y-1 hover:!rotate-0" style={{ rotate: `${[-2.2, 1.4, -.9, 1.9][i % 4]}deg` }}>
                    <span aria-hidden className="tape -top-3 left-1/2 w-[62px] -translate-x-1/2 -rotate-3" />
                    <Poster src={r.image} className="aspect-[2/3] rounded-sm" />
                    <span className="mt-2 line-clamp-2 block text-[13px] font-extrabold leading-tight">{r.title}</span>
                    <span className="mt-0.5 block font-hand text-[18px] leading-none text-[var(--ink-2)]">{r.score ? `${r.score}/10` : `no. ${i + 1}`}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="flex flex-col gap-3">
            <h2 className="px-1 font-display text-[28px] leading-none">{self ? "your box" : `${u.display_name}’s box`}</h2>
            {hidden ? (
              <EmptyPlate title="their lists are private">That’s their business. Say hi instead.</EmptyPlate>
            ) : (
              <BoxGrid rows={rows} readOnly={!self} initialTab={rows.some((r) => r.status === "watching") ? "watching" : "all"} />
            )}
          </section>

          {mangaShelf.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <div className="flex items-end justify-between">
                <PanelHead title={self ? "your manga" : `${u.display_name}’s manga`} note="on the shelf" className="mb-0" />
                <span className="font-mono text-[13px] text-plum-muted">{mangaShelf.length}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
                {mangaShelf.slice(0, 12).map((m) => (
                  <Link key={m.manga_id} href={`/manga/${m.manga_id}`} className="group">
                    <Poster src={m.cover} className="aspect-[2/3] rounded-2xl border-1.5 border-line shadow-poster transition group-hover:-translate-y-1 group-hover:border-frost-hot" />
                    <div className="mt-1.5 line-clamp-2 text-[12px] font-extrabold leading-tight">{m.title}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-[.04em] text-plum-muted">{m.status ? MANGA_STATUS[m.status] ?? m.status : ""}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          {genres.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="genre mix" />
              <ul className="flex flex-col gap-2">
                {genres.map(([g, n]) => (
                  <li key={g} className="grid grid-cols-[96px_1fr_24px] items-center gap-2 text-[12.5px] font-bold">
                    <span className="truncate">{g}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-cream-tint"><span className="block h-full rounded-full" style={{ width: `${(n / gMax) * 100}%`, background: accent }} /></span>
                    <span className="text-right font-mono text-plum-muted">{n}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {watchingNow.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="watching now" note={`${watchingNow.length} on the go`} />
              <div className="grid grid-cols-4 gap-2">
                {watchingNow.slice(0, 8).map((m) => (
                  <Link key={m.imdb_id} href={`/movies/${m.media}-${m.imdb_id}`} title={m.title} className="relative block">
                    <Poster src={m.poster ?? `https://images.metahub.space/poster/small/${m.imdb_id}/img`} label={m.title} className="aspect-[2/3] rounded-xl transition hover:-translate-y-0.5" />
                    {m.last && <span className="absolute inset-x-1 bottom-1 rounded-lg bg-black/75 px-1.5 py-0.5 text-center font-mono text-[11px] font-extrabold text-white">{m.last}</span>}
                  </Link>
                ))}
              </div>
            </section>
          )}
          {movieRows.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="films &amp; series" note={`${movieRows.length}${movieRows.some((m) => m.favorite) ? ", favourites first" : ""}`} />
              <div className="grid grid-cols-4 gap-2">
                {movieRows.slice(0, 12).map((m) => <Link key={m.imdb_id} href={`/movies/${m.media}-${m.imdb_id}`} title={m.title}><Poster src={m.poster ?? `https://images.metahub.space/poster/small/${m.imdb_id}/img`} className="aspect-[2/3] rounded-xl transition hover:-translate-y-0.5" /></Link>)}
              </div>
            </section>
          )}
          {favs.length > 0 && !hidden && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="favourites" note={`${favs.length} of them`} />
              <div className="grid grid-cols-4 gap-2">
                {favs.slice(0, 12).map((r) => <Link key={r.mal_id} href={`/anime/${r.mal_id}`} title={r.title}><Poster src={r.image} className="aspect-[2/3] rounded-xl transition hover:-translate-y-0.5" /></Link>)}
              </div>
            </section>
          )}
          <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
            <PanelHead title="lately" />
            {activity.length === 0 && <p className="text-[13px] text-plum-muted">Quiet so far.</p>}
            <ol className="scrollbar-none flex max-h-[460px] flex-col gap-3 overflow-y-auto pr-1">
              {activity.map((a, i) => (
                <li key={i} className="grid grid-cols-[30px_1fr] gap-2.5 text-[12.5px] leading-snug">
                  {a.image ? <Poster src={a.image} className="h-10 w-[30px] rounded-lg" /> : <span className="grid h-10 w-[30px] place-items-center rounded-lg bg-cream-tint">✿</span>}
                  <span><span className="line-clamp-2">{describe(a)}</span><span className="text-[11px] font-semibold text-plum-muted">{ago(a.created_at)}</span></span>
                </li>
              ))}
            </ol>
          </section>
          {latestComments.length > 0 && (
            <section className="rounded-box border-1.5 border-line bg-cream-card p-5">
              <PanelHead title="latest comments" />
              <ul className="flex flex-col gap-2.5">
                {latestComments.map((cm) => (
                  <li key={cm.key}>
                    <Link href={cm.href} className="block rounded-2xl bg-cream-tint px-3.5 py-2.5 text-[13px] hover:bg-cream-blush">
                      <span className="line-clamp-2">{cm.spoiler ? "‹spoiler›" : cm.body}</span>
                      <span className="text-[11px] font-semibold text-plum-muted">{ago(cm.created_at)} · ♥ {cm.likes}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
