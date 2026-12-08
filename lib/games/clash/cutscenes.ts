// Ultimate cut-ins. Every ultimate kind has its own little animated sequence, drawn procedurally over the frozen fight:
// charging suns with lightning, inverted slash flashes, lock-on crosshairs, falling meteors, a glitching domain, shockwave novas,
// manga panels for the one-punch finisher, and a crashing tide. `k` runs 0..1 over the cut-in.
import { SW, SH } from "./gfx";
import { text, textC, textW } from "./font";
import type { UltKind } from "./roster";

export interface Cut { kind: UltKind; k: number; t: number; pl: 0 | 1; col: { b: string; l: string; d: string; w: string }; port: HTMLCanvasElement; name: string; ult: string; skin: string }
type G = CanvasRenderingContext2D;
const R = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x: number) => 1 - (1 - cl(x)) ** 3;
function ln(g: G, x0: number, y0: number, x1: number, y1: number, w = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0;
  for (;;) { g.fillRect(x0, y0, w, w); if ((x0 === x1 && y0 === y1) || n++ > 600) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function disc(g: G, cx: number, cy: number, r: number) { cx = Math.round(cx); cy = Math.round(cy); for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy) + .5)); g.fillRect(cx - w, cy + dy, w * 2 + 1, 1); } }
function ring(g: G, cx: number, cy: number, r: number, th = 1, sq = .75) { for (let a = 0; a < 6.283; a += 1 / Math.max(6, r)) g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * sq), th, th); }
function bolt(g: G, x0: number, y0: number, x1: number, y1: number, seed: number) {
  let x = x0, y = y0; const n = 7;
  for (let i = 1; i <= n; i++) { const tx = x0 + (x1 - x0) * i / n + (R(seed + i) - .5) * 18, ty = y0 + (y1 - y0) * i / n + (R(seed + i * 3) - .5) * 18; ln(g, x, y, tx, ty); x = tx; y = ty; }
}
function flash(g: G, a: number, c = "255,255,255") { if (a > 0) { g.fillStyle = `rgba(${c},${cl(a)})`; g.fillRect(0, 0, SW, SH); } }
/** Draws the portrait scaled by `s` with the image point (fx, fy) placed at cx, cy. The default focus is the middle of the head. */
function port(g: G, p: HTMLCanvasElement, cx: number, cy: number, s: number, flip = false, fx = 15, fy = 15) {
  g.save(); g.translate(Math.round(cx), Math.round(cy)); g.scale(flip ? -s : s, s); g.drawImage(p, -fx, -fy); g.restore();
}
/** A rectangular panel showing the portrait zoomed in on its face. */
function zoomPanel(g: G, p: HTMLCanvasElement, x: number, y: number, w: number, h: number, s: number, bg: string, flip = false, fx = 17, fy = 16) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); port(g, p, x + w / 2, y + h / 2, s, flip, fx, fy); g.restore();
}
function card(g: G, o: Cut, a: number) {
  if (a <= 0) return;
  g.globalAlpha = cl(a); g.fillStyle = "rgba(6,2,18,.78)"; g.fillRect(0, 138, SW, 30); g.fillStyle = o.col.b; g.fillRect(0, 138, SW, 1); g.fillRect(0, 167, SW, 1);
  const cx = 160; text(g, o.name, Math.round(cx - textW(o.name) / 2), 142, "#ffffff", 1, "#120a22");
  textC(g, o.ult.toUpperCase(), cx, 152, "#ffd86b", 1, o.col.d); textC(g, "* ULTIMATE *", cx, 160, o.col.l, 1, "#120a22"); g.globalAlpha = 1;
}
function shake(g: G, a: number, t: number) { g.translate(Math.round((R(Math.floor(t * 60)) - .5) * a), Math.round((R(Math.floor(t * 60) + 7) - .5) * a)); }

const kinds: Record<UltKind, (g: G, o: Cut) => void> = {
  beam(g, o) {
    const { k, t, col } = o; g.fillStyle = "#05020f"; g.fillRect(0, 0, SW, SH);
    g.fillStyle = col.d; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + t * .5; ln(g, 160 + Math.cos(a) * 20, 90 + Math.sin(a) * 14, 160 + Math.cos(a) * 260, 90 + Math.sin(a) * 180); }
    if (k < .38) { // eyes close-up
      const s = 6 + k * 8; zoomPanel(g, o.port, 0, 58, SW, 64, s, col.d, o.pl === 1);
      g.fillStyle = "#fff"; g.fillRect(0, 58, SW, 1); g.fillRect(0, 121, SW, 1);
      for (let i = 0; i < 10; i++) { g.fillStyle = col.l; const y = 60 + R(i + Math.floor(t * 20)) * 60; g.fillRect(((i * 91 + t * 500) % (SW + 60)) - 40, y, 40, 1); }
    } else {
      g.save(); shake(g, 1 + k * 5, t);
      const q = (k - .38) / .62, r = 6 + q * 58, cx = 160, cy = 86;
      for (let i = 0; i < 3; i++) { g.fillStyle = col.l; ring(g, cx, cy, r + 10 + ((t * 80 + i * 22) % 60), 1, 1); }
      g.fillStyle = col.d; disc(g, cx, cy, r + 4); g.fillStyle = col.b; disc(g, cx, cy, r); g.fillStyle = col.l; disc(g, cx, cy, r * .72); g.fillStyle = "#fff"; disc(g, cx, cy, r * .42);
      g.fillStyle = "#fff"; const sd = Math.floor(t * 30); for (let i = 0; i < 9; i++) { const a = R(sd + i) * 6.283; bolt(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9, cx + Math.cos(a) * (r + 60), cy + Math.sin(a) * (r + 40), sd * 9 + i * 13); }
      port(g, o.port, o.pl === 0 ? 34 : SW - 34, 112, 2, o.pl === 1);
      g.restore();
    }
    card(g, o, (k - .2) * 4); flash(g, k > .9 ? (k - .9) * 10 : k > .36 && k < .42 ? 1 - (k - .36) * 16 : 0);
  },
  flurry(g, o) {
    const { k, t } = o, inv = Math.floor(t * 16) % 2 === 0, bg = inv ? "#fff" : "#000", fg = inv ? "#000" : "#fff";
    g.fillStyle = bg; g.fillRect(0, 0, SW, SH); g.fillStyle = fg;
    const n = Math.floor(k * 34);
    for (let i = Math.max(0, n - 9); i <= n; i++) { const side = R(i) < .5, y0 = R(i + 4) * SH, y1 = R(i + 9) * SH; ln(g, side ? 0 : SW, y0, side ? SW : 0, y1, 1 + Math.floor(R(i + 2) * 3)); }
    if (k > .3 && k < .82) { // after-image silhouettes of the fighter, snapping between positions
      const f = Math.floor(t * 12) % 4, xs = [60, 240, 130, 200], ys = [96, 80, 100, 84];
      g.globalAlpha = .95; port(g, o.port, xs[f], ys[f], 4 + (f % 2), f % 2 === 1); g.globalAlpha = 1;
      g.fillStyle = o.col.b; for (let i = 0; i < 6; i++) ln(g, xs[f] - 40, ys[f] + i * 8 - 24, xs[f] + 40, ys[f] + i * 8 - 30 + R(i + f) * 10, 1);
    }
    if (k > .82) { g.fillStyle = o.col.l; ln(g, 20, 8, SW - 20, SH - 8, 5); ln(g, SW - 20, 8, 20, SH - 8, 5); g.fillStyle = "#fff"; ln(g, 20, 8, SW - 20, SH - 8, 2); ln(g, SW - 20, 8, 20, SH - 8, 2); }
    card(g, o, (k - .55) * 4); flash(g, k > .9 ? (k - .9) * 10 : 0);
  },
  barrage(g, o) {
    const { k, t, col } = o; g.fillStyle = "#14020a"; g.fillRect(0, 0, SW, SH);
    const cx = 160, cy = 86;
    for (let i = 0; i < 46; i++) { const a = R(i) * 6.283, d0 = 190, p = ((t * 1.6 + R(i + 5)) % 1), d = d0 * (1 - p), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .7; g.fillStyle = i % 3 ? "#ffe9a0" : col.l; ln(g, x, y, x + Math.cos(a) * 12, y + Math.sin(a) * 8, 1); }
    const r = 90 - ease(k * 1.6) * 62; g.fillStyle = "#ff4d5a"; ring(g, cx, cy, r, 1, 1); ring(g, cx, cy, r * .6, 1, 1); g.fillStyle = "#fff"; ring(g, cx, cy, r * .3, 1, 1);
    g.fillStyle = "#ff4d5a"; g.fillRect(cx - r - 14, cy, 22, 1); g.fillRect(cx + r - 8, cy, 22, 1); g.fillRect(cx, cy - r - 10, 1, 18); g.fillRect(cx, cy + r - 8, 1, 18);
    port(g, o.port, o.pl === 0 ? 50 : SW - 50, 100, 3 + k * 2, o.pl === 1);
    if (Math.floor(t * 8) % 2 === 0) textC(g, "LOCK ON", 160, 18, "#ff4d5a", 1, "#120a22");
    textC(g, `${Math.round(cl(k * 1.3) * 100)}%`, 160, 28, "#fff", 1, "#120a22");
    card(g, o, (k - .5) * 4); flash(g, k > .9 ? (k - .9) * 10 : 0);
  },
  meteors(g, o) {
    const { k, t, col } = o;
    for (let y = 0; y < SH; y += 6) { const f = y / SH; g.fillStyle = `rgb(${Math.round(40 + 215 * f)},${Math.round(4 + 110 * f * f)},${Math.round(16 + 20 * f)})`; g.fillRect(0, y, SW, 6); }
    g.save(); shake(g, 2 + k * 4, t);
    for (let i = 0; i < 7; i++) {
      const sp = 140 + i * 38, x = ((R(i) * 420 + t * sp) % 460) - 60, y = x * .55 - 40 + (i % 3) * 22, r = 6 + (i % 4) * 4;
      for (let j = 6; j >= 1; j--) { g.fillStyle = j % 2 ? col.d : col.b; disc(g, x - j * 7, y - j * 4, Math.max(1, r - j)); }
      g.fillStyle = col.d; disc(g, x, y, r + 1); g.fillStyle = col.b; disc(g, x, y, r); g.fillStyle = col.w; disc(g, x - 1, y - 1, Math.max(1, r - 4));
    }
    g.fillStyle = "#1a0510"; g.fillRect(0, 140, SW, 40); g.fillStyle = "#ffae42"; for (let i = 0; i < 9; i++) { let x = R(i) * SW, y = 142; for (let s = 0; s < 6; s++) { const nx = x + (R(i * 7 + s) - .5) * 20, ny = y + 4 + R(i + s) * 6; ln(g, x, y, nx, ny); x = nx; y = ny; } }
    port(g, o.port, o.pl === 0 ? 50 : SW - 50, 96, 3, o.pl === 1);
    g.restore(); card(g, o, (k - .3) * 4); flash(g, k > .9 ? (k - .9) * 10 : 0, "255,200,120");
  },
  domain(g, o) {
    const { k, t, col } = o; g.fillStyle = "#000"; g.fillRect(0, 0, SW, SH);
    for (let i = 0; i < 9; i++) { const r = (t * 100 + i * 26) % 230; g.fillStyle = i % 2 ? col.b : col.l; ring(g, 160, 90, r, 1, .6); }
    const a = t * 1.4; g.fillStyle = col.l; for (let s = 0; s < 2; s++) { const R0 = 60 - s * 18; for (let i = 0; i < 4; i++) { const a0 = a * (s ? -1 : 1) + i * 1.5708, a1 = a0 + 1.5708; ln(g, 160 + Math.cos(a0) * R0, 90 + Math.sin(a0) * R0 * .7, 160 + Math.cos(a1) * R0, 90 + Math.sin(a1) * R0 * .7); } }
    const gl = Math.floor(t * 14); for (let i = 0; i < 16; i++) { const y = R(gl + i) * SH, h = 1 + Math.floor(R(i + 9) * 7), sx = (R(gl + i * 3) - .5) * 60; g.fillStyle = i % 3 === 0 ? "#fff" : i % 3 === 1 ? col.b : col.d; g.globalAlpha = .55; g.fillRect(sx + (R(i) > .5 ? 0 : 100), y, 120 + R(i + 1) * 100, h); g.globalAlpha = 1; }
    const s = 9 - ease((k - .1) / .4) * 4; if (k > .08) { g.save(); shake(g, k > .5 ? 2 : 0, t); port(g, o.port, 160, 84, s, o.pl === 1); g.restore(); }
    for (const fa of [.3, .55, .72]) if (Math.abs(k - fa) < .025) flash(g, .95);
    card(g, o, (k - .5) * 4); flash(g, k > .92 ? (k - .92) * 12 : 0);
  },
  nova(g, o) {
    const { k, t, col } = o; g.fillStyle = k < .2 ? "#fff" : col.d; g.fillRect(0, 0, SW, SH);
    g.fillStyle = col.b; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + t * .8; if (i % 2) ln(g, 160, 88, 160 + Math.cos(a) * 280, 88 + Math.sin(a) * 200, 3); }
    g.fillStyle = "#fff"; for (let i = 0; i < 50; i++) g.fillRect(Math.round(R(i) * SW), Math.round(R(i + 3) * SH), 1 + (i % 3 === 0 ? 1 : 0), 1);
    for (let i = 0; i < 5; i++) { const r = ((k * 260 + i * 44) % 230); g.fillStyle = i % 2 ? col.l : "#fff"; ring(g, 160, 88, r, 3, .8); }
    g.fillStyle = col.l; disc(g, 160, 88, 46 + Math.sin(t * 20) * 3); g.fillStyle = col.w; disc(g, 160, 88, 36);
    port(g, o.port, 160, 90, 2 + ease(k * 2) * 3, o.pl === 1);
    card(g, o, (k - .4) * 4); flash(g, k < .2 ? 1 - k * 5 : k > .9 ? (k - .9) * 10 : 0);
  },
  fist(g, o) {
    const { k, t, col } = o; g.fillStyle = "#fff"; g.fillRect(0, 0, SW, SH);
    g.fillStyle = "#222"; for (let y = 0; y < SH; y += 4) for (let x = (y / 4 % 2) * 2; x < SW; x += 4) g.fillRect(x, y, 1, 1); // halftone
    const panel = (pts: [number, number][], draw: (g: G) => void) => { g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip(); draw(g); g.restore(); g.fillStyle = "#000"; pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; ln(g, x, y, nx, ny, 2); }); };
    const rays = (cx: number, cy: number, n: number, c: string) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.floor(t * 20) * .07; ln(g, cx + Math.cos(a) * 20, cy + Math.sin(a) * 14, cx + Math.cos(a) * 340, cy + Math.sin(a) * 240); } };
    if (k < .72) {
      if (k > 0) panel([[0, 0], [190, 0], [150, 180], [0, 180]], (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, SW, SH); rays(90, 90, 40, "#000"); zoomPanel(g, o.port, 10, 30, 140, 110, 5 + k * 3, "rgba(0,0,0,0)", o.pl === 1); });
      if (k > .2) panel([[196, 0], [SW, 0], [SW, 86], [160, 86]], (g) => { g.fillStyle = "#ffe9a0"; g.fillRect(0, 0, SW, SH); rays(250, 40, 30, "#c33"); g.fillStyle = o.skin; g.fillRect(212, 22, 70, 42); g.fillStyle = "#000"; for (let i = 1; i < 4; i++) g.fillRect(212 + i * 17, 22, 2, 20); g.fillRect(210, 20, 74, 2); g.fillRect(210, 64, 74, 2); g.fillRect(210, 20, 2, 46); g.fillRect(282, 20, 2, 46); });
      if (k > .42) panel([[154, 92], [SW, 92], [SW, 180], [114, 180]], (g) => { g.fillStyle = "#111"; g.fillRect(0, 0, SW, SH); rays(230, 136, 40, "#fff"); const s = 3 + Math.floor((k - .42) * 10) % 2; textC(g, "!!", 230, 120, col.b, s * 2, "#fff"); });
    } else {
      g.fillStyle = "#fff"; g.fillRect(0, 0, SW, SH); rays(160, 90, 60, "#000");
      const q = (k - .72) / .28, r = 8 + q * 80; g.fillStyle = "#000"; disc(g, 160, 90, Math.round(r) + 3); g.fillStyle = col.b; disc(g, 160, 90, Math.round(r)); g.fillStyle = "#fff"; disc(g, 160, 90, Math.round(r * .5));
      port(g, o.port, 160, 90, 3, o.pl === 1);
    }
    card(g, o, (k - .55) * 5); flash(g, k > .94 ? (k - .94) * 16 : 0, "255,255,255");
  },
  wave(g, o) {
    const { k, t, col } = o; g.fillStyle = col.d; g.fillRect(0, 0, SW, SH);
    for (let i = 0; i < 20; i++) { g.fillStyle = col.b; const y = (i * 29 + 7) % SH; g.fillRect(((t * (200 + i * 30)) % (SW + 100)) - 50, y, 40 + (i % 4) * 14, 1); }
    const lvl = 170 - ease(k * 1.4) * 120;
    for (let band = 0; band < 3; band++) {
      const c = [col.d, col.b, col.l][band]; g.fillStyle = c;
      for (let x = 0; x < SW; x += 2) { const y = lvl + band * 10 + Math.sin(x * .04 + t * (5 + band) + band) * (10 - band * 2) + Math.sin(x * .11 - t * 7) * 3; g.fillRect(x, Math.round(y), 2, SH); if (band === 2 && R(x + Math.floor(t * 20)) > .8) { g.fillStyle = "#fff"; g.fillRect(x, Math.round(y) - 2, 2, 1); g.fillStyle = c; } }
    }
    port(g, o.port, 160 + Math.sin(t * 6) * 3, 86 + Math.sin(t * 9) * 2, 4, o.pl === 1);
    for (let i = 0; i < 18; i++) { g.fillStyle = "#fff"; const x = ((R(i) * SW + t * 260) % SW), y = 40 + R(i + 5) * 110; g.fillRect(Math.round(x), Math.round(y), 6, 1); }
    card(g, o, (k - .35) * 4); flash(g, k > .9 ? (k - .9) * 10 : 0);
  },
};

export function drawCutscene(g: G, o: Cut) {
  g.save(); g.imageSmoothingEnabled = false;
  const out = o.k > .93 ? (1 - o.k) / .07 : 1, nin = cl(o.k / .05); // quick pop-in, quick pop-out
  g.globalAlpha = cl(Math.min(out, nin)); kinds[o.kind](g, o); g.restore();
}
