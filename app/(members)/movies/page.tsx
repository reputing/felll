import Link from "next/link";
import { Clock3, Library } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { movieCatalog, movieDetail } from "@/lib/tmdb";
import { continueWatching } from "@/lib/movie-user";
import { PageHead } from "@/components/page-head";
import { CATALOG } from "@/lib/catalog-size";
import { Button } from "@/components/ui/button";
import { MovieBrowse } from "@/components/movies/browse";
import { ContinueRail, Rail } from "@/components/movies/rail";
import { Marquee } from "@/components/movies/marquee";
import { ShelfHead } from "@/components/shelf";

export const metadata = { title: "Movies & Series" };

// The movies hub: a featured title, what you were in the middle of, shelves to browse, then the full filterable catalogue.
export default async function MoviesPage({ searchParams }: { searchParams: Promise<{ genre?: string; q?: string }> }) {
  const me = await requireMember("/movies");
  const sp = await searchParams;
  const browsing = !!(sp.genre || sp.q);
  const [films, shows, top, fresh, cont] = await Promise.all([
    movieCatalog({ type: "movie", sort: "popular" }),
    movieCatalog({ type: "tv", sort: "popular" }),
    movieCatalog({ type: "all", sort: "rating" }),
    movieCatalog({ type: "all", sort: "recent" }),
    continueWatching(me.id),
  ]);
  // the featured title rotates by the hour among the five most popular, so the page is not the same every visit
  const pool = [...films.items.slice(0, 3), ...shows.items.slice(0, 2)];
  const pick = pool.length ? pool[Math.floor(Date.now() / 3_600_000) % pool.length] : null;
  const hero = pick ? await movieDetail(pick.media, pick.id).catch(() => null) : null;

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-8 px-3 pb-14 pt-4 sm:px-5">
      <PageHead eyebrow="the picture house" title="films &amp; series" sub={`${CATALOG.all} films and series, from the blockbusters to the obscure.`}>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link href="/movies/list"><Library className="size-4" />My list</Link></Button>
          <Button variant="outline" asChild><Link href="/movies/history"><Clock3 className="size-4" />History</Link></Button>
        </div>
      </PageHead>

      {!browsing && hero && <Marquee hero={hero} />}

      {!browsing && <ContinueRail items={cont} />}
      {!browsing && (
        <>
          <Rail eyebrow="Right now" title="Popular films" items={films.items.slice(0, 20)} />
          <Rail eyebrow="Binge-worthy" title="Popular series" items={shows.items.slice(0, 20)} />
          <Rail eyebrow="Loved by critics" title="Top rated" items={top.items.slice(0, 20)} />
          <Rail eyebrow="Just out" title="New this year" items={fresh.items.slice(0, 20)} />
        </>
      )}

      <section className="flex flex-col gap-4" id="browse">
        <ShelfHead title={browsing ? "browse" : "the whole programme"} eyebrow={`${CATALOG.all} titles`} />
        <MovieBrowse initialGenre={sp.genre ?? ""} initialQuery={sp.q ?? ""} />
      </section>
    </div>
  );
}
