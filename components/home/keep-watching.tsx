"use client";
import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";
import { ShelfHead } from "@/components/shelf";
import { Poster } from "@/components/poster";
import { biteMask } from "@/components/bake/shapes";
import { cn, clock } from "@/lib/utils";

import type { KWItem } from "@/lib/keep-watching";

/** "Keep watching": what you were in the middle of, each with as big a bite out of it as you've watched. The home page feeds
 *  it anime and films and series together; the movies hub feeds it films and series only. */
export function KeepWatching({ items, title = "Keep watching", historyHref = "/box/history", eyebrow = "half eaten, still good" }: { items: KWItem[]; title?: string; historyHref?: string; eyebrow?: string }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const shown = items.filter((r) => !gone.has(r.key));
  if (!shown.length) return null;
  // take one off the rail (dropped it, or just done with it); its list status is untouched
  const remove = (r: KWItem) => {
    setGone((g) => new Set(g).add(r.key));
    fetch(r.removeUrl, { method: "DELETE" }).catch(() => setGone((g) => { const n = new Set(g); n.delete(r.key); return n; }));
  };
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <ShelfHead title={title} eyebrow={eyebrow} href={historyHref} more="History" />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-3 pt-3">
          {shown.map((r, i) => {
            const pct = r.duration ? Math.min(100, (r.position / r.duration) * 100) : 0;
            const bitten = pct > 6;
            const mask = (inset: number) => bitten ? { WebkitMaskImage: biteMask(pct / 100, inset, 160, 90), maskImage: biteMask(pct / 100, inset, 160, 90), WebkitMaskSize: "100% 100%", maskSize: "100% 100%" } : undefined;
            return (
              <div key={r.key} className={cn("group/kw relative w-[256px] flex-none snap-start transition-transform duration-300 hover:rotate-0", i % 2 ? "rotate-[.7deg]" : "-rotate-[.7deg]")}>
                <Link href={r.href} className="block rounded-[22px]">
                  <span className="relative block aspect-video">
                    {bitten && <span aria-hidden className="crumb absolute inset-0 rounded-[20px] bg-crust" style={mask(3.4)} />}
                    <span className="absolute inset-0 overflow-hidden rounded-[20px]" style={mask(0)}>
                      <Poster src={r.image} className="absolute inset-0 [&>img]:object-[center_25%] [&>img]:transition-transform [&>img]:duration-500 group-hover/kw:[&>img]:scale-105" />
                    </span>
                    <span className="paper absolute -bottom-2 left-2 rotate-[-3deg] rounded-md px-2 py-0.5 font-hand text-[18px] leading-tight shadow-[0_4px_8px_-3px_rgb(0_0_0/.55)]">{r.badge}</span>
                    {r.duration > 0 && <span className="absolute bottom-2 right-2 rounded-lg bg-black/75 px-2 py-0.5 font-mono text-[11.5px] text-white">{clock(r.position)} / {clock(r.duration)}</span>}
                  </span>
                  <span aria-hidden={!pct} role={pct ? "progressbar" : undefined} aria-label={pct ? `${Math.round(pct)}% watched` : undefined} aria-valuenow={pct ? Math.round(pct) : undefined} aria-valuemin={pct ? 0 : undefined} aria-valuemax={pct ? 100 : undefined}
                    className={cn("mx-2 mt-3.5 block h-[7px] overflow-hidden rounded-full bg-cream-tint", !pct && "invisible")}>
                    <span className="block h-full rounded-full bg-frost shadow-press" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="mt-1.5 block px-1.5">
                    <span className="block truncate text-[14.5px] font-extrabold leading-tight">{r.title}</span>
                    {r.sub && <span className="block truncate text-[12.5px] font-bold text-plum-muted">{r.sub}</span>}
                  </span>
                </Link>
                <button type="button" onClick={() => remove(r)} aria-label={`Remove ${r.title} from keep watching`} title="remove from keep watching"
                  className="absolute left-2 top-2 grid size-9 place-items-center rounded-full bg-black/70 text-white opacity-0 transition hover:bg-black focus-visible:opacity-100 group-hover/kw:opacity-100 max-sm:opacity-100">
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}
