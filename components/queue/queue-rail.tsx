"use client";
import { X } from "lucide-react";
import { Bake } from "@/components/bake/card";
import { ShelfHead } from "@/components/shelf";
import { removeFromQueue, useQueue } from "@/lib/queue";

// Your "watch next" queue, as a rail on the home page. Hidden when empty.
export function QueueRail() {
  const q = useQueue();
  if (!q.length) return null;
  return (
    <section aria-label="your queue" className="flex flex-col gap-3">
      <ShelfHead title="Your queue" eyebrow={`${q.length} waiting in line`} />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-2 pt-3">
          {q.map((it, i) => (
            <Bake key={it.id} href={`/anime/${it.id}`} title={it.title} image={it.image} seed={it.id} tag={i === 0 ? "next up" : `no. ${i + 1}`}
              className="w-[136px] flex-none snap-start sm:w-[152px]"
              overlay={
                <button type="button" onClick={() => removeFromQueue(it.id)} aria-label={`Remove ${it.title}`} className="absolute right-1.5 top-7 z-10 grid size-9 place-items-center rounded-full bg-black/70 text-white opacity-0 transition hover:bg-black focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                  <X className="size-4" />
                </button>
              } />
          ))}
        </div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}
