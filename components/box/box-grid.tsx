"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Bake } from "@/components/bake/card";
import { Cupcake } from "@/components/bake/art";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveEntry, useBox } from "@/lib/store";
import { cn, STATUS_LABEL, STATUSES, type ListStatus } from "@/lib/utils";

export interface BoxRow { mal_id: number; title: string; image: string | null; episodes: number | null; kind: string | null; updated_at: number; status: ListStatus | null; score: number | null; favorite: number; progress: number; rewatching?: number }

const TABS = ["all", ...STATUSES, "favorites"] as const;
type Tab = (typeof TABS)[number];
const tabLabel = (t: Tab) => (t === "all" ? "Everything" : t === "favorites" ? "Favourites" : STATUS_LABEL[t]);

export function BoxGrid({ rows, readOnly, initialTab = "watching" }: { rows: BoxRow[]; readOnly?: boolean; initialTab?: Tab }) {
  const lib = useBox((s) => s.lib);
  const seeded = useBox((s) => s.seeded);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [sort, setSort] = useState("updated");
  // on your own box, the store is the truth (changes show up instantly)
  const live = useMemo(() => rows.map((r) => {
    if (readOnly || !seeded) return r;
    const e = lib[r.mal_id];
    return e ? { ...r, status: e.status, score: e.score, favorite: e.favorite ? 1 : 0, progress: e.progress } : { ...r, status: null, score: null, favorite: 0 };
  }).filter((r) => r.status || r.score || r.favorite), [rows, lib, readOnly, seeded]);

  const count = (t: Tab) => live.filter((r) => (t === "all" ? true : t === "favorites" ? r.favorite : r.status === t)).length;
  const shown = live
    .filter((r) => (tab === "all" ? true : tab === "favorites" ? r.favorite : r.status === tab))
    .sort((a, b) => sort === "score" ? (b.score ?? 0) - (a.score ?? 0) : sort === "title" ? a.title.localeCompare(b.title) : b.updated_at - a.updated_at);

  return (
    <section aria-label="what's in the box" className="bakery-box flex flex-col gap-5 rounded-[30px] px-3 pb-6 pt-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="scrollbar-none flex max-w-full gap-1.5 overflow-x-auto py-1">
          {TABS.map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
              className={cn("flex h-11 flex-none items-center gap-2 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold hover:border-frost-hot", tab === t && "border-frost-hot bg-frost text-frost-ink shadow-press")}>
              {tabLabel(t)}<span className="font-mono text-[12px] opacity-70">{count(t)}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger aria-label="Sort"><SelectValue /></SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="updated">Recently updated</SelectItem>
            <SelectItem value="score">Your score</SelectItem>
            <SelectItem value="title">A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <Cupcake size={70} frost="var(--line-hot)" cherry={false} sprinkles={false} />
          <p className="font-display text-[24px] leading-none">nothing {tab === "all" ? "in here" : `in ${tabLabel(tab).toLowerCase()}`} yet</p>
          {!readOnly && <Link href="/seasonal" className="mt-1 font-hand text-[21px] text-frost-text underline decoration-wavy underline-offset-4">find something this season</Link>}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3.5 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(164px,1fr))]">
          {shown.map((r) => {
            // A finished show counts in full, whatever the stored number says: rows completed before the episode total was
            // known (or on the way in from elsewhere) kept progress 0.
            const done = r.status === "completed";
            const film = r.kind === "Movie";
            const progress = done && r.episodes ? Math.max(r.progress, r.episodes) : r.progress;
            const bite = done ? 1 : !film && r.episodes ? Math.min(1, progress / r.episodes) : 0;
            const status = r.status ? (r.rewatching ? "Rewatching" : STATUS_LABEL[r.status]) : r.favorite ? "Favourite" : "Rated";
            return (
              <div key={r.mal_id} className="flex flex-col gap-2">
                <Bake href={`/anime/${r.mal_id}`} title={r.title} image={r.image} seed={r.mal_id} bite={bite} cherry={!!r.favorite}
                  meta={status} tag={r.score ? <>★ {r.score}</> : null} />
                {!film && (
                  <div className="mt-auto flex min-h-11 items-center gap-2 px-1">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-cream-tint"><span className="block h-full rounded-full bg-frost-hot" style={{ width: `${Math.max((r.episodes ? progress / r.episodes : done ? 1 : 0) * 100, progress ? 5 : 0)}%` }} /></span>
                    <span className="font-mono text-[12px] text-plum-muted">{done && !r.episodes ? "done" : `${progress}/${r.episodes ?? "?"}`}</span>
                    {!readOnly && r.status === "watching" && (
                      <button type="button" aria-label={`Watched one more of ${r.title}`} onClick={() => saveEntry({ id: r.mal_id, title: r.title, poster: r.image, episodes: r.episodes, format: r.kind ?? "TV" }, { progress: r.progress + 1, ...(r.episodes && r.progress + 1 >= r.episodes ? { status: "completed" as const } : {}) })}
                        className="grid size-11 flex-none place-items-center rounded-full border-2 border-dashed border-line-hot text-frost-text hover:border-frost-hot hover:bg-cream-blush"><Plus className="size-4" strokeWidth={2.8} /></button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
