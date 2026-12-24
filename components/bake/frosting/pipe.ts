// The piping: draws the frosting's starting shape on the CPU. Each pixel of the result holds
//   r  the height of the frosting (spatula sweeps, rosettes, a shell border)
//   g  the height of the piped words
//   b  when each part of the words gets piped (0..1, in reading order)
//   a  the bump of the sprinkles
// and `decor` paints the sprinkles' colours.
import { rng } from "../shapes";

export interface FrostContent {
  /** piped across the frosting in icing */
  text: string;
  /** where the words go, as fractions of the stage from its top left: x, y, width, height */
  box: [number, number, number, number];
  align?: "left" | "center";
  /** other places where writing sits: no sprinkles or rosettes there */
  clear?: [number, number, number, number][];
}
export interface FrostLayout { seed: number; border: boolean; font: string }

const SPRINKLE = ["#ff7fae", "#4fc7a2", "#9d83f0", "#f2b93b", "#52b4ec", "#ff9466", "#fff4ec"];

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
}

/** A running-sum box blur, both ways, in place. */
function blur(a: Float32Array, w: number, h: number, r: number) {
  if (r < 1) return a;
  const tmp = new Float32Array(a.length), n = 1 / (r * 2 + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let x = -r; x <= r; x++) s += a[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[row + x] = s * n; s += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { a[y * w + x] = s * n; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
  }
  return a;
}

const inBox = (x: number, y: number, box: FrostContent["box"], pad: number, w: number, h: number) =>
  x > box[0] * w - pad && x < (box[0] + box[2]) * w + pad && y > box[1] * h - pad && y < (box[1] + box[3]) * h + pad;

/** The parts that stay the same whatever is written: sweeps, rosettes, border and sprinkles. */
export function pipeGround(w: number, h: number, box: FrostContent["box"], layout: FrostLayout, clear: FrostContent["box"][] = []) {
  const busy = (x: number, y: number, pad: number) => [box, ...clear].some((b) => inBox(x, y, b, pad, w, h));
  const k = Math.max(0.55, w / 1100), r = rng(layout.seed);
  const [sweepC, sweep] = canvas(w, h);
  sweep.fillStyle = "rgb(128,128,128)";
  sweep.fillRect(0, 0, w, h);
  sweep.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const cx = r() * w * 1.2 - w * 0.1, cy = r() * h * 1.4 - h * 0.2, rad = (60 + r() * 240) * k, a0 = r() * Math.PI * 2;
    sweep.strokeStyle = r() > 0.45 ? "rgba(255,255,255,.3)" : "rgba(0,0,0,.24)";
    sweep.lineWidth = (10 + r() * 34) * k;
    sweep.beginPath();
    sweep.arc(cx, cy, rad, a0, a0 + 0.7 + r() * 1.5);
    sweep.stroke();
  }
  const px = sweep.getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) height[i] = (px[i * 4] / 255 - 0.5) * 0.34;
  blur(height, w, h, Math.round(5 * k));
  blur(height, w, h, Math.round(4 * k));
  for (let i = 0; i < w * h; i++) height[i] += 0.3;
  sweepC.width = 0;

  // a dome of piped frosting with a star nozzle's ridges, spiralling to a point
  const rosette = (cx: number, cy: number, R: number, turn: number) => {
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(h, cy + R); y++)
      for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(w, cx + R); x++) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / R;
        if (d >= 1) continue;
        const a = Math.atan2(dy, dx) * turn;
        const spiral = Math.sin(d * 10.5 - a), ridge = Math.sin(a * 8 + d * 9);
        const dome = Math.sqrt(1 - d * d) * (0.44 + 0.13 * spiral + 0.04 * ridge) + (1 - d) * 0.08;
        const i = y * w + x;
        height[i] = Math.max(height[i], 0.3 + dome);
      }
  };
  const corners: [number, number, number][] = [[0.045, 0.13, 0.062], [0.955, 0.84, 0.078], [0.9, 0.11, 0.046], [0.06, 0.9, 0.05], [0.985, 0.34, 0.036]];
  corners.forEach(([x, y, size], i) => {
    const R = Math.max(22, size * w);
    if (!busy(x * w, y * h, R * 0.7)) rosette(x * w, y * h, R, i % 2 ? -1 : 1);
  });

  // a shell border: teardrops piped one after another round the edge
  if (layout.border) {
    const step = 30 * k, a = 20 * k, b = 11.5 * k;
    const shell = (cx: number, cy: number, ux: number, uy: number) => {
      for (let y = Math.max(0, Math.floor(cy - a)); y < Math.min(h, cy + a); y++)
        for (let x = Math.max(0, Math.floor(cx - a)); x < Math.min(w, cx + a); x++) {
          const u = ((x - cx) * ux + (y - cy) * uy) / a, v = (-(x - cx) * uy + (y - cy) * ux) / b;
          const taper = 1 - Math.max(0, -u) * 0.55;
          const d = u * u + (v / taper) * (v / taper);
          if (d >= 1) continue;
          const i = y * w + x;
          height[i] = Math.max(height[i], 0.3 + Math.sqrt(1 - d) * (0.34 + 0.035 * Math.sin(v * 9)));
        }
    };
    for (let x = step; x < w; x += step) { shell(x, b * 0.9, 1, 0); shell(w - x, h - b * 0.9, -1, 0); }
    for (let y = step; y < h - step * 0.5; y += step) { shell(w - b * 0.9, y, 0, 1); shell(b * 0.9, h - y, 0, -1); }
  }

  // sprinkles, kept off the words
  const [decor, dg] = canvas(w, h), [bumpC, bg] = canvas(w, h);
  bg.fillStyle = "#000";
  bg.fillRect(0, 0, w, h);
  dg.lineCap = bg.lineCap = "round";
  const count = Math.min(130, Math.round((w * h) / (6200 * k * k)));
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, ang = r() * Math.PI, len = (7 + r() * 5) * k, thick = 4.6 * k;
    if (busy(x, y, 16 * k)) continue;
    for (const [g, style] of [[dg, SPRINKLE[Math.floor(r() * SPRINKLE.length)]], [bg, "#fff"]] as const) {
      g.strokeStyle = style;
      g.lineWidth = thick;
      g.beginPath();
      g.moveTo(x - (Math.cos(ang) * len) / 2, y - (Math.sin(ang) * len) / 2);
      g.lineTo(x + (Math.cos(ang) * len) / 2, y + (Math.sin(ang) * len) / 2);
      g.stroke();
    }
  }
  const bp = bg.getImageData(0, 0, w, h).data;
  const bump = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) bump[i] = bp[i * 4] / 255;
  blur(bump, w, h, Math.max(1, Math.round(1.6 * k)));
  bumpC.width = 0;
  return { height, bump, decor };
}

/** Fit the words into their box, on up to three lines. */
function fit(g: CanvasRenderingContext2D, text: string, font: string, bw: number, bh: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lay = (size: number) => {
    g.font = `400 ${size}px ${font}`;
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > bw) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  for (let size = Math.min(bh * 0.62, bw * 0.24, 170); size > 24; size *= 0.94) {
    const lines = lay(size);
    if (lines.length <= 3 && lines.length * size * 1.04 <= bh && lines.every((l) => g.measureText(l).width <= bw)) return { size, lines };
  }
  const lines = lay(26).slice(0, 3);
  if (lines.length === 3) lines[2] = `${lines[2].replace(/\s+\S*$/, "")}…`;
  return { size: 26, lines };
}

/** Put the words and the ground together into the texture the shader reads. */
export function pipeWords(w: number, h: number, ground: ReturnType<typeof pipeGround>, content: FrostContent, layout: FrostLayout): Float32Array {
  const out = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { out[i * 4] = ground.height[i]; out[i * 4 + 3] = ground.bump[i]; }
  if (!content.text.trim()) return out;
  const [c, g] = canvas(w, h);
  const [bx, by, bw, bh] = [content.box[0] * w, content.box[1] * h, content.box[2] * w, content.box[3] * h];
  const { size, lines } = fit(g, content.text, layout.font, bw, bh);
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  g.fillStyle = g.strokeStyle = "#fff";
  g.textBaseline = "middle";
  g.textAlign = content.align === "center" ? "center" : "left";
  g.lineJoin = "round";
  g.lineWidth = size * 0.035; // a slightly fatter nozzle than the font
  const lineH = size * 1.04, top = by + (bh - lines.length * lineH) / 2;
  const x = content.align === "center" ? bx + bw / 2 : bx + size * 0.04;
  const widths = lines.map((line, i) => {
    g.strokeText(line, x, top + lineH * (i + 0.5));
    g.fillText(line, x, top + lineH * (i + 0.5));
    return g.measureText(line).width;
  });
  const data = g.getImageData(0, 0, w, h).data;
  const mask = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = data[i * 4] / 255;
  c.width = 0;
  const r = Math.max(2, Math.round(size * 0.05));
  const dome = blur(blur(Float32Array.from(mask), w, h, r), w, h, r);
  const edge = blur(Float32Array.from(mask), w, h, 1);
  for (let y = 0; y < h; y++) {
    const li = Math.max(0, Math.min(lines.length - 1, Math.floor((y - top) / lineH)));
    const left = content.align === "center" ? x - widths[li] / 2 : x;
    for (let px = 0; px < w; px++) {
      const i = y * w + px;
      out[i * 4 + 1] = Math.sqrt(Math.max(0, dome[i] * 1.3 - 0.14)) * Math.min(1, edge[i] * 1.6);
      out[i * 4 + 2] = (li + Math.max(0, Math.min(1, (px - left) / Math.max(1, widths[li])))) / lines.length;
    }
  }
  return out;
}
