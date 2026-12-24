import Link from "next/link";
import { Clock3 } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { all } from "@/lib/db";
import { memberStats } from "@/lib/stats";
import { BoxGrid, type BoxRow } from "@/components/box/box-grid";
import { BingeClock, type BingeItem } from "@/components/box/binge-clock";
import { durationMinutes } from "@/lib/utils";
import { PageHead } from "@/components/page-head";
import { Receipt } from "@/components/bake/receipt";
import { Button } from "@/components/ui/button";

export const metadata = { title: "My box" };

export default async function Box() {
  const me = await requireMember("/box");
  const [rows, stats, runtimes] = await Promise.all([
    all<BoxRow>("select mal_id, title, image, episodes, kind, updated_at, status, score, favorite, progress, rewatching from library where user_id = ? order by updated_at desc", me.id),
    memberStats(me.id),
    // per-episode runtime from the catalog, where it has one
    all<{ mal_id: number; d: string | null }>("select l.mal_id, json_extract(c.body, '$.duration') as d from library l join catalog c on c.mal_id = l.mal_id where l.user_id = ?", me.id).catch(() => []),
  ]);
  const runtime = new Map(runtimes.map((r) => [r.mal_id, r.d ? durationMinutes(String(r.d)) : 24]));
  const binge: BingeItem[] = rows.map((r) => ({ id: r.mal_id, title: r.title, status: r.status, episodes: r.episodes, progress: r.progress, minutes: runtime.get(r.mal_id) ?? (r.kind === "Movie" ? 100 : 24), movie: r.kind === "Movie" }));
  // your numbers, printed like the receipt from the till
  const lines: [string, React.ReactNode][] = [
    ["in your box", stats.entries], ["finished", stats.completed], ["episodes", stats.episodes], ["hours (about)", stats.hours],
    ["mean score", stats.mean ?? "–"], ["day streak", stats.streak], ["manga read", stats.mangaRead], ["films & series", stats.moviesDone],
  ];
  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      <PageHead eyebrow={`@${me.handle}`} title="my box" sub="Everything you’re watching, planning, finished and loved.">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link href="/movies/list">Films &amp; series</Link></Button>
          <Button variant="outline" asChild><Link href="/box/history"><Clock3 className="size-4" />History</Link></Button>
          <Button asChild><Link href={`/u/${me.handle}`}>Your page</Link></Button>
        </div>
      </PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Receipt label="Your numbers" title="cupcake.gg" note={<>@{me.handle}&apos;s order so far</>} lines={lines} />
        <BingeClock items={binge} />
      </div>
      <BoxGrid rows={rows} initialTab={rows.some((r) => r.status === "watching") ? "watching" : "all"} />
    </div>
  );
}
