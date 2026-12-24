import Link from "next/link";
import { Poster } from "@/components/poster";
import { cn } from "@/lib/utils";
import { biteMask, dripPath, dripSpecs, flavourOf, glossPath } from "./shapes";
import { Cherry } from "./art";

// Every show on the site is a bake: a poster with its own flavour of icing dripped over the top, standing in a pleated liner
// that carries its name. A show you're part way through has a bite out of it, bigger the further you are.

const CAP_W = 300, CAP_BASE = 7;

export function FrostCap({ seed, className }: { seed: number; className?: string }) {
  const drips = dripSpecs(seed + 11, CAP_W, { min: 5, max: 19, every: 20 });
  const color = flavourOf(seed);
  return (
    <svg aria-hidden className={cn("bake-drip block h-[32px] w-full", className)} viewBox={`0 0 ${CAP_W} 32`} preserveAspectRatio="xMidYMin slice">
      <path d={dripPath(CAP_W, CAP_BASE + 2.4, drips)} fill="#000" opacity=".22" />
      <path d={dripPath(CAP_W, CAP_BASE, drips)} fill={color} />
      <path d={glossPath(CAP_BASE, drips)} stroke="#fff" strokeOpacity=".65" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export interface BakeProps {
  href?: string;
  /** false for links that do work when visited (api routes) */
  prefetch?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  title: string;
  image: string | null | undefined;
  seed: number;
  color?: string;
  meta?: React.ReactNode;
  /** how much of it has been eaten, 0..1 */
  bite?: number;
  cherry?: boolean;
  rank?: number;
  tag?: React.ReactNode;
  /** controls that sit on the art, outside the link */
  overlay?: React.ReactNode;
  eager?: boolean;
  className?: string;
}

export function Bake({ href, prefetch, onClick, ariaLabel, title, image, seed, color, meta, bite = 0, cherry, rank, tag, overlay, eager, className }: BakeProps) {
  const eaten = bite > 0.02;
  const mask = eaten ? { WebkitMaskImage: biteMask(bite), maskImage: biteMask(bite), WebkitMaskSize: "100% 100%", maskSize: "100% 100%" } : undefined;
  const sponge = eaten ? { WebkitMaskImage: biteMask(bite, 3.2), maskImage: biteMask(bite, 3.2), WebkitMaskSize: "100% 100%", maskSize: "100% 100%" } : undefined;
  const inner = (
    <>
      <div className="bake-art">
        {eaten && <span aria-hidden className="bake-sponge crumb" style={sponge} />}
        <span className="bake-poster" style={mask}>
          <Poster src={image} color={color} eager={eager} label={title} sizes="230px" className="size-full" />
        </span>
        <FrostCap seed={seed} className="absolute inset-x-0 -top-[3px]" />
        {cherry && <Cherry className="absolute left-2 top-[3px] size-6 -rotate-12 drop-shadow-[0_3px_3px_rgb(0_0_0/.35)]" />}
        {rank != null && <span aria-hidden className="rank-num pointer-events-none absolute bottom-3 left-2.5 text-[46px]">{rank}</span>}
        {tag && <span className="absolute bottom-3 right-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11.5px] font-extrabold text-white backdrop-blur-sm">{tag}</span>}
      </div>
      <div className="liner bake-liner min-h-[68px] text-center">
        <span className="line-clamp-2 text-[13.5px] font-extrabold leading-[1.18]" title={title}>{title}</span>
        {meta && <span className="mt-0.5 block truncate text-[12px] font-bold opacity-75">{meta}</span>}
      </div>
    </>
  );
  // set down by hand: no two sit quite straight
  const tilt = { ["--tilt" as string]: `${((Math.abs(seed) % 7) - 3) * 0.32}deg` };
  return (
    <div className={cn("group relative", className)} style={tilt}>
      {href ? (
        <Link href={href} prefetch={prefetch} aria-label={ariaLabel} className="bake rounded-[22px]">{inner}</Link>
      ) : (
        <button type="button" onClick={onClick} aria-label={ariaLabel} className="bake w-full rounded-[22px] text-left">{inner}</button>
      )}
      {overlay}
    </div>
  );
}
