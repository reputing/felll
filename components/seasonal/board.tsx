"use client";
import Link from "next/link";
import { CalendarClock, Clock, Radio, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Countdown, LocalTime } from "@/components/countdown";
import { SaveIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatLabel, type Anime } from "@/lib/jikan";
import { actions, useBox } from "@/lib/store";
import { refOf } from "@/lib/anime-ref";
import { cn, compact } from "@/lib/utils";

export type SeasonItem = Anime & { nextAt: number | null; nextEp: number | null; premiere: number | null };

const SORTS = { next: "Next episode", score: "Score", members: "Popularity", premiere: "Premiere date", title: "A–Z" } as const;
type SortKey = keyof typeof SORTS;
const FORMATS = [["all", "All"], ["TV", "TV"], ["Movie", "Films"], ["ONA", "ONA"], ["OVA", "OVA"], ["Special", "Specials"]] as const;

export function SeasonBoard({ items, upcoming }: { items: SeasonItem[]; upcoming?: boolean }) {
  const [sort, setSort] = useState<SortKey>(upcoming ? "premiere" : "members");
  const [fmt, setFmt] = useState("all");
  const [onlyAiring, setOnlyAiring] = useState(false);
  const lib = useBox((s) => s.lib);

  const list = useMemo(() => {
    const out = items.filter((a) => (fmt === "all" || a.format === fmt) && (!onlyAiring || a.nextAt));
    const by: Record<SortKey, (a: SeasonItem, b: SeasonItem) => number> = {
      next: (a, b) => (a.nextAt ?? a.premiere ?? Infinity) - (b.nextAt ?? b.premiere ?? Infinity),
      score: (a, b) => b.scoreN - a.scoreN,
      members: (a, b) => b.members - a.members,
      premiere: (a, b) => (a.premiere ?? Infinity) - (b.premiere ?? Infinity),
      title: (a, b) => a.title.localeCompare(b.title),
    };
    return out.sort(by[sort]);
  }, [items, sort, fmt, onlyAiring]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {FORMATS.map(([v, l]) => {
          const n = v === "all" ? items.length : items.filter((a) => a.format === v).length;
          if (!n) return null;
          return (
            <button key={v} type="button" aria-pressed={fmt === v} onClick={() => setFmt(v)}
              className={cn("flex h-11 items-center gap-2 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold hover:border-frost-hot", fmt === v && "border-frost-hot bg-frost text-frost-ink")}>
              {l}<span className="font-mono text-[11.5px] opacity-70">{n}</span>
            </button>
          );
        })}
        {!upcoming && (
          <button type="button" aria-pressed={onlyAiring} onClick={() => setOnlyAiring(!onlyAiring)}
            className={cn("flex h-11 items-center gap-1.5 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold hover:border-frost-hot", onlyAiring && "border-frost-hot bg-cream-blush text-frost-deep")}>
            <Radio className="size-3.5" />Airing now
          </button>
        )}
        <span className="flex-1" />
        <div className="flex items-center gap-2">
          <span className="font-hand text-[20px] leading-none text-plum-muted">rank by</span>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger aria-label="Rank by"><SelectValue /></SelectTrigger>
            <SelectContent align="end">{Object.entries(SORTS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <ol className="grid gap-x-5 gap-y-6 pt-2 md:grid-cols-2 2xl:grid-cols-3">
        {list.map((a, i) => {
          const saved = !!lib[a.id]?.status;
          const soon = a.premiere && a.premiere * 1000 > Date.now();
          return (
            <li key={a.id} className="paper group grid grid-cols-[104px_1fr] gap-4 rounded-[20px] p-3 pr-4 shadow-lift animate-rise sm:grid-cols-[122px_1fr]" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
              <Link href={`/anime/${a.id}`} className="relative self-start" tabIndex={-1} aria-hidden>
                <span className="block -rotate-2 rounded-xl bg-white p-1 shadow-[0_10px_16px_-10px_rgb(30_0_14/.8)] transition duration-300 group-hover:rotate-0">
                  <Poster src={a.poster} color={a.color} className="aspect-[2/3] rounded-lg" />
                </span>
                <span className={cn("absolute -left-2.5 -top-2.5 grid size-10 place-items-center rounded-full font-display text-[17px] shadow-[0_4px_8px_-3px_rgb(30_0_14/.7)]", i < 3 ? "bg-[#c4173f] text-white" : "bg-[#4b2235] text-[#fbf1e4]")}>{i + 1}</span>
              </Link>
              <div className="flex min-w-0 flex-col gap-2 py-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/anime/${a.id}`} className="line-clamp-2 text-[16px] font-extrabold leading-tight hover:text-[#a81f53]">{a.title}</Link>
                    <div className="mt-0.5 truncate text-[12.5px] font-bold text-[var(--ink-2)]">{[a.studio, formatLabel(a), a.episodes ? `${a.episodes} eps` : null, a.source].filter(Boolean).join(" · ")}</div>
                  </div>
                  <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${a.title} from box` : `Save ${a.title}`} onClick={() => actions.toggleSave(refOf(a))}
                    className={cn("grid size-11 flex-none place-items-center rounded-full border-2 border-dashed border-[#c4173f]/50 text-[#a81f53] hover:border-[#c4173f]", saved && "border-solid border-[#c4173f] bg-[#c4173f] text-white")}>
                    <SaveIcon on={saved} className="size-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">{a.genres.slice(0, 3).map((g) => <span key={g} className="rounded-md border border-[rgb(75_34_53/.25)] px-1.5 py-0.5 text-[11.5px] font-extrabold">{g}</span>)}</div>

                {a.nextAt ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-dashed border-[#c4173f]/40 bg-[#ffdbe7] px-3 py-1.5">
                    <div className="min-w-0">
                      <div className="font-hand text-[18px] leading-none text-[#a81f53]">{a.nextEp ? `ep ${a.nextEp} in the oven` : "in the oven"}</div>
                      <LocalTime at={a.nextAt} className="text-[12px] font-bold text-[var(--ink-2)]" />
                    </div>
                    <Countdown at={a.nextAt} className="text-[14px] font-medium text-[#a81f53]" />
                  </div>
                ) : soon ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-dashed border-[rgb(75_34_53/.25)] px-3 py-1.5">
                    <div>
                      <div className="font-hand text-[18px] leading-none">premieres</div>
                      <LocalTime at={a.premiere!} opts={{ month: "short", day: "numeric", weekday: "short" }} className="text-[12px] font-bold" />
                    </div>
                    <Countdown at={a.premiere!} compact className="text-[13px] text-[#a81f53]" />
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink-2)]">
                    <CalendarClock className="size-3.5" />{a.premiere ? <>Premiered <LocalTime at={a.premiere} opts={{ month: "short", day: "numeric", year: "numeric" }} /></> : a.aired || "Date TBA"}
                  </div>
                )}

                <p className="line-clamp-2 text-[13px] leading-relaxed text-[var(--ink-2)]">{a.description}</p>
                <div className="mt-auto flex items-center gap-3 text-[12.5px] font-extrabold">
                  <span>★ {a.score}</span>
                  <span className="flex items-center gap-1"><Users className="size-3.5" />{compact(a.members)}</span>
                  {a.broadcast.day && <span className="flex items-center gap-1 truncate text-[var(--ink-2)]"><Clock className="size-3.5" />{a.broadcast.day.replace(/s$/, "")}s</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {list.length === 0 && <p className="rounded-box border-2 border-dashed border-line bg-cream-card p-10 text-center font-hand text-[22px] text-plum-muted">nothing here with those filters.</p>}
    </div>
  );
}
