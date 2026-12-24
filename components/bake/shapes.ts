// Shapes for the bake: seeded randomness (so the server and the browser draw the same drips), frosting drips and bite marks.

export function rng(seed: number) {
  let a = Math.imul(seed | 0, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashOf = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Trim floats so the server's and the browser's path strings match exactly. */
export const f = (n: number) => Math.round(n * 10) / 10;

export interface Drip { x: number; w: number; len: number }
export interface DripOptions { min?: number; max?: number; every?: number }

/** Where the drips hang along a `width`-wide edge: one every `every` px or so, mostly short and now and then a long one. */
export function dripSpecs(seed: number, width: number, { min = 6, max = 34, every = 56 }: DripOptions = {}): Drip[] {
  const r = rng(seed);
  const out: Drip[] = [];
  let x = 6 + r() * every * 0.5;
  while (x < width - 18) {
    const w = 10 + r() * 13;
    const long = r() > 0.7;
    const len = long ? min + (max - min) * (0.5 + r() * 0.5) : min + (max - min) * r() * 0.34;
    out.push({ x: f(x), w: f(w), len: f(len) });
    x += w + every * (0.3 + r() * 0.95);
  }
  return out;
}

/** The filled shape of a frosting edge: solid from the top down to `base`, with drips below. `lens` overrides their lengths. */
export function dripPath(width: number, base: number, drips: Drip[], lens?: ArrayLike<number>): string {
  let d = `M0 0H${f(width)}V${f(base)}`;
  let x = width;
  for (let i = drips.length - 1; i >= 0; i--) {
    const { x: x0, w } = drips[i];
    const len = Math.max(w * 0.6, lens ? lens[i] : drips[i].len);
    const x1 = x0 + w;
    const lift = ((i * 7919) % 7) - 4; // the edge between two drips is never quite level
    d += `Q${f((x1 + x) / 2)} ${f(base + lift)} ${f(x1 + 5)} ${f(base)}`;
    d += `C${f(x1 - w * 0.06)} ${f(base)} ${f(x1 - w * 0.1)} ${f(base + len * 0.32)} ${f(x1 - w * 0.09)} ${f(base + len - w * 0.42)}`;
    d += `A${f(w * 0.41)} ${f(w * 0.41)} 0 0 1 ${f(x0 + w * 0.09)} ${f(base + len - w * 0.42)}`;
    d += `C${f(x0 + w * 0.1)} ${f(base + len * 0.32)} ${f(x0 + w * 0.06)} ${f(base)} ${f(x0 - 5)} ${f(base)}`;
    x = x0 - 5;
  }
  return `${d}Q${f(x / 2)} ${f(base - 3)} 0 ${f(base)}Z`;
}

/** The little shine down each drip. */
export function glossPath(base: number, drips: Drip[], lens?: ArrayLike<number>): string {
  let d = "";
  drips.forEach((p, i) => {
    const len = Math.max(p.w * 0.6, lens ? lens[i] : p.len);
    if (len < p.w * 1.1) return;
    d += `M${f(p.x + p.w * 0.34)} ${f(base + len * 0.25)}V${f(base + len - p.w * 0.6)}`;
  });
  return d;
}

const biteCache = new Map<string, string>();

/** A CSS mask that takes a bite out of the top right corner of a card shaped `w` by `h` (2:3 unless told otherwise).
 *  `amount` runs 0..1; `inset` shrinks the bite (for the sponge that shows round its edge). */
export function biteMask(amount: number, inset = 0, w = 100, h = 150): string {
  const q = Math.round(Math.max(0, Math.min(1, amount)) * 10) / 10;
  const key = `${q}:${inset}:${w}x${h}`;
  const hit = biteCache.get(key);
  if (hit) return hit;
  const R = 18 + q * 46 - inset;
  const n = Math.max(4, Math.round(R / 8.5));
  let teeth = "";
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 + (i / n) * (Math.PI / 2);
    teeth += `<circle cx='${f(w + Math.cos(a) * R)}' cy='${f(Math.sin(a) * R)}' r='${f(7.4 - inset * 0.3)}'/>`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><mask id='m'><rect width='${w}' height='${h}' fill='#fff'/><g fill='#000'><circle cx='${w}' cy='0' r='${f(R)}'/>${teeth}</g></mask><rect width='${w}' height='${h}' mask='url(#m)'/></svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  biteCache.set(key, url);
  return url;
}

/** Icing colours a show can be topped with; every title keeps its own, picked by its id. */
export const FLAVOURS = ["#ff8fb8", "#ffd1dc", "#8fdcc0", "#c4b0ff", "#ffd36e", "#9fd6ff", "#ffb08a", "#fff0e0"];
export const flavourOf = (seed: number) => FLAVOURS[Math.abs(seed) % FLAVOURS.length];
