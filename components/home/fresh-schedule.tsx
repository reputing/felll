"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { Poster } from "@/components/poster";
import { cn } from "@/lib/utils";

export interface Slot { id: number; title: string; poster: string | null; color: string; at: number; ep: number | null }

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

// The oven: pick a day on the dials, and each new episode sits on the rack with its timer running.
export function FreshSchedule({ items }: { items: Slot[] }) {
  const [day, setDay] = useState(0);
  const [now, setNow] = useState<number | null>(null); // client-only: the viewer's time zone
  useEffect(() => setNow(Date.now()), []);

  const days = useMemo(() => {
    const t = startOfDay(now ? new Date(now) : new Date());
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(t); d.setDate(d.getDate() + i); return d; });
  }, [now]);
  const lo = days[day].getTime() / 1000;
  const slots = items.filter((s) => s.at >= lo && s.at < lo + 86400).sort((a, b) => a.at - b.at);

  return (
    <section id="oven" aria-labelledby="oven-h" className="scroll-mt-[120px]">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 id="oven-h" className="font-display text-[clamp(26px,3.2vw,36px)] leading-none">fresh out of the oven</h2>
          <p className="mt-1 font-hand text-[20px] leading-tight text-plum-muted">new episodes, in your own time</p>
        </div>
        <Link href="/schedule" className="group flex min-h-11 items-center gap-1.5 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold text-frost-text hover:border-frost-hot">
          All week <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* the oven: enamel front, a row of dials, a glass window with racks */}
      <div className="mt-3 rounded-[30px] border-[3px] border-line bg-cream-card p-3 shadow-shell sm:p-4">
        <div role="tablist" aria-label="day" className="scrollbar-none flex justify-between gap-1 overflow-x-auto px-1 pb-3">
          {days.map((d, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === day} onClick={() => setDay(i)}
              className="group flex min-w-[52px] flex-col items-center gap-1">
              <span className={cn("relative grid size-[50px] place-items-center rounded-full border-[3px] text-[18px] font-extrabold transition duration-500 ease-[cubic-bezier(.3,1.6,.4,1)]",
                i === day ? "rotate-0 border-frost-hot bg-frost text-frost-ink shadow-press" : "border-line bg-paper group-hover:rotate-12")}>
                <span aria-hidden className={cn("absolute top-[3px] h-[7px] w-[3px] rounded-full", i === day ? "bg-frost-ink" : "bg-line-hot")} />
                {d.getDate()}
              </span>
              <span className={cn("text-[12px] font-extrabold", i === day ? "text-frost-text" : "text-plum-muted")}>{i === 0 ? "today" : d.toLocaleDateString("en", { weekday: "short" }).toLowerCase()}</span>
            </button>
          ))}
        </div>
        <div className="relative overflow-hidden rounded-[20px] border-2 border-line bg-[radial-gradient(ellipse_at_50%_120%,color-mix(in_srgb,var(--frost)_20%,transparent),transparent_60%)] bg-paper p-3">
          <span aria-hidden className="pointer-events-none absolute -left-1/4 top-0 h-full w-1/3 rotate-12 bg-gradient-to-r from-transparent via-white/[.05] to-transparent" />
          {now === null ? (
            <div className="h-32 rounded-2xl skeleton" />
          ) : slots.length ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-4">
              {slots.map((s) => {
                const aired = s.at * 1000 < now;
                return (
                  <li key={s.id}>
                    <Link href={`/anime/${s.id}`} className="group grid grid-cols-[62px_44px_1fr_auto] items-center gap-3 rounded-2xl py-2 pl-1 pr-2 transition hover:bg-cream-tint">
                      <span className={cn("text-center font-mono text-[12.5px] font-medium", aired ? "text-frost-text" : "text-plum-muted")}>
                        {new Date(s.at * 1000).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "")}
                      </span>
                      <Poster src={s.poster} color={s.color} className="h-[58px] w-[44px] rounded-[10px] transition group-hover:-rotate-6" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-[13.5px] font-extrabold leading-tight">{s.title}</span>
                        {!aired && <Countdown at={s.at} compact className="text-[11.5px] text-plum-muted" />}
                      </span>
                      <span className={cn("whitespace-nowrap font-hand text-[18px] leading-none", aired ? "text-frost-text" : "text-plum-muted")}>
                        {s.ep ? `ep ${s.ep}` : "new"}
                        <span className="block text-right text-[15px]">{aired ? "ready!" : "baking"}</span>
                      </span>
                    </Link>
                    <div aria-hidden className="rack opacity-50" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-8 text-center font-hand text-[22px] text-plum-muted">the oven is off on this day.</p>
          )}
        </div>
      </div>
    </section>
  );
}
