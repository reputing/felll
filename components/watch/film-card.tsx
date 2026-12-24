import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Poster } from "@/components/poster";
import type { AnimeFull } from "@/lib/jikan";

/** Beside a film there's no episode list to show: its box, the facts, and the rest of its story. */
export function FilmCard({ a }: { a: AnimeFull }) {
  const facts = [["out in", a.year ? String(a.year) : null], ["runs", a.duration || null], ["MAL score", a.score !== "–" ? a.score : null], ["made by", a.studios.join(", ") || null]].filter((f): f is [string, string] => !!f[1]);
  const related = a.relations.flatMap((r) => r.entries.filter((e) => e.type === "anime").map((e) => ({ ...e, relation: r.relation }))).slice(0, 8);
  return (
    <aside className="watch-side flex flex-col gap-4 lg:sticky lg:top-[100px] lg:self-start">
      <div className="paper relative -rotate-[.6deg] rounded-[18px] p-4 shadow-lift">
        <span aria-hidden className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />
        <Link href={`/anime/${a.id}`} className="block">
          <Poster src={a.poster} color={a.color} className="aspect-[2/3] w-full rounded-xl" />
        </Link>
        <dl className="mt-3 flex flex-col gap-1.5">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-2">
              <dt className="flex-none font-hand text-[18px] leading-none text-[var(--ink-2)]">{k}</dt>
              <span aria-hidden className="min-w-3 flex-1 -translate-y-[3px] border-b-2 border-dotted border-current opacity-25" />
              <dd className="max-w-[65%] text-right text-[13.5px] font-extrabold">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href={`/anime/${a.id}`} className="mt-3 flex min-h-11 items-center justify-center gap-1 rounded-full border-2 border-dashed border-[#c4173f] text-[14px] font-extrabold text-[#a81f53] hover:bg-[#c4173f]/10">
          All about this film <ChevronRight className="size-4" />
        </Link>
      </div>
      {related.length > 0 && (
        <div className="rounded-box border-1.5 border-line bg-cream-card p-4">
          <h2 className="font-display text-[22px] leading-none">more of this story</h2>
          <ul className="mt-2 flex flex-col">
            {related.map((r) => (
              <li key={r.relation + r.id}>
                <Link href={`/anime/${r.id}`} className="block rounded-xl px-2 py-1.5 hover:bg-cream-tint">
                  <span className="block font-hand text-[16px] leading-none text-plum-muted">{r.relation.toLowerCase()}</span>
                  <span className="text-[13.5px] font-extrabold">{r.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
