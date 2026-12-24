"use client";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Bake } from "@/components/bake/card";
import { hashOf } from "@/components/bake/shapes";
import { ShelfHead } from "@/components/shelf";
import { popularManga, type MangaCard } from "@/lib/manga";

interface Reading { manga_id: string; chapter_id: string; chapter_num: string; page: number; title: string; cover: string | null }

const CARD = "w-[132px] flex-none snap-start sm:w-[148px]";

function Row({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <ShelfHead title={title} eyebrow={eyebrow} href="/manga" more="All manga" />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-2 pt-3">{children}</div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}

/** "Keep reading": your resume points, with a way to take one off. Its own home section so it can sit near the top. */
export function MangaKeepReading() {
  const [reading, setReading] = useState<Reading[]>([]);
  const [tracked, setTracked] = useState<{ anilist_id: number; title: string; cover: string | null; progress: number }[]>([]);
  useEffect(() => {
    fetch("/api/manga-progress").then((r) => (r.ok ? r.json() : null)).then((d) => { setReading(d?.reading ?? []); setTracked(d?.tracked ?? []); }).catch(() => {});
  }, []);
  // AniList titles you haven't opened here yet; anything with a resume point above wins
  const seen = new Set(reading.map((r) => r.title.toLowerCase()));
  const extra = tracked.filter((t) => !seen.has(t.title.toLowerCase()));
  if (!reading.length && !extra.length) return null;
  const remove = (id: string) => {
    setReading((x) => x.filter((r) => r.manga_id !== id));
    fetch(`/api/manga-progress?mangaId=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  };
  return (
    <Row eyebrow="bookmarked for you" title="Keep reading">
      {reading.map((r) => (
        <Bake key={r.manga_id} href={`/manga/${r.manga_id}/${r.chapter_id}`} title={r.title} image={r.cover} seed={hashOf(r.manga_id)} tag={`ch. ${r.chapter_num || "?"} · p${r.page + 1}`} className={CARD}
          overlay={
            <button type="button" onClick={() => remove(r.manga_id)} aria-label={`Remove ${r.title}`} title="remove from keep reading"
              className="absolute right-1.5 top-7 z-10 grid size-9 place-items-center rounded-full bg-black/70 text-white opacity-0 transition hover:bg-black focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
              <X className="size-4" />
            </button>
          } />
      ))}
      {extra.map((t) => (
        <Bake key={`al${t.anilist_id}`} href={`/api/manga/resolve?title=${encodeURIComponent(t.title)}&ch=${t.progress}`} prefetch={false} title={t.title} image={t.cover} seed={t.anilist_id} tag={`ch. ${t.progress} · AniList`} className={CARD} />
      ))}
    </Row>
  );
}

export function MangaPopular() {
  const [pop, setPop] = useState<MangaCard[] | null>(null);
  useEffect(() => { popularManga(14).then(setPop).catch(() => setPop([])); }, []);
  if (pop !== null && pop.length === 0) return null;
  return (
    <Row eyebrow="something to read with that" title="Popular manga">
      {pop
        ? pop.map((m) => <Bake key={m.id} href={`/manga/${m.id}`} title={m.title} image={m.cover} seed={hashOf(m.id)} meta={[m.year, m.status].filter(Boolean).join(" · ")} className={CARD} />)
        : Array.from({ length: 8 }, (_, i) => <div key={i} className={`aspect-[2/3] rounded-[22px] skeleton ${CARD}`} />)}
    </Row>
  );
}
