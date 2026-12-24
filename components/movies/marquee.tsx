import Link from "next/link";
import { Play } from "lucide-react";
import type { MovieDetail } from "@/lib/tmdb";

// The featured title, the way a little cinema would put it up: a lit marquee over the screen, curtains drawing back, and a
// ticket torn off for it. (The bulbs and curtains hold still for visitors who ask for less motion.)

function Bulbs() {
  const box = { width: "calc(100% - 16px)", height: "calc(100% - 16px)" };
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
      <rect x="8" y="8" rx="16" className="bulbs-off" style={box} />
      <rect x="8" y="8" rx="16" className="bulbs-on" style={box} />
    </svg>
  );
}

export function Marquee({ hero }: { hero: MovieDetail }) {
  const meta = [hero.media === "tv" ? "Series" : "Film", hero.year, hero.runtime, hero.rating ? `★ ${hero.rating}` : null].filter(Boolean).join(" · ");
  return (
    <Link href={`/movies/${hero.slug}`} aria-label={`Watch ${hero.title}`} className="picture-house group relative block">
      <span className="marquee relative z-[2] mx-auto flex w-fit max-w-full items-center rounded-[22px] px-12 py-4">
        <Bulbs />
        <span className="font-display text-[clamp(25px,4vw,40px)] leading-none">now showing</span>
      </span>
      <span className="screen relative -mt-2 block h-[250px] overflow-hidden rounded-[20px] sm:h-[440px]">
        {hero.backdrop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hero.backdrop} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.03]" />
        )}
        <span aria-hidden className="curtain curtain-l" />
        <span aria-hidden className="curtain curtain-r" />
        <span aria-hidden className="valance" />
      </span>
      <span className="paper relative z-[2] mx-3 -mt-12 flex -rotate-1 flex-col gap-1.5 rounded-[18px] p-4 shadow-lift transition duration-300 group-hover:rotate-0 sm:absolute sm:bottom-6 sm:left-8 sm:m-0 sm:w-[min(430px,48%)] sm:p-5">
        <span className="flex items-center gap-2 font-hand text-[20px] leading-none text-[#a81f53]">admit one <span className="perforation flex-1" /></span>
        <span className="line-clamp-2 text-balance font-display text-[clamp(24px,3vw,34px)] leading-[1.04]">{hero.title}</span>
        <span className="text-[13px] font-extrabold text-[var(--ink-2)]">{meta}</span>
        {hero.overview && <span className="line-clamp-2 text-[13.5px] leading-relaxed text-[var(--ink-2)] sm:line-clamp-3">{hero.overview}</span>}
        <span className="mt-1.5 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-[#c4173f] px-6 text-[14px] font-extrabold text-white shadow-[0_4px_0_#8d0f2c] transition group-hover:-translate-y-0.5"><Play className="size-4" fill="currentColor" />Watch now</span>
      </span>
    </Link>
  );
}
