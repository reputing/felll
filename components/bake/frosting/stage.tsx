"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { FrostColors, Frosting } from "./engine";
import type { FrostContent } from "./pipe";

/** Where the words go: on the child marked [data-frost-box] when there is one (so the layout decides), else `box`. Its
 *  `--frost-align` (left or center) can follow the breakpoint. Children marked [data-frost-clear] are kept free of sprinkles. */
function measure(el: HTMLElement, box: FrostContent["box"]): Pick<FrostContent, "box" | "clear" | "align"> {
  const r = el.getBoundingClientRect();
  const rel = (n: Element): FrostContent["box"] | null => {
    const m = n.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || m.width < 2 || m.height < 2) return null;
    return [(m.left - r.left) / r.width, (m.top - r.top) / r.height, m.width / r.width, m.height / r.height];
  };
  const mark = el.querySelector("[data-frost-box]");
  const clear = [...el.querySelectorAll("[data-frost-clear]")].map(rel).filter((b) => b != null);
  const set = mark ? getComputedStyle(mark).getPropertyValue("--frost-align").trim() : "";
  return { box: (mark && rel(mark)) || box, clear, ...(set === "center" || set === "left" ? { align: set as "center" | "left" } : {}) };
}

/** A slab of frosting with words piped on it that you can drag your finger through. Without WebGL2 it stays a soft painted
 *  frosting and the words show as ordinary text; with less motion asked for it is drawn once, still. */
export function FrostStage({ text, box, align, seed, border = true, onSmear, className, children }: FrostContent & { seed: number; border?: boolean; onSmear?: () => void; className?: string; children?: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Frosting | null>(null);
  const wake = useRef<() => void>(() => {});
  const latest = useRef<FrostContent>({ text, box, align });
  latest.current = { text, box, align };
  const smeared = useRef(onSmear);
  smeared.current = onSmear;

  useEffect(() => {
    const el = root.current, cv = canvas.current;
    if (!el || !cv) return;
    let dead = false, raf = 0, visible = true, ro: ResizeObserver | null = null, io: IntersectionObserver | null = null, mo: MutationObserver | null = null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = () => getComputedStyle(document.documentElement);
    const colors = (): FrostColors => ({ base: css().getPropertyValue("--fr-base"), shade: css().getPropertyValue("--fr-shade"), icing: css().getPropertyValue("--fr-icing") });
    const loop = (now: number) => {
      raf = 0;
      const e = engine.current;
      if (!e || !visible) return;
      if (e.frame(now)) raf = requestAnimationFrame(loop);
    };
    wake.current = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };

    (async () => {
      const family = css().getPropertyValue("--font-bagel").trim() || "sans-serif";
      await document.fonts.load(`400 80px ${family}`, latest.current.text || "cupcake").catch(() => {});
      const { createFrosting } = await import("./engine");
      if (dead) return;
      const e = createFrosting(cv, { seed, border, font: family }, colors(), still);
      if (!e) return;
      engine.current = e;
      const content = (): FrostContent => ({ ...latest.current, ...measure(el, latest.current.box) });
      const size = () => {
        const r = el.getBoundingClientRect();
        e.resize(Math.round(r.width), Math.round(r.height), measure(el, latest.current.box));
        wake.current();
      };
      size();
      e.write(content(), true);
      e.frame(performance.now());
      el.setAttribute("data-ready", "");
      wake.current();
      let t = 0;
      ro = new ResizeObserver(() => { window.clearTimeout(t); t = window.setTimeout(size, 140); });
      ro.observe(el);
      const mark = el.querySelector("[data-frost-box]");
      if (mark) ro.observe(mark);
      io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) wake.current(); });
      io.observe(el);
      mo = new MutationObserver(() => { e.paint(colors()); wake.current(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin"] });
    })();

    // dragging through the frosting: a mouse need only pass over it, a finger drags it
    let last: { x: number; y: number; id: number } | null = null;
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      const prev = last && last.id === ev.pointerId ? last : null;
      last = { x, y, id: ev.pointerId };
      if (!prev || !engine.current || (ev.target as Element).closest?.("a,button,input,[data-nosmear]")) return;
      const dx = x - prev.x, dy = y - prev.y;
      if (Math.abs(dx) + Math.abs(dy) < 1 || Math.abs(dx) + Math.abs(dy) > 220) return;
      const press = ev.buttons ? 1.25 : 0.7;
      engine.current.smear(x, y, dx * press, dy * press);
      if (Math.abs(dx) + Math.abs(dy) > 6) smeared.current?.();
      wake.current();
    };
    const leave = () => { last = null; };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    const lost = (ev: Event) => { ev.preventDefault(); el.removeAttribute("data-ready"); engine.current = null; };
    cv.addEventListener("webglcontextlost", lost);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro?.disconnect(); io?.disconnect(); mo?.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
      cv.removeEventListener("webglcontextlost", lost);
      engine.current?.destroy();
      engine.current = null;
    };
  }, [seed, border]);

  const [bx, by, bw, bh] = box;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    engine.current?.write({ text, align, ...measure(el, [bx, by, bw, bh]) }, true);
    wake.current();
  }, [text, bx, by, bw, bh, align]);

  return (
    <div ref={root} className={cn("frost-stage overflow-hidden", className)}>
      <canvas ref={canvas} aria-hidden />
      {children}
    </div>
  );
}
