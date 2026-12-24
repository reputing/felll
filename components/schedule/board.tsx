"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Countdown } from "@/components/countdown";
import { SaveIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { useBox } from "@/lib/store";
import { cn } from "@/lib/utils";

export interface Airing { id: number; title: string; poster: string | null; color: string; at: number; ep: number | null; episodes: number | null; studio: string; score: string }

const dayStart = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

export function ScheduleBoard({ items }: { items: Airing[] }) {
  const [now, setNow] = useState<number | null>(null);
  const [day, setDay] = useState(0);
  const [mine, setMine] = useState(false);
  const lib = useBox((s) => s.lib);
  useEffect(() => setNow(Date.now()), []);

  const days = useMemo(() => {
    const t = dayStart(now ? new Date(now) : new Date());
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(t); d.setDate(d.getDate() + i); return d; });
  }, [now]);

  // every show airs weekly, so place each one on each of the next 7 local days it falls on
  const slots = useMemo(() => {
    if (!now) return [];
    const lo = days[0].getTime() / 1000, hi = lo + 7 * 86400;
    return items.flatMap((a) => {
      const out: Airing[] = [];
      for (let at = a.at - 7 * 86400, k = -1; at < hi; at += 7 * 86400, k++) {
        if (at >= lo) out.push({ ...a, at, ep: a.ep != null ? a.ep + k : null });
      }
      return out;
    }).filter((s) => !mine || lib[s.id]?.status);
  }, [items, days, now, mine, lib]);

  if (now === null) return <div className="h-[480px] rounded-box skeleton" />;
  const lo = days[day].getTime() / 1000;
  const today = slots.filter((s) => s.at >= lo && s.at < lo + 86400).sort((a, b) => a.at - b.at);
  const nextUp = today.findIndex((s) => s.at * 1000 > now);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        {/* the oven's dials, one per day */}
        <div role="tablist" aria-label="day" className="scrollbar-none -mx-1 flex max-w-full gap-1 overflow-x-auto px-1 py-1">
          {days.map((d, i) => {
            const n = slots.filter((s) => s.at >= d.getTime() / 1000 && s.at < d.getTime() / 1000 + 86400).length;
            const on = i === day;
            return (
              <button key={i} type="button" role="tab" aria-selected={on} onClick={() => setDay(i)} className="group flex w-[76px] flex-none flex-col items-center gap-1 rounded-2xl py-1">
                <span className={cn("oven-dial", on && "oven-dial-on")}>
                  <span aria-hidden className="oven-dial-mark" style={{ rotate: on ? "0deg" : `${(i - day) * 38}deg` }} />
                  <span className="relative font-display text-[22px] leading-none">{d.getDate()}</span>
                </span>
                <span className={cn("font-hand text-[18px] leading-none", on ? "text-frost-text" : "text-plum-muted")}>{i === 0 ? "today" : d.toLocaleDateString(undefined, { weekday: "short" }).toLowerCase()}</span>
                <span className="text-[11.5px] font-bold text-plum-faint">{n} {n === 1 ? "show" : "shows"}</span>
              </button>
            );
          })}
        </div>
        <span className="flex-1" />
        <button type="button" aria-pressed={mine} onClick={() => setMine(!mine)}
          className={cn("flex h-11 items-center gap-2 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold hover:border-frost-hot", mine && "border-frost-hot bg-cream-blush text-frost-deep")}>
          <SaveIcon on={mine} className="size-4" /> Only my box
        </button>
      </div>

      {today.length === 0 ? (
        <p className="rounded-box border-2 border-dashed border-line bg-cream-card p-10 text-center font-hand text-[22px] text-plum-muted">nothing in the oven this day{mine ? " from your box" : ""}.</p>
      ) : (
        // every show of the day is an order ticket clipped to the rail, in the order it comes out
        <ol key={day} className="grid grid-cols-1 gap-x-4 gap-y-7 pt-2 min-[440px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {today.map((s, i) => {
            const aired = s.at * 1000 <= now;
            const isNext = i === nextUp;
            const tilt = ((s.id % 5) - 2) * 0.7;
            return (
              <li key={`${s.id}-${s.at}`} className="rail-hang">
                <Link href={`/anime/${s.id}`} className="ticket paper paper-torn block rounded-t-xl px-3.5 pb-6 pt-5 shadow-lift" style={{ ["--tilt" as string]: `${tilt}deg`, animationDelay: `${i * 60}ms` }}>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[19px] font-medium tabular-nums">{new Date(s.at * 1000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                    {isNext && <span className="font-hand text-[19px] leading-none text-[#c4173f]">next out!</span>}
                  </span>
                  <span className="perforation my-2.5 block" />
                  <span className="flex gap-3">
                    <Poster src={s.poster} color={s.color} className="h-[92px] w-[64px] flex-none rounded-lg shadow-[0_6px_10px_-6px_rgb(30_0_14/.7)]" />
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[14.5px] font-extrabold leading-snug">{s.title}</span>
                      <span className="mt-1 block text-[12.5px] font-bold text-[var(--ink-2)]">{s.ep ? `Episode ${s.ep}${s.episodes ? ` of ${s.episodes}` : ""}` : "New episode"}</span>
                      <span className="block truncate text-[12.5px] font-bold text-[var(--ink-2)]">{[s.studio, s.score !== "–" ? `★ ${s.score}` : null].filter(Boolean).join(" · ")}</span>
                    </span>
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2">
                    {aired ? (
                      <span className="stamp px-3 py-0.5 font-hand text-[19px] leading-tight">out now!</span>
                    ) : (
                      <>
                        <span className="font-hand text-[18px] leading-none text-[var(--ink-2)]">ding in</span>
                        <Countdown at={s.at} compact={!isNext} className={cn("text-[15px] font-medium tabular-nums", isNext && "text-[#c4173f]")} />
                      </>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
