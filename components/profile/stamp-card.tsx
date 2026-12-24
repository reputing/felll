import Link from "next/link";
import { BadgeIcon } from "@/components/badge-icon";
import type { computeBadges } from "@/lib/badges";
import { cn } from "@/lib/utils";

/** Badges as a café stamp card: inked when earned, a dotted circle still waiting when not. */
export function StampCard({ badges, self }: { badges: ReturnType<typeof computeBadges>; self: boolean }) {
  const earned = badges.filter((b) => b.earned).length;
  return (
    <section aria-label="Badges" className="paper rounded-[22px] p-5 shadow-lift sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[28px] leading-none">stamp card</h2>
          <p className="mt-1 font-hand text-[19px] leading-tight text-[var(--ink-2)]">{earned} of {badges.length} badges collected</p>
        </div>
        {self && <Link href="/wrapped" className="flex min-h-11 items-center rounded-full border-2 border-dashed border-[#c4173f]/60 px-4 text-[13.5px] font-extrabold text-[#a81f53] hover:border-solid hover:border-[#c4173f]">your wrapped</Link>}
      </div>
      <span className="perforation my-4 block" />
      <ol className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 xl:grid-cols-6">
        {badges.map((b, i) => (
          <li key={b.key} title={b.earned ? b.desc : `Locked · ${b.desc}`} className="flex flex-col items-center gap-1.5 text-center">
            {b.earned ? (
              <span className="stamp size-[72px]" style={{ rotate: `${13 + ((i * 37) % 19) - 9}deg` }}><BadgeIcon badge={b.key} className="size-8" /></span>
            ) : (
              <span className="grid size-[72px] place-items-center rounded-full border-2 border-dashed border-[rgb(75_34_53/.28)] text-[rgb(75_34_53/.32)]"><BadgeIcon badge={b.key} className="size-7" /></span>
            )}
            <span className={cn("text-[13px] font-extrabold leading-tight", !b.earned && "text-[var(--ink-2)]")}>{b.label}</span>
            <span className="text-[11.5px] font-semibold leading-tight text-[var(--ink-2)]">{b.desc}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
