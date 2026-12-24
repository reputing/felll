"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { EmptyPlate } from "@/components/bake/empty";
import { PanelHead } from "@/components/bake/head";
import { Book } from "@/components/manga/book";
import { Button } from "@/components/ui/button";
import { sourceDetail, SOURCES, type SourceId, type SrcDetail } from "@/lib/manga-sources";

export function SourceDetail({ source, slug }: { source: SourceId; slug: string }) {
  const [m, setM] = useState<SrcDetail | null | "loading">("loading");
  useEffect(() => { sourceDetail(source, slug).then(setM).catch(() => setM(null)); }, [source, slug]);

  if (m === "loading") return <div className="h-64 animate-pulse rounded-shell bg-cream-card" />;
  if (!m) return <EmptyPlate title="couldn’t load this one">Give it a moment and try again.</EmptyPlate>;

  const first = m.chapters[0];
  return (
    <div className="flex flex-col gap-6">
      <Book cover={m.cover} title={m.title} line={[`${SOURCES[source].kind.toLowerCase()}`, m.status.toLowerCase()].filter(Boolean).join(" · ")}
        byline={`from ${SOURCES[source].name}`} description={m.description || undefined}>
        {first && (
          <Button size="lg" asChild className="font-extrabold">
            <Link href={`/read/${source}/${encodeURIComponent(m.slug)}/${encodeURIComponent(first.slug)}`}><Play className="size-4" fill="currentColor" />Start reading</Link>
          </Button>
        )}
      </Book>

      <section className="rounded-box border-1.5 border-line bg-cream-card p-5 sm:p-6">
        <PanelHead title="chapters" note={`${m.chapters.length} to read`} />
        {m.chapters.length === 0 ? (
          <p className="text-[13.5px] font-semibold text-plum-muted">No chapters available.</p>
        ) : (
          <ol className="scrollbar-none grid max-h-[560px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {m.chapters.map((c) => (
              <li key={c.slug}>
                <Link href={`/read/${source}/${encodeURIComponent(m.slug)}/${encodeURIComponent(c.slug)}`}
                  className="group grid grid-cols-[36px_1fr] items-center gap-3 rounded-2xl border-1.5 border-line-soft bg-paper p-2 pr-3 transition hover:border-frost-hot">
                  <span className="grid size-9 flex-none place-items-center rounded-lg bg-cream-tint font-mono text-[12.5px] text-frost-text">{c.number || "–"}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-extrabold">{c.title || `Chapter ${c.number || "?"}`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
