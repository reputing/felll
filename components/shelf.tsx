import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Bake } from "@/components/bake/card";

export interface ShelfItem { id: number; title: string; image: string | null; note?: string }

/** A heading written in the bakery's own letters, with a wave of icing under it. */
export function ShelfHead({ title, eyebrow, href, more = "See all" }: { title: React.ReactNode; eyebrow?: string; href?: string; more?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 className="font-display text-[clamp(24px,3vw,34px)] leading-none text-plum">{title}</h2>
        <div className="mt-1.5 flex items-center gap-3">
          <span aria-hidden className="piped-rule w-[60px] flex-none" />
          {eyebrow && <span className="truncate text-[13px] font-extrabold text-plum-muted">{eyebrow}</span>}
        </div>
      </div>
      {href && (
        <Link href={href} className="group flex min-h-11 flex-none items-center gap-1.5 rounded-full border-1.5 border-line bg-cream-card px-4 text-[13.5px] font-extrabold text-frost-text transition hover:border-frost-hot">
          {more} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** A sideways row of bakes cooling on a wire rack. */
export function Shelf({ title, eyebrow, items, href }: { title: string; eyebrow?: string; items: ShelfItem[]; href?: string }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <ShelfHead title={title} eyebrow={eyebrow} href={href} />
      <div className="relative">
        <div className="scrollbar-none -mx-1 flex snap-x scroll-pl-1 gap-4 overflow-x-auto px-1.5 pb-2 pt-3">
          {items.map((a) => (
            <Bake key={a.id} href={`/anime/${a.id}`} title={a.title} image={a.image} seed={a.id} meta={a.note}
              className="w-[136px] flex-none snap-start sm:w-[162px]" />
          ))}
        </div>
        <div aria-hidden className="rack -mt-1" />
      </div>
    </section>
  );
}

export function ShelfSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="h-8 w-56 rounded-full skeleton" />
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[2/3] w-[136px] flex-none rounded-[22px] skeleton sm:w-[162px]" />)}
      </div>
    </div>
  );
}
