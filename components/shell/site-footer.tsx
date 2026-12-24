import Link from "next/link";
import { rng } from "@/components/bake/shapes";

// The plate at the bottom of the cake, with the crumbs you left on it.
const LINKS = [
  { href: "/requests", label: "Requests" },
  { href: "/community", label: "Members" },
  { href: "/schedule", label: "Schedule" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

function Crumbs() {
  const r = rng(42);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 140">
      {Array.from({ length: 46 }, (_, i) => {
        const x = r() * 1600, y = 8 + r() * 124, s = 2 + r() * 6, a = r() * 360;
        return <path key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})`} d={`M${-s} 0L${(-s * 0.3).toFixed(1)} ${(-s * 0.8).toFixed(1)}L${s} ${(-s * 0.2).toFixed(1)}L${(s * 0.4).toFixed(1)} ${(s * 0.7).toFixed(1)}Z`} fill="var(--crust)" opacity={0.35 + r() * 0.4} />;
      })}
    </svg>
  );
}

const tag = "flex min-h-11 items-center rounded-2xl px-3.5 font-extrabold text-plum-body transition hover:-rotate-2 hover:bg-cream-blush hover:text-frost-deep";

export function SiteFooter() {
  return (
    <footer className="relative mt-16">
      <div className="scallop-top relative bg-plate pt-[9px]">
        <Crumbs />
        <div className="relative mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 pb-[calc(var(--dock-h)+env(safe-area-inset-bottom)+80px)] pt-6 text-[13.5px]">
          <span className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cupcake.png" alt="" width={36} height={36} className="size-9" />
            <span className="font-display text-[24px] leading-none text-frost-brand">cupcake<span className="text-[17px] text-plum-faint">.gg</span></span>
            <span className="font-bold text-plum-muted">a kuro place</span>
          </span>
          <nav aria-label="footer" className="flex flex-wrap items-center gap-0.5">
            {LINKS.map((l) => <Link key={l.href} href={l.href} className={tag}>{l.label}</Link>)}
            <a href="https://kuro.rip" className={tag}>kuro.rip</a>
            <a href="https://discord.gg/rQUvjEvdJZ" target="_blank" rel="noopener noreferrer" className="ml-1.5 flex min-h-11 items-center gap-2 rounded-full bg-ganache px-4 font-extrabold text-ganache-ink shadow-press transition hover:-rotate-2">
              <svg aria-hidden viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.3.5a14.6 14.6 0 0 1 4.3 1.3 16.6 16.6 0 0 0-14.9 0A14.6 14.6 0 0 1 8.9 3.5L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9 .1 13.4.3 17.8a19.9 19.9 0 0 0 6 3l.8-1.2a12.8 12.8 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12 0l.5.4a12.8 12.8 0 0 1-2 1l.8 1.2a19.9 19.9 0 0 0 6-3c.4-5.1-.5-9.5-2.6-13.4ZM8.4 15.3c-1.2 0-2.1-1.1-2.1-2.4S7.2 10.5 8.4 10.5s2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Zm7.2 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Z" /></svg>
              Discord
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
