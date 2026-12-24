import { Bake } from "@/components/bake/card";
import { hashOf } from "@/components/bake/shapes";
import { ShelfHead } from "@/components/shelf";
import type { MovieCard } from "@/lib/tmdb";
import type { ContinueItem } from "@/lib/movie-user";
import { KeepWatching } from "@/components/home/keep-watching";
import { movieKeep } from "@/lib/movie-resume";

// A shelf of films and series, the way the home page shelves anime.
export function Rail({ eyebrow, title, items, href }: { eyebrow?: string; title: string; items: (MovieCard & { note?: string })[]; href?: string }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <ShelfHead title={title} eyebrow={eyebrow} href={href} />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-2 pt-3">
          {items.map((m) => (
            <Bake key={m.slug} href={`/movies/${m.slug}`} title={m.title} image={m.poster} seed={hashOf(m.slug)} meta={m.note ?? [m.year, m.rating ? `★ ${m.rating}` : null].filter(Boolean).join(" · ")} tag={m.media === "tv" ? "series" : "film"} className="w-[136px] flex-none snap-start sm:w-[156px]" />
          ))}
        </div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}

/** "Continue watching" on the movies hub: the same card as the home page's Keep watching. */
export async function ContinueRail({ items, title = "Continue watching" }: { items: ContinueItem[]; title?: string }) {
  if (!items.length) return null;
  const cards = await movieKeep(items);
  if (!cards.length) return null;
  return <KeepWatching items={cards} title={title} eyebrow="Pick up where you left off" historyHref="/movies/history" />;
}
