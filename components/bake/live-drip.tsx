"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { dripPath, dripSpecs, glossPath, type DripOptions } from "./shapes";

/** The same frosting edge, alive: each drip hangs on its own spring, so scrolling sets them swinging long and short and they
 *  settle again. It only runs while something is moving, and holds still when the visitor asks for less motion. */
export function LiveDrip({ seed, color = "var(--ganache)", base = 8, className, min, max, every }: DripOptions & { seed: number; color?: string; base?: number; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const body = useRef<SVGPathElement>(null);
  const shine = useRef<SVGPathElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const w = width || 1600;
  const drips = useMemo(() => dripSpecs(seed, w, { min, max, every }), [seed, w, min, max, every]);
  const h = base + (max ?? 34) + 18;

  useEffect(() => {
    if (!width || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const n = drips.length, disp = new Float32Array(n), vel = new Float32Array(n), lens = new Float32Array(n);
    const top = (max ?? 34) + 14;
    let raf = 0, lastY = window.scrollY, lastT = 0;
    const step = (t: number) => {
      const dt = Math.min(1 / 30, lastT ? (t - lastT) / 1000 : 1 / 60);
      lastT = t;
      let moving = false;
      for (let i = 0; i < n; i++) {
        const k = 90 + (i % 5) * 24, c = 6 + (i % 3) * 1.6;
        vel[i] += (-k * disp[i] - c * vel[i]) * dt;
        disp[i] += vel[i] * dt;
        lens[i] = Math.max(2, Math.min(top, drips[i].len + disp[i]));
        if (Math.abs(disp[i]) > 0.3 || Math.abs(vel[i]) > 3) moving = true;
      }
      body.current?.setAttribute("d", dripPath(w, base, drips, lens));
      shine.current?.setAttribute("d", glossPath(base, drips, lens));
      raf = moving ? requestAnimationFrame(step) : 0;
      if (!raf) lastT = 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(step); };
    const onScroll = () => {
      const y = window.scrollY, dy = y - lastY;
      lastY = y;
      if (!dy) return;
      for (let i = 0; i < n; i++) vel[i] += Math.max(-90, Math.min(90, dy * (0.55 + (i % 7) * 0.16)));
      wake();
    };
    // they drip down once as the edge appears
    for (let i = 0; i < n; i++) { disp[i] = -drips[i].len * 0.7; }
    wake();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [width, w, drips, base, max]);

  return (
    <svg ref={svg} aria-hidden className={cn("pointer-events-none block w-full overflow-visible", className)} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMinYMin slice">
      <path ref={body} d={dripPath(w, base, drips)} fill={color} />
      <path ref={shine} d={glossPath(base, drips)} stroke="#fff" strokeOpacity=".34" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
