import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ShelfHead } from "@/components/shelf";
import { SOURCES } from "@/lib/manga-sources";

// The extra catalogues that live in their own sections (their own search/grid),
// separate from the SFW MangaDex browse above. The 18+ catalogue is gated behind
// the adult check on its own page, so the main manga page stays clean.
const EXTRAS = [
  // MangaDex's 18+ catalogue, as its own gated section rather than a toggle on
  // the main browse.
  { href: "/manga/18", name: "18+ manga", blurb: "Explicit manga & manhwa, read in-app. 18+ only.", adult: true },
  ...Object.values(SOURCES).filter((s) => !s.off).map((s) => ({ href: `/read/${s.id}`, name: s.name, blurb: s.blurb, adult: s.adult })),
];

export function MoreSources() {
  return (
    <section className="flex flex-col gap-3">
      <ShelfHead title="more to read" />
      <div className="grid gap-3 sm:grid-cols-2">
        {EXTRAS.map((s) => (
          <Link key={s.href} href={s.href}
            className="group flex items-center gap-3 rounded-box border-1.5 border-line bg-cream-card p-4 transition hover:border-frost-hot">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-extrabold">{s.name}</span>
                {s.adult && <span className="rounded-full bg-cream-blush px-2 py-0.5 text-[12px] font-extrabold text-frost-text">18+</span>}
              </div>
              <div className="truncate text-[12.5px] font-semibold text-plum-muted">{s.blurb}</div>
            </div>
            <ArrowRight className="size-4 flex-none text-plum-muted transition group-hover:translate-x-0.5 group-hover:text-frost-text" />
          </Link>
        ))}
      </div>
    </section>
  );
}
