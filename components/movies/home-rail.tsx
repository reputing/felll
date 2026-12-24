import { Bake } from "@/components/bake/card";
import { hashOf } from "@/components/bake/shapes";
import { ShelfHead } from "@/components/shelf";
import { tmdbTrending } from "@/lib/tmdb";
import { continueWatching } from "@/lib/movie-user";
import { ContinueRail } from "@/components/movies/rail";

/** Films and series the member is part-way through, for the home page. Nothing when there are none. */
export async function MoviesContinue({ userId }: { userId: string }) {
  const items = await continueWatching(userId, 12);
  return <ContinueRail items={items} title="Keep watching: films & series" />;
}

// A broad "beyond anime" rail for the home page. Hidden when TMDB isn't
// configured (tmdbTrending returns []).
export async function MoviesHomeRail() {
  const items = await tmdbTrending(16).catch(() => []);
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <ShelfHead title="Films & series" eyebrow="for when you fancy something else" href="/movies" more="All movies" />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-2 pt-3">
          {items.map((m) => (
            <Bake key={m.slug} href={`/movies/${m.slug}`} title={m.title} image={m.poster} seed={hashOf(m.slug)} meta={[m.year, m.rating ? `★ ${m.rating}` : null].filter(Boolean).join(" · ")} tag={m.media === "tv" ? "series" : "film"} className="w-[132px] flex-none snap-start sm:w-[148px]" />
          ))}
        </div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}
