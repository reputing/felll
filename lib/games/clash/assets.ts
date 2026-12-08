// Optional hand-made pixel art. Every fighter, portrait, ultimate cut-in and stage is drawn in code by default; drop PNGs into
// public/clash/ (see public/clash/ART_SPEC.md) and they replace the drawn version one by one. Anything that is missing falls back.
//
// The art is snapped to the game's pixel grid on load, so a sheet made at any whole multiple of the logical size (1x, 3x, 4x, 8x...)
// works, and slightly wobbly AI-made sheets are cleaned up by taking the majority colour of each logical pixel.
const FW = 64, FH = 72; // the fighter frame (same as gfx.ts; kept here so gfx can import this file without a cycle)

export type AssetKind = "chars" | "portraits" | "cutins" | "stages";
export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "");

interface Manifest { chars?: string[]; portraits?: string[]; cutins?: string[]; stages?: (number | string)[] }
let manifest: Manifest | null = null, manifestState: "idle" | "loading" | "done" = "idle";
const store = new Map<string, HTMLCanvasElement | null>(); // null = known to be missing
const pending = new Set<string>();
const BASE = "/clash/";

function loadManifest() {
  if (manifestState !== "idle" || typeof fetch === "undefined") return;
  manifestState = "loading";
  fetch(BASE + "manifest.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((m) => { manifest = m && typeof m === "object" ? m : {}; }).catch(() => { manifest = {}; }).finally(() => { manifestState = "done"; });
}

/** Cleans a loaded image up to exactly w x h logical pixels: majority colour per pixel, hard alpha. */
function snap(im: HTMLImageElement, w: number, h: number): HTMLCanvasElement {
  const sw = im.naturalWidth, sh = im.naturalHeight, src = document.createElement("canvas"); src.width = sw; src.height = sh;
  const sg = src.getContext("2d", { willReadFrequently: true })!; sg.drawImage(im, 0, 0);
  const sd = sg.getImageData(0, 0, sw, sh).data, out = document.createElement("canvas"); out.width = w; out.height = h;
  const og = out.getContext("2d")!, od = og.createImageData(w, h), kx = sw / w, ky = sh / h;
  const pts: [number, number][] = [[.5, .5], [.3, .3], [.7, .3], [.3, .7], [.7, .7]];
  const votes = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    votes.clear();
    let best = 0, bn = 0, br = 0, bg = 0, bb = 0;
    for (const [fx, fy] of pts) {
      const sx = Math.min(sw - 1, Math.floor((x + fx) * kx)), sy = Math.min(sh - 1, Math.floor((y + fy) * ky)), i = (sy * sw + sx) * 4;
      const a = sd[i + 3], k = a < 128 ? 0 : 1 + (((sd[i] >> 3) << 10) | ((sd[i + 1] >> 3) << 5) | (sd[i + 2] >> 3));
      let v = votes.get(k); if (!v) { v = { n: 0, r: sd[i], g: sd[i + 1], b: sd[i + 2] }; votes.set(k, v); }
      v.n++;
      if (v.n > bn) { bn = v.n; best = k; br = v.r; bg = v.g; bb = v.b; }
    }
    if (best) { const o = (y * w + x) * 4; od.data[o] = br; od.data[o + 1] = bg; od.data[o + 2] = bb; od.data[o + 3] = 255; }
  }
  og.putImageData(od, 0, 0);
  return out;
}

/** The snapped art for one asset, or null while it loads or if there is none. Safe to call every frame. */
export function asset(kind: AssetKind, name: string, w: number, h: number): HTMLCanvasElement | null {
  const k = kind + "/" + name, hit = store.get(k);
  if (hit !== undefined) return hit;
  if (typeof document === "undefined") return null;
  loadManifest();
  if (!manifest) return null;
  const list = manifest[kind] as (string | number)[] | undefined;
  if (!list || !list.map(String).includes(name)) { store.set(k, null); return null; }
  if (!pending.has(k)) {
    pending.add(k);
    const im = new Image();
    im.onload = () => { try { store.set(k, snap(im, w, h)); } catch { store.set(k, null); } };
    im.onerror = () => store.set(k, null);
    im.src = BASE + kind + "/" + name + ".png";
  }
  return null;
}

// ---- sprite sheet: 8 columns x 6 rows of 64x72 cells --------------------------------------------------------------------------------
export const COLS = 8, ROWS = 6;
export const CELL = {
  idle: 0, walk: 4, back: 8, jumpUp: 12, jumpDown: 13, block: 14, crouch: 15, punch: 16, kick: 19, uppercut: 22, sweep: 23,
  kiCharge: 24, kiFire: 25, specialWind: 26, specialGo: 27, ultWind: 28, ultGo: 29, throwGrab: 30, throwToss: 31,
  parry: 32, dash: 33, rollA: 34, rollB: 35, blink: 36, hit: 37, airHit: 38, down: 39, getUp: 40, koFall: 41, koLie: 42, winA: 43, winB: 44, airPunch: 45, airKick: 46, dive: 47,
} as const;

const cells = new Map<string, HTMLCanvasElement>();
/** One 64x72 frame of a fighter's sheet, or null if that fighter has no sheet (yet). Feet stand at (32, 66), facing right, like the drawn frames. */
export function sheetFrame(name: string, cell: number): HTMLCanvasElement | null {
  const sheet = asset("chars", slugOf(name), FW * COLS, FH * ROWS);
  if (!sheet) return null;
  const k = name + "#" + cell;
  let c = cells.get(k);
  if (!c) {
    c = document.createElement("canvas"); c.width = FW; c.height = FH;
    c.getContext("2d")!.drawImage(sheet, (cell % COLS) * FW, Math.floor(cell / COLS) * FH, FW, FH, 0, 0, FW, FH);
    cells.set(k, c);
  }
  return c;
}
export const hasSheet = (name: string) => !!asset("chars", slugOf(name), FW * COLS, FH * ROWS);

export const portraitArt = (name: string) => asset("portraits", slugOf(name), 28, 28);
export const cutinArt = (name: string) => asset("cutins", slugOf(name), 160, 90);
export const stageArt = (i: number) => asset("stages", String(i), 320, 180);

/** Which cell of the sheet a pose belongs to. `state` is the engine's pose name; p is progress through the move (0..1). */
export function cellFor(state: string, t: number, p: number, vy: number, grounded: boolean): number {
  switch (state) {
    case "walk": return CELL.walk + (Math.floor(t * 11) % 4);
    case "back": return CELL.back + (Math.floor(t * 11) % 4);
    case "jump": return vy < 0 ? CELL.jumpUp : CELL.jumpDown;
    case "block": return CELL.block;
    case "punch": return CELL.punch + (p < .34 ? 0 : p < .67 ? 1 : 2);
    case "kick": return CELL.kick + (p < .35 ? 0 : p < .7 ? 1 : 2);
    case "uppercut": return CELL.uppercut;
    case "sweep": return CELL.sweep;
    case "dive": return CELL.dive;
    case "airpunch": return CELL.airPunch;
    case "airkick": return CELL.airKick;
    case "blast": case "ki": return p < .45 ? CELL.kiCharge : CELL.kiFire;
    case "special": return p < .5 ? CELL.specialWind : CELL.specialGo;
    case "ult": return p < .6 ? CELL.ultWind : CELL.ultGo;
    case "throw": return p < .5 ? CELL.throwGrab : CELL.throwToss;
    case "parry": return CELL.parry;
    case "dash": case "rush": return CELL.dash;
    case "roll": return Math.floor(t * 14) % 2 ? CELL.rollB : CELL.rollA;
    case "hit": return CELL.hit;
    case "air": return CELL.airHit;
    case "down": return t < .42 ? CELL.down : CELL.getUp;
    case "ko": return grounded ? CELL.koLie : CELL.koFall;
    case "win": return Math.floor(t * 4) % 2 ? CELL.winB : CELL.winA;
    default: return CELL.idle + (Math.floor(t * 5) % 4);
  }
}
