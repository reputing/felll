// The pixel art: every fighter's sprite sheet, cut-in, animated ultimate, entrance and home scene, the portraits and the stages, from
// the anime-fighter-roster pack. scripts/clash-import.py stores it all at 1x under public/clash (the pack ships exact 3x upscales) and
// flattens each animation into a grid of frames. Anything still loading returns null, and callers just try again next frame.
const FW = 64, FH = 72; // the fighter frame (same as gfx.ts; kept here so gfx can import this file without a cycle)
const BASE = "/clash/";
/** columns of the portrait atlas (scripts/clash-import.py lays them out 20 to a row, in roster order) */
const PCOLS = 20;

const imgs = new Map<string, HTMLImageElement | null>();
/** Counts images first requested while `watchLate` is on (a match is running): each one is a first-time load that can stall a fight. */
export const lateLoads = { watch: false, n: 0, paths: [] as string[] };
/** A loaded image, or null while it loads (or if it failed). Safe to call every frame: the first call starts the download. */
export function img(path: string): HTMLImageElement | null {
  const im = imgs.get(path);
  if (im === undefined) {
    if (typeof Image === "undefined") return null;
    if (lateLoads.watch) { lateLoads.n++; if (lateLoads.paths.length < 20) lateLoads.paths.push(path); }
    const e = new Image(); e.decoding = "async";
    e.onerror = () => imgs.set(path, null);
    e.src = BASE + path; imgs.set(path, e);
    return null;
  }
  return im && im.complete && im.naturalWidth ? im : null;
}

// ---- generated drafts (public/clash/drafts, built by scripts/clash-drafts.py) ----------------------------------------------------------
// A draft sheet is only played when the manifest says it was checked and approved, and the original sheet in f/<slug>/ is always the
// fallback: a missing manifest, a missing or broken draft image, or ?drafts=off all give the original. ?drafts=all plays every draft that
// has a converted sheet (for judging them in a real match); the viewer is /clash/drafts/index.html.
export type DraftStatus = "approved" | "preview" | "rejected";
export interface DraftInfo { status: DraftStatus; ult: boolean; ultStatus: DraftStatus | "none"; n: string; notes: string[] }
let drafts: Map<string, DraftInfo> | null = null;
export const draftMode: "off" | "approved" | "all" = (() => {
  try { const m = /[?&]drafts=(\w+)/.exec(location.search)?.[1]; return m === "off" || m === "all" ? m : "approved"; } catch { return "approved"; }
})();
/** Fetches the draft manifest once. Missing is fine: nothing is a draft then. */
export function loadDrafts() {
  if (draftMode === "off" || typeof fetch === "undefined") return;
  fetch("/clash/drafts/manifest.json").then((r) => (r.ok ? r.json() : null)).then((d: { drafts: Record<string, DraftInfo> } | null) => {
    if (d?.drafts) drafts = new Map(Object.entries(d.drafts)); else draftsFailed = true;
  }).catch(() => { draftsFailed = true; /* no drafts: the original art plays */ });
}
const draftOk = (st: DraftStatus | "none" | undefined) => st === "approved" || (draftMode === "all" && st !== undefined && st !== "none");
/** Whether this fighter plays a draft sheet right now. False while the manifest is still loading, and again if the draft image failed. */
export function usingDraft(slug: string | undefined): boolean {
  if (!slug || draftMode === "off") return false;
  const d = drafts?.get(slug);
  return !!d && draftOk(d.status) && imgs.get(`drafts/${slug}/sheet.png`) !== null;
}
const sheetPath = (slug: string) => (usingDraft(slug) ? `drafts/${slug}/sheet.png` : `f/${slug}/sheet.png`);
/** A fighter's keyframe sheet for the ultimate (4x4 keyframes of 320x180), or null when there is none, it is not approved, or it is still loading. */
export function draftUlt(slug: string | undefined): HTMLImageElement | null {
  const d = slug ? drafts?.get(slug) : undefined;
  if (!slug || !d?.ult || draftMode === "off" || !draftOk(d.ultStatus)) return null;
  return img(`drafts/${slug}/ult.png`);
}

// ---- sprite sheet: 8 columns x 6 rows of 64x72 cells --------------------------------------------------------------------------------
export const COLS = 8, ROWS = 6;
export const CELL = {
  idle: 0, walk: 4, back: 8, jumpUp: 12, jumpDown: 13, block: 14, crouch: 15, punch: 16, kick: 19, uppercut: 22, sweep: 23,
  kiCharge: 24, kiFire: 25, specialWind: 26, specialGo: 27, ultWind: 28, ultGo: 29, throwGrab: 30, throwToss: 31,
  /** row 7, only on rebuilt sheets: the aimed-rifle frame (see hasCell) */
  aim: 48,
  parry: 32, dash: 33, rollA: 34, rollB: 35, blink: 36, hit: 37, airHit: 38, down: 39, getUp: 40, koFall: 41, koLie: 42, winA: 43, winB: 44, airPunch: 45, airKick: 46, dive: 47,
} as const;

const cells = new Map<string, HTMLCanvasElement>();
/** One 64x72 frame of a fighter's sheet, or null while it loads. Feet stand at (32, 66), facing right, like the drawn frames. */
export function sheetFrame(slug: string | undefined, cell: number): HTMLCanvasElement | null {
  if (!slug) return null;
  const path = sheetPath(slug), sheet = img(path);
  if (!sheet) return null;
  const k = path + "#" + cell;
  let c = cells.get(k);
  if (!c) {
    c = document.createElement("canvas"); c.width = FW; c.height = FH;
    c.getContext("2d")!.drawImage(sheet, (cell % COLS) * FW, Math.floor(cell / COLS) * FH, FW, FH, 0, 0, FW, FH);
    cells.set(k, c);
  }
  return c;
}
/** One frame of a fighter's attack strips (f/<slug>/atk.png: eight 64x72 frames a row, one row per normal-attack
 *  route), or null if the fighter has none or it is still loading. Same anchor as the sheet. */
export function atkFrame(slug: string | undefined, row: number, col: number): HTMLCanvasElement | null {
  // the attack strips were drawn for the original sheet; next to a draft sheet they would show the old drawing mid-swing, so a draft plays its own cells
  if (!slug || usingDraft(slug)) return null;
  const sheet = img(`f/${slug}/atk.png`);
  if (!sheet || (row + 1) * FH > sheet.naturalHeight) return null;
  const k = slug + "@" + row + "," + col;
  let c = cells.get(k);
  if (!c) {
    c = document.createElement("canvas"); c.width = FW; c.height = FH;
    c.getContext("2d")!.drawImage(sheet, col * FW, row * FH, FW, FH, 0, 0, FW, FH);
    cells.set(k, c);
  }
  return c;
}
/** Whether a fighter's sheet has this cell: the aim row exists only on sheets the kitbash rebuilt. */
export function hasCell(slug: string | undefined, cell: number): boolean {
  const sheet = slug ? img(sheetPath(slug)) : null;
  return !!sheet && sheet.naturalHeight >= (Math.floor(cell / COLS) + 1) * FH;
}
/** Starts loading everything a fighter needs in a match, so the ultimate and entrance are ready when they play. */
export function preload(slug: string | undefined) {
  if (!slug) return;
  for (const f of ["sheet", "atk", "cutin"]) img(`f/${slug}/${f}.png`);
  // an approved draft sheet (and its ultimate keyframes) loads now too, so nothing is fetched for the first time mid-fight
  const d = drafts?.get(slug);
  if (d && draftOk(d.status)) img(`drafts/${slug}/sheet.png`);
  if (d?.ult && draftOk(d.ultStatus)) img(`drafts/${slug}/ult.png`);
}

const ports = new Map<number, HTMLCanvasElement>();
/** A 28x28 portrait from the atlas, by roster index. */
// ---- head icons (scripts/clash-icons.py): cell i of icons.png is form i; icons.json lists the forms that have one
let icons: { size: number; cols: number; have: Set<number> } | null = null;
export function loadIcons() {
  fetch("/clash/icons.json").then((r) => (r.ok ? r.json() : null)).then((d: { size: number; cols: number; have: number[] } | null) => {
    if (d?.have?.length) { icons = { size: d.size, cols: d.cols, have: new Set(d.have) }; img("icons.png"); }
  }).catch(() => { /* no icons yet: the pack portraits stand in */ });
}
/** Draws form idx's head icon with its top-left at x, y (mirrored when flip). False when it has none (or it is still loading). */
export function drawIcon(g: CanvasRenderingContext2D, idx: number, x: number, y: number, flip = false): boolean {
  const a = icons?.have.has(idx) ? img("icons.png") : null;
  if (!a || !icons) return false;
  const S = icons.size, sx = (idx % icons.cols) * S, sy = Math.floor(idx / icons.cols) * S;
  if (flip) { g.save(); g.translate(x + S, y); g.scale(-1, 1); g.drawImage(a, sx, sy, S, S, 0, 0, S, S); g.restore(); }
  else g.drawImage(a, sx, sy, S, S, x, y, S, S);
  return true;
}
/** Hit effects (fx.png): rows 0 spark, 1 slash, 2 blast, 3 flame; 4 frames each, a big (40px) and a small (26px) set. */
export const FX_ROW = { spark: 0, slash: 1, blast: 2, flame: 3 } as const;
export function drawFxSprite(g: CanvasRenderingContext2D, row: number, frame: number, big: boolean, cx: number, cy: number, flip = false): boolean {
  const a = img("fx.png"); if (!a) return false;
  const sz = big ? 40 : 26, sx = frame * 40, sy = ((big ? 0 : 4) + row) * 40, x = Math.round(cx - sz / 2), y = Math.round(cy - sz / 2);
  if (flip) { g.save(); g.translate(x + sz, y); g.scale(-1, 1); g.drawImage(a, sx, sy, sz, sz, 0, 0, sz, sz); g.restore(); }
  else g.drawImage(a, sx, sy, sz, sz, x, y, sz, sz);
  return true;
}

export function portraitArt(idx: number): HTMLCanvasElement | null {
  const atlas = img("portraits.png");
  if (!atlas) return null;
  let c = ports.get(idx);
  if (!c) {
    c = document.createElement("canvas"); c.width = 28; c.height = 28;
    c.getContext("2d")!.drawImage(atlas, (idx % PCOLS) * 28, Math.floor(idx / PCOLS) * 28, 28, 28, 0, 0, 28, 28);
    ports.set(idx, c);
  }
  return c;
}
export const cutinArt = (slug: string | undefined) => (slug ? img(`f/${slug}/cutin.png`) : null);
export const stageArt = (i: number) => img(`stages/${i}/stage.png`);
export const propArt = (i: number, file: string) => img(`stages/${i}/${file}`);

/** Which frame of an animation is showing `ms` milliseconds in, given each frame's duration. Holds the last frame after the end. */
export function frameAt(ms: number[], t: number): number {
  let acc = 0;
  for (let i = 0; i < ms.length; i++) { acc += ms[i]; if (t < acc) return i; }
  return ms.length - 1;
}
export const animLen = (ms: number[]) => ms.reduce((a, b) => a + b, 0);
/**
 * Draws frame `i` of one of a fighter's animations ("ult", "entr" or "home": w x h frames, `cols` to a row) with its top-left at (x, y)
 * at `scale`, mirrored when `flip`. Returns false while the art is still loading.
 */
export function drawAnim(g: CanvasRenderingContext2D, slug: string, kind: "ult" | "entr" | "home", i: number, cols: number, w: number, h: number, x: number, y: number, scale = 1, flip = false): boolean {
  const im = img(`f/${slug}/${kind}.png`);
  if (!im) return false;
  const sx = (i % cols) * w, sy = Math.floor(i / cols) * h;
  if (flip) { g.save(); g.translate(x + w * scale, y); g.scale(-1, 1); g.drawImage(im, sx, sy, w, h, 0, 0, w * scale, h * scale); g.restore(); }
  else g.drawImage(im, sx, sy, w, h, x, y, w * scale, h * scale);
  return true;
}

/** Which cell of the sheet a pose belongs to. `state` is the engine's pose name; p is progress through the move (0..1). */
export function cellFor(state: string, t: number, p: number, vy: number, grounded: boolean): number {
  switch (state) {
    case "walk": return CELL.walk + (Math.floor(t * 11) % 4);
    case "back": return CELL.back + (Math.floor(t * 11) % 4);
    case "jump": return vy < 0 ? CELL.jumpUp : CELL.jumpDown;
    case "block": return CELL.block;
    case "crouch": return CELL.crouch;
    case "punch": return CELL.punch + (p < .34 ? 0 : p < .67 ? 1 : 2);
    case "kick": return CELL.kick + (p < .35 ? 0 : p < .7 ? 1 : 2);
    case "uppercut": return CELL.uppercut;
    case "sweep": return CELL.sweep;
    case "dive": return CELL.dive;
    case "airpunch": return CELL.airPunch;
    case "airkick": return CELL.airKick;
    case "blast": case "ki": return p < .45 ? CELL.kiCharge : CELL.kiFire;
    case "charge": return CELL.kiCharge;
    case "special": return p < .5 ? CELL.specialWind : CELL.specialGo;
    case "ult": return p < .6 ? CELL.ultWind : CELL.ultGo;
    case "throw": return p < .5 ? CELL.throwGrab : CELL.throwToss;
    case "parry": return CELL.parry;
    case "dash": case "rush": return CELL.dash;
    case "blink": return CELL.blink;
    case "roll": return Math.floor(t * 14) % 2 ? CELL.rollB : CELL.rollA;
    case "hit": return CELL.hit;
    case "air": return CELL.airHit;
    case "down": return t < .42 ? CELL.down : CELL.getUp;
    case "ko": return grounded ? CELL.koLie : CELL.koFall;
    case "win": return Math.floor(t * 4) % 2 ? CELL.winB : CELL.winA;
    default: return CELL.idle + (Math.floor(t * 5) % 4);
  }
}

/** True once the draft manifest has answered (or drafts are off), so every client agrees on which sheets a fighter plays. */
export const draftsSettled = () => draftMode === "off" || drafts !== null || draftsFailed;
let draftsFailed = false;
/** Online play needs both screens to see the same art state (a sheet that is loaded or has failed, never half way), because what a fighter can do depends on its cells. */
export function settled(slug: string | undefined): boolean {
  if (!slug) return true;
  preload(slug);
  const d = drafts?.get(slug);
  const paths = [`f/${slug}/sheet.png`, `f/${slug}/atk.png`];
  if (d && draftOk(d.status)) paths.push(`drafts/${slug}/sheet.png`);
  if (d?.ult && draftOk(d.ultStatus)) paths.push(`drafts/${slug}/ult.png`);
  return paths.every((p) => { const e = imgs.get(p); return e === null || (e !== undefined && e.complete); });
}
