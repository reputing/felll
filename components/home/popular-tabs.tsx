"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatedTabs } from "@/components/fx/animated-tabs";
import { Poster } from "@/components/poster";
import { FrostCap } from "@/components/bake/card";
import { Cherry } from "@/components/bake/art";
import { RANGES, type PopularItem, type Range } from "@/lib/popular";

// "Most popular" as a revolving cake stand: the ten ride round the plate with number one at the front. Spin it by dragging,
// with the arrows or by tapping one further back; it turns slowly on its own until you touch it.
export function PopularTabs({ boards }: { boards: Record<Range, PopularItem[]> }) {
  const [range, setRange] = useState<Range>("week");
  return (
    <section aria-labelledby="stand-h">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-1">
        <div>
          <h2 id="stand-h" className="font-display text-[clamp(28px,3.6vw,42px)] leading-none text-plum">on the cake stand</h2>
          <p className="mt-1 font-hand text-[21px] leading-tight text-plum-muted">what everyone&apos;s eating. give it a spin!</p>
        </div>
        <AnimatedTabs label="time window" value={range} onChange={setRange} tabs={RANGES} className="w-full sm:w-auto" />
      </div>
      <Stand key={range} items={boards[range] ?? []} />
    </section>
  );
}

const mod = (i: number, n: number) => ((i % n) + n) % n;

// Where a treat sits by how many places it is from the front (0 to 5, both ways round): the stand is seen from a little above,
// so they curve up and back, and the one right behind (5) is out of sight, which hides the hop from one side to the other.
const X = [0, 17.5, 29.5, 38.5, 44.5, 48], Y = [0, 0.14, 0.32, 0.52, 0.72, 0.9], S = [1, 0.8, 0.66, 0.55, 0.47, 0.42], B = [1, 0.84, 0.72, 0.62, 0.52, 0.45];
const at = (t: number[], d: number) => { const i = Math.min(t.length - 2, Math.floor(d)); return t[i] + (t[i + 1] - t[i]) * (d - i); };

function pose(offset: number, n: number) {
  const o = mod(offset + n / 2, n) - n / 2; // the short way round
  const d = Math.min(5, (Math.abs(o) / (n / 2)) * 5), side = o < 0 ? -1 : 1;
  return {
    left: `${(50 + side * at(X, d)).toFixed(3)}%`,
    transform: `translate(-50%, calc(var(--ry) * ${(-at(Y, d)).toFixed(4)})) scale(${at(S, d).toFixed(4)})`,
    zIndex: String(100 - Math.round(d * 10)),
    opacity: d > 4.5 ? String(Math.max(0, (5 - d) * 2).toFixed(3)) : "1",
    filter: `brightness(${at(B, d).toFixed(3)})`,
  };
}

function Stand({ items }: { items: PopularItem[] }) {
  const n = items.length;
  const box = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLLIElement | null)[]>([]);
  const turn = useRef(0), target = useRef(0), raf = useRef(0), still = useRef(false), skipClick = useRef(false);
  const drag = useRef<{ x: number; from: number; last: number; v: number; moved: boolean } | null>(null);
  const [front, setFront] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [seen, setSeen] = useState(false);

  const place = () => els.current.forEach((el, i) => { if (el) Object.assign(el.style, pose(i - turn.current, n)); });
  const step = () => {
    raf.current = 0;
    const diff = target.current - turn.current;
    if (Math.abs(diff) < 0.002) turn.current = target.current;
    else { turn.current += diff * 0.12; raf.current = requestAnimationFrame(step); }
    place();
  };
  const turnTo = (t: number) => {
    target.current = t;
    setFront(mod(Math.round(t), n));
    if (still.current) { turn.current = t; place(); }
    else if (!raf.current) raf.current = requestAnimationFrame(step);
  };
  const bring = (i: number) => {
    let d = mod(i - Math.round(target.current), n);
    if (d > n / 2) d -= n;
    turnTo(Math.round(target.current) + d);
  };

  useEffect(() => {
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = box.current;
    const io = el ? new IntersectionObserver(([x]) => setSeen(x.isIntersecting), { threshold: 0.35 }) : null;
    if (el) io!.observe(el);
    return () => { io?.disconnect(); cancelAnimationFrame(raf.current); };
  }, []);
  useEffect(() => {
    if (!seen || hover || focus || still.current || n < 3) return;
    const t = setInterval(() => turnTo(Math.round(target.current) + 1), 3600);
    return () => clearInterval(t);
  });

  if (!n) return <p className="py-10 text-center font-hand text-[22px] text-plum-muted">the stand is empty for now.</p>;
  const cur = items[front] ?? items[0];
  const slot = () => (box.current?.clientWidth ?? 1000) * 0.23; // how far a drag has to go to move one place
  const release = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    skipClick.current = true;
    setTimeout(() => { skipClick.current = false; }, 60);
    turnTo(Math.round(turn.current - (d.v * 4) / slot()));
  };

  return (
    <div className="mt-3" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false); }}>
      <div ref={box} className="relative h-[calc(var(--w)*1.5+76px)] cursor-grab touch-pan-y select-none overflow-hidden [--ry:74px] [--w:136px] active:cursor-grabbing sm:[--ry:104px] sm:[--w:164px] lg:[--w:188px]"
        onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, from: turn.current, last: e.clientX, v: 0, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (!d.moved) {
            if (Math.abs(dx) < 7) return;
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            cancelAnimationFrame(raf.current);
            raf.current = 0;
          }
          turn.current = target.current = d.from - dx / slot();
          d.v = e.clientX - d.last;
          d.last = e.clientX;
          place();
          setFront(mod(Math.round(turn.current), n));
        }}
        onPointerUp={release} onPointerCancel={release}
        onClickCapture={(e) => { if (skipClick.current) { e.preventDefault(); e.stopPropagation(); } }}>
        {/* the plate and its foot */}
        <div aria-hidden className="absolute inset-x-[3%] bottom-[20px] h-[calc(var(--ry)+56px)] rounded-[50%] border-[3px] border-plate-rim bg-plate shadow-[0_13px_0_-4px_var(--plate-rim),0_34px_44px_-18px_rgb(0_0_0/.55)]">
          <span className="absolute inset-[9px] rounded-[50%] border-2 border-dashed border-plate-rim" />
        </div>
        <div aria-hidden className="absolute bottom-0 left-1/2 h-[18px] w-[min(190px,40%)] -translate-x-1/2 rounded-b-[40%] bg-plate-rim" />
        <ol aria-label="most popular, ranked" onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); turnTo(Math.round(target.current) + 1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); turnTo(Math.round(target.current) - 1); }
        }}>
          {items.map((a, i) => (
            <li key={a.id} ref={(el) => { els.current[i] = el; }} className="absolute bottom-[48px] w-[var(--w)] origin-bottom" style={pose(i, n)}>
              <Link href={`/anime/${a.id}`} draggable={false} aria-label={`Number ${i + 1}: ${a.title}`}
                onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) bring(i); }}
                onClick={(e) => { if (mod(Math.round(target.current), n) !== i) { e.preventDefault(); bring(i); } }}
                className="group relative block rounded-[20px]">
                <Poster src={a.image} label={a.title} className="aspect-[2/3] rounded-[20px] shadow-[0_18px_26px_-12px_rgb(0_0_0/.7)] [&>img]:pointer-events-none" />
                <FrostCap seed={a.id} className="absolute inset-x-0 -top-[3px]" />
                {i === 0 && <Cherry className="absolute -top-4 left-1/2 size-9 -translate-x-1/2" />}
                <span aria-hidden className="rank-num pointer-events-none absolute -bottom-1 left-1 text-[52px] sm:text-[66px]">{i + 1}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <div className="mx-auto mt-3 flex max-w-[660px] items-center gap-2.5">
        <button type="button" aria-label="Spin back" onClick={() => turnTo(Math.round(target.current) - 1)} className="grid size-12 flex-none place-items-center rounded-full border-2 border-line bg-cream-card text-frost-text transition hover:-rotate-12 hover:border-line-hot active:scale-90"><ChevronLeft className="size-5" /></button>
        <div className="min-w-0 flex-1 text-center">
          <Link href={`/anime/${cur.id}`} className="block truncate font-display text-[clamp(20px,2.6vw,28px)] leading-tight text-frost-text hover:underline">{cur.title}</Link>
          <p className="truncate font-hand text-[19px] leading-tight text-plum-muted">number {front + 1} · {cur.note}</p>
        </div>
        <button type="button" aria-label="Spin on" onClick={() => turnTo(Math.round(target.current) + 1)} className="grid size-12 flex-none place-items-center rounded-full border-2 border-line bg-cream-card text-frost-text transition hover:rotate-12 hover:border-line-hot active:scale-90"><ChevronRight className="size-5" /></button>
      </div>
    </div>
  );
}
