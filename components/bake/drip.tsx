import { cn } from "@/lib/utils";
import { dripPath, dripSpecs, glossPath, type DripOptions } from "./shapes";

/** A still frosting edge with drips (safe to render on the server). The path is drawn 2400px wide and clipped to the space, so
 *  the drips keep their shape on any screen. */
export function Drip({ seed, color = "var(--ganache)", base = 8, className, gloss = true, ...o }: DripOptions & { seed: number; color?: string; base?: number; className?: string; gloss?: boolean }) {
  const width = 2400;
  const drips = dripSpecs(seed, width, o);
  const h = base + (o.max ?? 34) + 3;
  return (
    <svg aria-hidden className={cn("pointer-events-none block w-full", className)} height={h} viewBox={`0 0 ${width} ${h}`} preserveAspectRatio="xMinYMin slice">
      <path d={dripPath(width, base, drips)} fill={color} />
      {gloss && <path d={glossPath(base, drips)} stroke="#fff" strokeOpacity=".34" strokeWidth="2.4" strokeLinecap="round" fill="none" />}
    </svg>
  );
}
