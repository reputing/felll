"use client";
import { X } from "lucide-react";
import { useState } from "react";
import { Cherry } from "@/components/bake/art";
import { cn } from "@/lib/utils";

const WORDS = ["", "Appalling", "Horrible", "Very bad", "Bad", "Average", "Fine", "Good", "Very good", "Great", "Masterpiece"];

/** Ten-point rating, counted in cherries: hover to preview, click to set, × to clear. */
export function CherryRating({ score, onRate, onClear, empty = "not rated yet", extra }: {
  score: number | null; onRate: (n: number) => void; onClear: () => void; empty?: string; extra?: React.ReactNode;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? score ?? 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="eyebrow">Your rating</span>
        <span className="font-hand text-[19px] leading-none text-frost-text">
          {shown ? `${shown}/10, ${WORDS[shown].toLowerCase()}` : empty}
          {extra && <span className="ml-2 text-plum-muted">{extra}</span>}
        </span>
      </div>
      <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(null)} role="radiogroup" aria-label="Rate out of 10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={score === n} aria-label={`${n} out of 10`}
            onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(null)}
            onClick={() => onRate(n)}
            className="grid h-9 flex-1 place-items-center rounded-lg transition hover:scale-110">
            <Cherry empty={n > shown} className={cn("size-[24px] transition-transform duration-200", n <= shown && "-translate-y-0.5")} />
          </button>
        ))}
        {score != null && (
          <button type="button" aria-label="Clear rating" onClick={onClear} className="ml-1 grid size-8 place-items-center rounded-full text-plum-muted hover:bg-cream-tint hover:text-frost-text">
            <X className="size-3.5" strokeWidth={2.8} />
          </button>
        )}
      </div>
    </div>
  );
}
