"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { Book } from "@/components/manga/book";
import { Button } from "@/components/ui/button";
import { Comments } from "@/components/comments/comments";
import { MangaSaveButton } from "@/components/manga/save-button";
import { AddToCollection } from "@/components/collections/add-button";
import { cachedChapters, getChapterThumb, getChapters, getManga, langName, mangaStatusLabel, type Chapter, type MangaFull } from "@/lib/manga";
import { EmptyPlate } from "@/components/bake/empty";
import { PanelHead } from "@/components/bake/head";

export function MangaDetail({ id }: { id: string }) {
  const [m, setM] = useState<MangaFull | null | "loading">("loading");
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [resume, setResume] = useState<{ chapter_id: string; chapter_num: string; page: number } | null>(null);
  const [lang, setLang] = useState("en");
  // /manga/<id>?ch=N comes from an AniList-tracked title: you've read up to chapter N elsewhere
  const [tracked, setTracked] = useState<number | null>(null);
  useEffect(() => { try { const v = Number(new URLSearchParams(window.location.search).get("ch")); if (v > 0) setTracked(v); } catch { /* */ } }, []);

  // the reader shares this preference, so picking a language here sticks
  useEffect(() => { try { const s = localStorage.getItem("manga:lang"); if (s) setLang(s); } catch { /* */ } }, []);
  const pickLang = (l: string) => { setLang(l); try { localStorage.setItem("manga:lang", l); } catch { /* */ } };

  useEffect(() => {
    getManga(id).then((x) => setM(x)).catch(() => setM(null));
    fetch(`/api/manga-progress?mangaId=${id}`).then((r) => (r.ok ? r.json() : null)).then((d) => setResume(d?.progress ?? null)).catch(() => {});
  }, [id]);
  useEffect(() => {
    // Paint the last-known list instantly (localStorage), then revalidate.
    const cached = cachedChapters(id, lang);
    setChapters(cached);
    getChapters(id, lang).then(setChapters).catch(() => setChapters((prev) => prev ?? []));
  }, [id, lang]);

  if (m === "loading") return <div className="h-64 animate-pulse rounded-shell bg-cream-card" />;
  if (!m) return <EmptyPlate title="couldn’t load this one">Give it a moment and try again.</EmptyPlate>;

  const first = chapters?.[0];
  const resumeCh = resume && chapters?.find((c) => c.id === resume.chapter_id);
  const trackedCh = !resumeCh && tracked != null ? chapters?.find((c) => Number(c.chapter) === tracked + 1) ?? chapters?.find((c) => Number(c.chapter) === tracked) : undefined;
  const extFirst = first?.external ?? null;
  // The language actually being shown (chapters may fall back if the picked one
  // isn't hosted here). English first in the picker.
  const activeLang = first?.lang ?? lang;
  // English is always offered (it may come from the second source even when
  // MangaDex lists no English for the title), plus every MangaDex language.
  const langs = [...new Set(["en", activeLang, ...(m.languages ?? [])])].sort((a, b) => (a === "en" ? -1 : b === "en" ? 1 : langName(a).localeCompare(langName(b))));

  return (
    <div className="flex flex-col gap-6">
      <Book cover={m.cover} title={m.title} line={`a manga${m.year ? `, ${m.year}` : ""} · ${mangaStatusLabel(m.status).toLowerCase()}`}
        byline={[m.altTitle, m.author ? `written by ${m.author}` : null].filter(Boolean).join(" · ") || undefined}
        tags={m.tags.slice(0, 6)} description={m.description} note="read it right here on cupcake">
        {resumeCh ? (
          <Button size="lg" asChild className="font-extrabold">
            <Link href={`/manga/${id}/${resume!.chapter_id}`}><Play className="size-4" fill="currentColor" />Continue · Ch. {resume!.chapter_num || resumeCh.chapter}</Link>
          </Button>
        ) : trackedCh ? (
          <Button size="lg" asChild className="font-extrabold">
            <Link href={`/manga/${id}/${trackedCh.id}`}><Play className="size-4" fill="currentColor" />Continue · Ch. {trackedCh.chapter}</Link>
          </Button>
        ) : extFirst ? (
          <Button size="lg" asChild className="font-extrabold">
            <a href={extFirst} target="_blank" rel="noreferrer"><Play className="size-4" fill="currentColor" />Read on official site</a>
          </Button>
        ) : first ? (
          <Button size="lg" asChild className="font-extrabold">
            <Link href={`/manga/${id}/${first.id}`}><Play className="size-4" fill="currentColor" />Start reading</Link>
          </Button>
        ) : null}
        <MangaSaveButton manga={m} />
        <AddToCollection kind="manga" refId={m.id} title={m.title} cover={m.cover} className="h-12 rounded-full" />
      </Book>

      <section className="rounded-box border-1.5 border-line bg-cream-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <PanelHead title="chapters" note={chapters ? `${chapters.length} to read` : "fetching them"} className="mb-0" />
          {langs.length > 1 && (
            <select value={activeLang} onChange={(e) => pickLang(e.target.value)} aria-label="Chapter language"
              className="ml-auto h-11 rounded-full border-1.5 border-line bg-paper px-4 text-[13.5px] font-extrabold text-plum outline-none focus:border-frost-hot">
              {langs.map((l) => <option key={l} value={l}>{langName(l)}</option>)}
            </select>
          )}
        </div>
        {chapters === null ? (
          <div className="flex flex-col gap-1.5">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-paper" />)}</div>
        ) : chapters.length === 0 ? (
          <p className="text-[13.5px] font-semibold text-plum-muted">No chapters available for this title yet.</p>
        ) : (
          <ol className="scrollbar-none grid max-h-[560px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {chapters.map((c) => {
              const read = resume?.chapter_id === c.id;
              const inner = (
                <>
                  <ChapterThumb c={c} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-extrabold">{c.title || `Chapter ${c.chapter || "?"}`}</span>
                    <span className="block truncate text-[11.5px] font-semibold text-plum-muted">{c.external ? "Official release ↗" : c.pages ? `${c.pages} pages${c.group ? ` · ${c.group}` : ""}` : c.group || "Read"}</span>
                  </span>
                  {read && <span className="ml-auto font-hand text-[18px] leading-none text-frost-text">you&apos;re here</span>}
                </>
              );
              return (
                <li key={c.id}>
                  {c.external
                    ? <a href={c.external} target="_blank" rel="noreferrer" className={cnc(read)}>{inner}</a>
                    : <Link href={`/manga/${id}/${c.id}`} className={cnc(read)}>{inner}</Link>}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <Comments api="/api/manga/comments" scope={{ mangaId: m.id }} title={m.title} image={m.cover} heading={`${m.title} talk`} />
    </div>
  );
}

// The little square at the start of a chapter row. Lazily loads the chapter's
// first page as a thumbnail once the row scrolls near view (so a 280-chapter
// list doesn't fetch everything at once), with the chapter number laid over it.
// Falls back to just the number — or "–" when a chapter has none — while the
// thumb loads, if it fails, or for external "official release" chapters.
function ChapterThumb({ c }: { c: Chapter }) {
  const [src, setSrc] = useState<string | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (c.external) return; // external chapters have no readable pages to thumbnail
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) {
        io.disconnect();
        getChapterThumb(c.id).then((u) => { if (u) setSrc(u); }).catch(() => {});
      }
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [c.id, c.external]);
  return (
    <span ref={ref} className="relative grid size-9 flex-none place-items-center overflow-hidden rounded-lg bg-cream-tint font-mono text-[12.5px] text-frost-text">
      {src && <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setSrc(null)} className="absolute inset-0 size-full object-cover" />}
      {c.chapter ? (
        <span className={src ? "relative rounded bg-black/55 px-1 text-[10px] font-bold text-white" : "relative"}>{c.chapter}</span>
      ) : (
        !src && <span className="relative">–</span>
      )}
    </span>
  );
}

const cnc = (read: boolean) =>
  `group grid grid-cols-[36px_1fr_auto] items-center gap-3 rounded-2xl border-1.5 p-2 pr-3 transition hover:border-frost-hot ${read ? "border-frost-hot bg-cream-blush" : "border-line-soft bg-paper"}`;
