import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SeasonName } from "@/lib/jikan";
import { rng } from "@/components/bake/shapes";
import { cn } from "@/lib/utils";

// The season's chalkboard sign, with that season drifting past it: petals in spring, melon in summer, leaves in autumn, snow
// in winter. (Still for visitors who ask for less motion.)

const BITS: Record<SeasonName | "upcoming", { d: string; fills: string[]; stroke?: boolean; vein?: string }> = {
  spring: { d: "M12 21C5 17 4 9 8 4l4 3.2L16 4c4 5 3 13-4 17z", fills: ["#ffc1d6", "#ff9dbd", "#fff0f5"] },
  summer: { d: "M2 9h20a10 10 0 0 1-20 0zm4 2.4a1.2 1.6 0 1 0 .1 0zm6 2a1.2 1.6 0 1 0 .1 0zm6-2a1.2 1.6 0 1 0 .1 0z", fills: ["#ff6b81", "#7fd6a6", "#ffd36e"] },
  fall: { d: "M12 2c7 3.500 9 11.500 .700 17.300L12.600 22.500h-1.200l-.100-3.200C3 13.500 5 5.500 12 2z", vein: "M12 5v16M12 10l-3.600-2.400M12 10l3.600-2.400M12 14.500l-4-2.400M12 14.500l4-2.400", fills: ["#f2a03a", "#e8693c", "#d9465b"] },
  winter: { d: "M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5", fills: ["#d9f0ff", "#ffffff", "#b9dcff"], stroke: true },
  upcoming: { d: "M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z", fills: ["#ffd36e", "#ff9dbd", "#8fe0c0"] },
};

function Falling({ season }: { season: SeasonName | "upcoming" }) {
  const r = rng(season.length * 97 + season.charCodeAt(0)), b = BITS[season];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 16 }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className="season-bit absolute -top-6" style={{ left: `${(i * 6.4 + r() * 5).toFixed(1)}%`, width: `${(13 + r() * 13).toFixed(0)}px`, animationDelay: `${(-r() * 11).toFixed(1)}s`, animationDuration: `${(8 + r() * 7).toFixed(1)}s`, opacity: 0.35 + r() * 0.4 }}>
          {b.stroke
            ? <path d={b.d} stroke={b.fills[i % 3]} strokeWidth="1.8" fill="none" strokeLinecap="round" />
            : <path d={b.d} fill={b.fills[i % 3]} fillRule="evenodd" />}
          {b.vein && <path d={b.vein} stroke="rgb(70 25 20 / .45)" strokeWidth="1.2" fill="none" strokeLinecap="round" />}
        </svg>
      ))}
    </div>
  );
}

export function SeasonSign({ season, eyebrow, title, note, prev, next, tabs }: {
  season: SeasonName | "upcoming"; eyebrow: string; title: string; note: string;
  prev?: { href: string; label: string }; next?: { href: string; label: string };
  tabs: { label: string; href: string; on: boolean }[];
}) {
  return (
    <section className="chalkboard relative overflow-hidden rounded-[26px] px-5 pb-5 pt-6 text-[#fbf1e4] sm:px-9 sm:pt-8">
      <Falling season={season} />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="font-hand text-[22px] leading-none text-[#ffc7da]">{eyebrow}</p>
          <h1 className="mt-2 font-display text-[clamp(42px,6.4vw,84px)] leading-[.92] [text-shadow:0_4px_0_rgb(0_0_0/.25)]">{title}</h1>
          <p className="mt-3 max-w-[52ch] text-[14.5px] font-semibold text-[#fbf1e4]/80">{note}</p>
        </div>
        {(prev || next) && (
          <div className="flex flex-wrap items-center gap-2">
            {prev && <Link href={prev.href} className="flex h-11 items-center gap-1 rounded-full border-2 border-dashed border-[#fbf1e4]/35 px-4 text-[13.5px] font-extrabold hover:border-[#ffc7da]"><ChevronLeft className="size-4" />{prev.label}</Link>}
            {next && <Link href={next.href} className="flex h-11 items-center gap-1 rounded-full border-2 border-dashed border-[#fbf1e4]/35 px-4 text-[13.5px] font-extrabold hover:border-[#ffc7da]">{next.label}<ChevronRight className="size-4" /></Link>}
          </div>
        )}
      </div>
      <nav aria-label="seasons" className="relative mt-6 flex flex-wrap gap-2">
        {tabs.map((t, i) => (
          <Link key={t.label} href={t.href} aria-current={t.on ? "page" : undefined}
            className={cn("paper flex min-h-11 items-center rounded-md px-4 text-[13.5px] font-extrabold shadow-[0_6px_10px_-6px_rgb(0_0_0/.8)] transition hover:-translate-y-0.5", t.on && "paper-pink")}
            style={{ rotate: `${[-1.6, 1.1, -0.8][i % 3]}deg` }}>{t.on ? "★ " : ""}{t.label}</Link>
        ))}
      </nav>
    </section>
  );
}
