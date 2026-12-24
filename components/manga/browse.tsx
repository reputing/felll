"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Bake } from "@/components/bake/card";
import { hashOf } from "@/components/bake/shapes";
import { ShelfHead } from "@/components/shelf";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adultMangaCount, browseManga, getMangaTags, mangaStatusLabel, type BrowseParams, type MangaCard, type MangaTag } from "@/lib/manga";
import { cn } from "@/lib/utils";
import { EmptyPlate } from "@/components/bake/empty";

interface Reading { manga_id: string; chapter_id: string; chapter_num: string; page: number; title: string; cover: string | null }
const LIMIT = 36;
const YEARS = Array.from({ length: new Date().getUTCFullYear() - 1969 }, (_, i) => new Date().getUTCFullYear() - i);

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-3.5 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]";

function Card({ m }: { m: MangaCard }) {
  return <Bake href={`/manga/${m.id}`} title={m.title} image={m.cover} seed={hashOf(m.id)} meta={[m.year, mangaStatusLabel(m.status).toLowerCase()].filter(Boolean).join(" · ")} />;
}

export function MangaBrowse({ adult = false }: { adult?: boolean }) {
  const [q, setQ] = useState("");
  // /manga?q=… opens with that search (the anime page links here for "read the manga")
  useEffect(() => { try { const v = new URLSearchParams(window.location.search).get("q"); if (v) setQ(v.slice(0, 80)); } catch { /* */ } }, []);
  const [f, setF] = useState<Omit<BrowseParams, "q" | "limit" | "offset" | "adult">>({});
  // The 18+ (pornographic) catalogue is its own gated section (/manga/18): this
  // browse shows it when `adult` is set, with the total count. The main /manga
  // page passes nothing, so it stays SFW with no 18+ anything on it.
  const [adultCount, setAdultCount] = useState<number | null>(null);
  useEffect(() => { if (adult) adultMangaCount().then(setAdultCount).catch(() => {}); }, [adult]);
  const [items, setItems] = useState<MangaCard[] | null>(null);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [tags, setTags] = useState<MangaTag[]>([]);
  const [reading, setReading] = useState<Reading[]>([]);
  const offset = useRef(0);
  const qTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reqId = useRef(0);

  useEffect(() => { getMangaTags().then(setTags).catch(() => {}); fetch("/api/manga-progress").then((r) => (r.ok ? r.json() : null)).then((d) => setReading(d?.reading ?? [])).catch(() => {}); }, []);

  const load = useCallback(async (params: BrowseParams, append: boolean) => {
    const id = ++reqId.current;
    if (!append) setItems(null);
    try {
      const { items: got, total: t } = await browseManga({ ...params, limit: LIMIT, offset: append ? offset.current : 0 });
      if (id !== reqId.current) return; // a newer query won
      offset.current = (append ? offset.current : 0) + got.length;
      setTotal(t);
      // MangaDex's popularity ordering can repeat a title across pages; dedupe on
      // append so we don't render duplicate cards (React key collisions).
      setItems((prev) => {
        if (!append || !prev) return got;
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...got.filter((x) => !seen.has(x.id))];
      });
    } catch {
      if (id === reqId.current) setItems((prev) => (append ? prev : []));
    }
  }, []);

  // refetch on filter change (q debounced)
  useEffect(() => {
    clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => load({ q, ...f, adult }, false), q.trim() ? 350 : 0);
    return () => clearTimeout(qTimer.current);
  }, [q, f, adult, load]);

  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));
  const active = Object.values(f).filter(Boolean).length + (q.trim() ? 1 : 0);

  const pick = (key: keyof typeof f, placeholder: string, opts: { value: string; label: string }[]) => (
    <Select value={f[key] ?? "any"} onValueChange={(v) => set({ [key]: v === "any" ? undefined : v })}>
      <SelectTrigger aria-label={placeholder} className={cn(f[key] && "border-frost-hot bg-cream-blush text-frost-deep")}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent className="max-h-[320px] overflow-y-auto">
        <SelectItem value="any">{placeholder}: any</SelectItem>
        {opts.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-plum-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search every manga…" aria-label="Search manga"
          className="h-14 w-full rounded-full border-1.5 border-line bg-cream-card pl-14 pr-14 text-[16px] font-semibold outline-none transition focus:border-frost-hot focus:shadow-halo" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="ml-1 size-4 text-plum-muted" />
        {pick("tag", "Genre", tags.map((t) => ({ value: t.id, label: t.name })))}
        {pick("status", "Status", [["ongoing", "Ongoing"], ["completed", "Completed"], ["hiatus", "Hiatus"], ["cancelled", "Cancelled"]].map(([value, label]) => ({ value, label })))}
        {pick("demographic", "Demographic", [["shounen", "Shounen"], ["shoujo", "Shoujo"], ["seinen", "Seinen"], ["josei", "Josei"]].map(([value, label]) => ({ value, label })))}
        {pick("year", "Year", YEARS.map((y) => ({ value: String(y), label: String(y) })))}
        <span className="flex-1" />
        {pick("order", "Sort", [["popular", "Most popular"], ["rating", "Top rated"], ["latest", "Latest"], ["newest", "Newest"], ["title", "A–Z"]].map(([value, label]) => ({ value, label })))}
        {active > 0 && (
          <button type="button" onClick={() => { setQ(""); setF({}); }} className="flex h-[42px] items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-plum-muted hover:text-frost-text">
            <X className="size-3.5" strokeWidth={2.8} /> Clear {active}
          </button>
        )}
      </div>

      {!q && active === 0 && reading.length > 0 && (
        <section className="flex flex-col gap-3">
          <ShelfHead title="continue reading" eyebrow="where you left your bookmark" />
          <div className="scrollbar-none -mx-1 flex gap-4 overflow-x-auto px-1.5 pb-2 pt-3">
            {reading.map((r) => (
              <Bake key={r.manga_id} href={`/manga/${r.manga_id}/${r.chapter_id}`} title={r.title} image={r.cover} seed={hashOf(r.manga_id)}
                meta={`ch. ${r.chapter_num || "?"} · page ${r.page + 1}`} className="w-[136px] flex-none sm:w-[162px]" />
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <ShelfHead title={q.trim() || active ? "results" : "popular now"}
          eyebrow={[items ? `${items.length.toLocaleString()} of ${total.toLocaleString()}` : "fetching them", adult && adultCount != null ? `${adultCount.toLocaleString()} 18+` : null].filter(Boolean).join(" · ")} />
        {items === null ? (
          <div className={GRID}>
            {Array.from({ length: 12 }).map((_, i) => <div key={i} className="aspect-[2/3] animate-pulse rounded-[22px] bg-cream-card" />)}
          </div>
        ) : items.length ? (
          <>
            <div className={GRID}>{items.map((m) => <Card key={m.id} m={m} />)}</div>
            {items.length < total && (
              <button type="button" disabled={more}
                onClick={async () => { setMore(true); await load({ q, ...f, adult }, true); setMore(false); }}
                className="mx-auto mt-3 flex h-12 items-center gap-2 rounded-full border-1.5 border-line bg-cream-card px-6 text-[14px] font-extrabold text-frost-text hover:border-frost-hot disabled:opacity-60">
                {more ? "Loading…" : `Load more · ${(total - items.length).toLocaleString()} left`}
              </button>
            )}
          </>
        ) : (
          <EmptyPlate title="nothing matches that">Loosen a filter?</EmptyPlate>
        )}
      </section>
    </div>
  );
}
