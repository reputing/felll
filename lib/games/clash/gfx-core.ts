// Pixel-art toolkit: seeded randomness, colour ramps, a mask rasteriser, and an auto-shader (outline + 3 tones) that turns any shape into pixel art.
export type RGB = [number, number, number];

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cl = (v: number) => Math.max(0, Math.min(1, v));
export function hsl(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360; s = cl(s); l = cl(l);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
export interface Ramp { o: RGB; s: RGB; d: RGB; b: RGB; l: RGB; h: RGB }
/** Rotates hue h a fraction k of the way toward hue t (shortest way round). */
const toward = (h: number, t: number, k: number) => h + ((((t - h) % 360) + 540) % 360 - 180) * k;
/**
 * A five-tone ramp plus outline. Shadows drift toward violet and lights toward warm yellow (hue shifting), which is what keeps
 * pixel-art shading from looking like the base colour with black or white mixed in. Steps scale with lightness so both near-black
 * coats and white capes still get four distinguishable tones.
 */
export function ramp(h: number, s: number, l: number): Ramp {
  const ds = Math.min(1, s * 1.05 + .04);
  return {
    o: hsl(toward(h, 255, .45), Math.min(1, s * .6 + .2), Math.min(.2, .035 + l * .16)),
    s: hsl(toward(h, 255, .25), ds, Math.max(.05, l * (.42 + .14 * l) - .01)),
    d: hsl(toward(h, 255, .12), ds, Math.max(.08, l * (.66 + .14 * l))),
    b: hsl(h, s, Math.max(.11, l)),
    l: hsl(toward(h, 55, .1), s * .95, Math.min(.93, Math.max(.2, l + (1 - l) * .24 + .03))),
    h: hsl(toward(h, 55, .2), s * .8, Math.min(.98, Math.max(.32, l + (1 - l) * .52 + .06))),
  };
}
export const css = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t].map(Math.round) as RGB;

/** A 1-bit shape drawn from simple primitives at pixel resolution. */
export class Mask {
  a: Uint8Array;
  /** bounding box of everything ever set (a superset after clears), so painters only scan what matters */
  bx0 = 1e9; by0 = 1e9; bx1 = -1; by1 = -1;
  constructor(public w: number, public h: number) { this.a = new Uint8Array(w * h); }
  private grow(x0: number, y0: number, x1: number, y1: number) { if (x0 < this.bx0) this.bx0 = x0; if (y0 < this.by0) this.by0 = y0; if (x1 > this.bx1) this.bx1 = x1; if (y1 > this.by1) this.by1 = y1; }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.a[y * this.w + x] === 1; }
  private each(x0: number, y0: number, x1: number, y1: number, f: (cx: number, cy: number) => boolean) {
    const ya = Math.max(0, Math.floor(y0)), yb = Math.min(this.h - 1, Math.ceil(y1)), xa = Math.max(0, Math.floor(x0)), xb = Math.min(this.w - 1, Math.ceil(x1));
    if (ya > yb || xa > xb) return this;
    this.grow(xa, ya, xb, yb);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if (f(x + .5, y + .5)) this.a[y * this.w + x] = 1;
    return this;
  }
  rect(x0: number, y0: number, x1: number, y1: number) { return this.each(x0, y0, x1, y1, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1); }
  ellipse(cx: number, cy: number, rx: number, ry: number) { return this.each(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1); }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
    const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
    return this.each(Math.min(ax, bx, cx), Math.min(ay, by, cy), Math.max(ax, bx, cx), Math.max(ay, by, cy), (x, y) => {
      const d1 = s(x, y, ax, ay, bx, by), d2 = s(x, y, bx, by, cx, cy), d3 = s(x, y, cx, cy, ax, ay);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    });
  }
  line(x0: number, y0: number, x1: number, y1: number, r: number) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    return this.each(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, (x, y) => {
      const t = cl(((x - x0) * dx + (y - y0) * dy) / L), px = x0 + t * dx, py = y0 + t * dy;
      return (x - px) ** 2 + (y - py) ** 2 <= r * r;
    });
  }
  /** Tapered capsule from (x0,y0) radius r0 to (x1,y1) radius r1: limbs, blades, tails. */
  cap(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, R = Math.max(r0, r1);
    return this.each(Math.min(x0, x1) - R, Math.min(y0, y1) - R, Math.max(x0, x1) + R, Math.max(y0, y1) + R, (x, y) => {
      const t = cl(((x - x0) * dx + (y - y0) * dy) / L), px = x0 + t * dx, py = y0 + t * dy, r = r0 + (r1 - r0) * t;
      return (x - px) ** 2 + (y - py) ** 2 <= r * r;
    });
  }
  /** Filled polygon from a flat [x,y,x,y...] list (even-odd rule at pixel centres). */
  poly(p: number[]) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    return this.each(x0, y0, x1, y1, (x, y) => {
      let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    });
  }
  /** A spike: triangle with base centred on (bx,by), half-width w, tip at (tx,ty). */
  spike(bx: number, by: number, tx: number, ty: number, w: number) {
    const dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy) || 1, nx = -dy / d * w, ny = dx / d * w;
    return this.tri(bx + nx, by + ny, bx - nx, by - ny, tx, ty);
  }
  px(x: number, y: number) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.a[y * this.w + x] = 1; this.grow(x, y, x, y); } return this; }
  clipAbove(y: number) { for (let yy = 0; yy < Math.min(this.h, Math.floor(y)); yy++) for (let x = 0; x < this.w; x++) this.a[yy * this.w + x] = 0; return this; }
  clipLeft(x: number) { for (let y = 0; y < this.h; y++) for (let xx = 0; xx < Math.min(this.w, Math.floor(x)); xx++) this.a[y * this.w + xx] = 0; return this; }
  and(other: Mask) { for (let i = 0; i < this.a.length; i++) if (!other.a[i]) this.a[i] = 0; return this; }
  add(other: Mask) { for (let i = 0; i < this.a.length; i++) if (other.a[i]) this.a[i] = 1; if (other.bx1 >= 0) this.grow(other.bx0, other.by0, other.bx1, other.by1); return this; }
  any() { if (this.bx1 < 0) return false; for (let y = this.by0; y <= this.by1; y++) for (let x = this.bx0; x <= this.bx1; x++) if (this.a[y * this.w + x]) return true; return false; }
  clipBelow(y: number) { for (let yy = Math.max(0, Math.ceil(y)); yy < this.h; yy++) for (let x = 0; x < this.w; x++) this.a[yy * this.w + x] = 0; return this; }
  clipRight(x: number) { for (let y = 0; y < this.h; y++) for (let xx = Math.max(0, Math.ceil(x)); xx < this.w; xx++) this.a[y * this.w + xx] = 0; return this; }
  clear(other: Mask) { for (let i = 0; i < this.a.length; i++) if (other.a[i]) this.a[i] = 0; return this; }
}

/** An RGBA pixel buffer you stack shaded layers onto. */
export class Pix {
  d: Uint8ClampedArray;
  constructor(public w: number, public h: number) { this.d = new Uint8ClampedArray(w * h * 4); }
  put(x: number, y: number, c: RGB, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  /** Fills the mask with a ramp: dark outline on the edge, lit upper-left, shaded lower-right. */
  layer(m: Mask, r: Ramp, o: { noOutline?: boolean; shine?: boolean; flat?: boolean } = {}) {
    const inner = (x: number, y: number) => m.get(x, y) && m.get(x - 1, y) && m.get(x + 1, y) && m.get(x, y - 1) && m.get(x, y + 1);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.get(x, y)) continue;
      if (!inner(x, y)) { this.put(x, y, o.noOutline ? r.d : r.o); continue; }
      let c = r.b;
      if (!o.flat) {
        const lit = !inner(x - 1, y) || !inner(x, y - 1), dim = !inner(x + 1, y) || !inner(x, y + 1);
        c = lit && !dim ? r.l : dim && !lit ? r.d : r.b;
        if (o.shine && c === r.b && ((x * 3 + y * 5) % 13 === 0)) c = r.h;
      }
      this.put(x, y, c);
    }
  }
  canvas(): HTMLCanvasElement {
    const c = document.createElement("canvas"); c.width = this.w; c.height = this.h;
    c.getContext("2d")!.putImageData(new ImageData(this.d as unknown as ImageDataArray, this.w, this.h), 0, 0);
    return c;
  }
}

export interface FillOpt {
  /** shift every tone darker (back limbs) */ dim?: number;
  /** recolour pixels already drawn, keeping their shading and part (patterns, trims, stripes) */ decal?: boolean;
  /** force one tone (0 deep shadow .. 4 highlight) */ tone?: number;
  flat?: boolean;
  /** darken what is right below / below-right of this shape (hair onto the face, head onto the neck) */ cast?: boolean;
  /** emissive: brightest in the middle, never outlined */ glow?: boolean;
  noOutline?: boolean;
  /** sprinkle highlight pixels on the lit side (metal, glossy hair) */ shine?: boolean;
  /** where this overlaps an earlier part of the same colour, draw a shadow-tone seam instead of a full outline (hair strands) */ soft?: boolean;
}
/**
 * Fighter canvas. Parts are painted back to front into material/tone/part buffers, and the outline is decided once at the end:
 * a dark sel-out line where a part meets empty space (lighter on the lit top/front side), a dark line where a part overlaps an earlier
 * part of the same colour (so a sleeve in front of the torso still reads), and only a shadow-tone seam between different colours.
 * That gives clean anime-style line art instead of every shape carrying its own black ring.
 */
export class Sprite {
  mat: Int16Array; tone: Uint8Array; part: Uint16Array; castBy: Uint16Array;
  ramps: Ramp[] = []; private idx = new Map<Ramp, number>(); flags: number[] = [0]; n = 0;
  constructor(public w: number, public h: number) { const N = w * h; this.mat = new Int16Array(N).fill(-1); this.tone = new Uint8Array(N); this.part = new Uint16Array(N); this.castBy = new Uint16Array(N); }
  ri(r: Ramp) { let i = this.idx.get(r); if (i === undefined) { i = this.ramps.length; this.ramps.push(r); this.idx.set(r, i); } return i; }
  fill(m: Mask, r: Ramp, o: FillOpt = {}) {
    const ri = this.ri(r), W = this.w, H = this.h, a = m.a;
    const A = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[y * W + x] === 1;
    let id = 0;
    if (!o.decal) { id = ++this.n; this.flags[id] = (o.noOutline || o.glow ? 1 : 0) | (o.soft ? 2 : 0); }
    if (m.bx1 < 0) return this;
    const X0 = m.bx0, X1 = m.bx1, Y0 = m.by0, Y1 = m.by1;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x;
      if (!a[i]) continue;
      if (o.decal && this.mat[i] < 0) continue;
      let t: number;
      if (o.tone !== undefined) t = o.tone;
      else if (o.decal) t = this.tone[i];
      else if (o.flat) t = 2;
      else if (o.glow) t = !A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1) ? 2 : !A(x - 2, y) || !A(x + 2, y) || !A(x, y - 2) || !A(x, y + 2) ? 3 : 4;
      else {
        // light comes from above and in front (+x, the way the sprite faces): the back and underside fall into shadow
        const er = !A(x - 1, y) || !A(x, y + 1), el = !A(x + 1, y) || !A(x, y - 1);
        if (er) t = 1;
        else if (el) t = 3;
        else if (!A(x - 2, y) || !A(x, y + 2) || !A(x - 1, y + 1)) t = 1;
        else if (!A(x + 2, y) || !A(x, y - 2)) t = (o.shine && ((x * 2 + y) % 4 === 0)) ? 4 : 3;
        else if (!A(x - 3, y) || !A(x, y + 3)) t = (x + y) & 1 ? 1 : 2;
        else t = 2;
      }
      if (o.dim) t = Math.max(0, t - o.dim);
      this.mat[i] = ri; this.tone[i] = t;
      if (!o.decal) this.part[i] = id;
    }
    if (o.cast && id) for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      if (!a[y * W + x]) continue;
      for (const [dx, dy] of CAST) {
        const nx = x + dx, ny = y + dy; if (A(nx, ny) || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (this.mat[j] >= 0 && this.part[j] < id && this.castBy[j] !== id) { this.castBy[j] = id; this.tone[j] = Math.max(0, this.tone[j] - 1); }
      }
    }
    return this;
  }
  /** One pixel of detail (eyes, mouths, buttons). Paints over whatever is there and joins its part, so it is never outlined. */
  dot(x: number, y: number, c: Ramp, t = 2) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x; if (this.mat[i] < 0) { this.part[i] = this.n; }
    this.mat[i] = this.ri(c); this.tone[i] = t;
  }
  has(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.mat[y * this.w + x] >= 0; }
  rampAt(x: number, y: number) { const m = this.has(x, y) ? this.mat[y * this.w + x] : -1; return m < 0 ? null : this.ramps[m]; }
  toPix(aura?: RGB): Pix {
    const W = this.w, H = this.h, out = new Pix(W, H), ol = this.ramps.map((r) => mix(r.o, r.s, .45));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, mi = this.mat[i];
      if (mi < 0) continue;
      const R = this.ramps[mi], P = this.part[i], t = this.tone[i];
      let c = t === 0 ? R.s : t === 1 ? R.d : t === 2 ? R.b : t === 3 ? R.l : R.h;
      if (!(this.flags[P] & 1)) {
        let ext = 0, litOnly = true, line = 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + NB[k][0], ny = y + NB[k][1];
          const j = ny * W + nx, out_ = nx < 0 || ny < 0 || nx >= W || ny >= H || this.mat[j] < 0;
          if (out_) { ext = 1; if (k !== 1 && k !== 2) litOnly = false; continue; }
          const Q = this.part[j];
          if (Q < P) line = Math.max(line, this.mat[j] === mi ? 2 : 1);
        }
        if (ext) c = litOnly ? ol[mi] : R.o;
        else if (line === 2) c = this.flags[P] & 2 ? (t >= 3 ? R.d : R.s) : R.o;
        else if (line === 1) c = t >= 3 ? R.d : R.s;
      }
      out.put(x, y, c);
    }
    if (aura) {
      const d = out.d, inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0 && !this.auraPx.has(y * W + x);
      for (let ring = 0; ring < 2; ring++) {
        const add: number[] = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (d[(y * W + x) * 4 + 3]) continue;
          const near = ring === 0 ? inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) : (this.auraPx.has(y * W + x - 1) || this.auraPx.has(y * W + x + 1) || this.auraPx.has((y - 1) * W + x) || this.auraPx.has((y + 1) * W + x)) && ((x + y) & 1) === 0;
          if (near) add.push(y * W + x);
        }
        for (const i of add) { out.put(i % W, Math.floor(i / W), ring === 0 ? aura : mix(aura, [255, 255, 255], .4), ring === 0 ? 255 : 255); this.auraPx.add(i); }
      }
    }
    return out;
  }
  private auraPx = new Set<number>();
}
const NB = [[-1, 0], [0, -1], [1, 0], [0, 1]];
const CAST = [[0, 1], [-1, 1]];
