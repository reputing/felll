// The fight itself: fighters, hit resolution (block, parry, throw), projectiles, beams, ultimates with their cut-ins, the CPU, and the HUD.
// Everything runs on a 320x180 logical canvas at a fixed 60 Hz step.
import { rng, rand } from "./rng";
import { GROUND, SW, SH, getStage, fighterFrame, poseFor, portrait, silhouette, OX, OY, type Stage } from "./gfx";
import { hsl, css } from "./gfx-core";
import { SKINS, packStage, nextForm, type Char, type PackProp } from "./roster";
import { traits, BAR_COLS, type Traits, type Gun } from "./traits";
import { drawCutscene } from "./cutscenes";
import { sheetFrame, cellFor, cutinArt, stageArt, propArt, preload, drawAnim, frameAt, animLen, drawFxSprite, FX_ROW, hasCell, CELL, atkFrame, usingDraft, draftUlt } from "./assets";
import { text, textC, textW } from "./font";
import { blastMove, kickMove, punchMove, specialMove, ultMove, throwMove, packMoves, ultDamage, NORMALS, type Move, type Ev, type Shape } from "./moves";
import { keyName, type Settings } from "./settings";
import { newInp, BUFFER, type Inp, type Input } from "./input";
import type { Audio8 } from "./audio";
import { pickVariant, seeded, ultFilm } from "./variant";
import { StageDirector, type StageDef, type StageCtx } from "./stageev";

const G = 900, WALL_L = 14, WALL_R = 306, EDGE_L = 34, EDGE_R = 286;
/** movement speeds in px/s (times the fighter's speed stat), and how many air hits a juggle takes before it ends in a knockdown */
const WALK = 88, RUN = 210, DASH = 310, BACKDASH = 250, JUGGLE_MAX = 12;
/** combo ranks: the hit count each starts at, its name and colour ("" = rainbow) */
const RANKS: [number, string, string][] = [[3, "NICE", "#c9ffd8"], [6, "GREAT", "#c9ffd8"], [10, "AWESOME", "#fff3a0"], [15, "INSANE", "#ff9f5c"], [20, "CRAZY", "#ff6f8a"], [30, "GODLIKE", ""], [40, "LEGENDARY", ""], [50, "UNREAL", ""]];
/** Share of the super meter a fighter keeps from each gain, and how much faster than its source art an ultimate plays. */
/** fighters whose ultimate frame (cell ultGo) is a hand-made pixel pose, shown during the charge-up of the live ultimate. Add a slug here when scripts/clash-ultpose.py puts a pose in its sheet. */
const ULT_POSED = new Set(["subaru", "gokubase", "naruto", "luffy", "gojoblindfold"]);
/** keyframe ultimates (assets.draftUlt): 16 keyframes, each held this long before it blends into the next */
export const DRAFT_KEYS = 16, DRAFT_STEP = .21;
export const ULT_BUILD = .55 / 1.6, ULT_SPEED = 1.3; // ultimates build about twice as fast as before (was a third of the old rate)
/** Every fighter has twice the health they used to; damage is unchanged, so fights last about twice as long. */
export const HP_MUL = 2;
/** The AI-made anime knockout and ultimate MP4s are switched off: ultimates play live in pixels until real ones exist. */
export const USE_FILMS = false;
type St = "idle" | "walk" | "back" | "run" | "jump" | "block" | "punch" | "kick" | "blast" | "special" | "ult" | "throw" | "dash" | "dodge" | "hit" | "air" | "down" | "ko" | "win";
const FREE: St[] = ["idle", "walk", "back", "run", "jump", "block"];
/** What the arena does to you. Walls bounce you, cliffs and lava let you be kicked off, ice is slippery, and some stages throw things at you. */
interface StageFx { edge: "wall" | "cliff" | "lava"; electric?: boolean; ice?: boolean; haz?: "bolt" | "geyser" | "rock" | "meteor"; tint: string }
const STAGE_FX: StageFx[] = [
  { edge: "wall", tint: "#ffb27a" }, { edge: "wall", tint: "#7a8cff" }, { edge: "cliff", haz: "bolt", tint: "#8fd2ff" }, { edge: "wall", electric: true, tint: "#ff6fd8" },
  { edge: "wall", tint: "#ffb0c8" }, { edge: "lava", haz: "geyser", tint: "#ff7a2a" }, { edge: "wall", ice: true, haz: "rock", tint: "#aeeaff" }, { edge: "cliff", haz: "meteor", tint: "#b49cff" },
];
const rnd = (a = 1) => rand() * a;
const DOT_COL: Record<string, string> = { burn: "#ff9a3a", poison: "#8ff08a", freeze: "#bfeaff", slow: "#c9b8ff" };
let EMPTY: HTMLCanvasElement | null = null;
const empty = () => (EMPTY ??= Object.assign(document.createElement("canvas"), { width: 64, height: 72 }));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const shrink = (v: number, d: number) => (Math.abs(v) <= d ? 0 : v - Math.sign(v) * d);

interface Hit { dmg: number; kb: number; stun: number; hs?: number; heavy?: boolean; launch?: number; unb?: boolean; chip?: number; drain?: number; throw?: boolean; ht?: "high" | "mid" | "low"; slam?: boolean; kd?: boolean; noScale?: boolean; trade?: boolean }
interface AI { think: number; dir: -1 | 0 | 1; block: number; seen: number; jumpWait: number; chain: number; mash: number }
type HitEv = Extract<Ev, { k: "hit" }>;

/** Which attack-strip row each normal plays (the pack's rows: the four chain hits, then forward, down, back, air). */
const ATK_ROW = new Map<Move, number>([
  [NORMALS.p1, 0], [NORMALS.p2, 1], [NORMALS.p3, 2], [NORMALS.p4, 3], [NORMALS.k1, 1], [NORMALS.k2, 2], [NORMALS.k3, 3],
  [NORMALS.smash, 4], [NORMALS.lunge, 4], [NORMALS.up, 5], [NORMALS.sweep, 5],
  [NORMALS.airp, 7], [NORMALS.airk, 7], [NORMALS.spike, 7], [NORMALS.dive, 7],
]);

class Fighter {
  x = 0; y = GROUND; vx = 0; vy = 0; face: 1 | -1 = 1;
  maxHp: number; hp: number; ghost: number; ki = 100; meter = 0;
  state: St = "idle"; t = 0; move: Move | null = null; evI = 0; stun = 0; inv = 0; flash = 0; flashCol = "#fff"; connected = false; serial = 0;
  active: { ev: HitEv; until: number }[] = [];
  dashV = 0; dashT = 0; afterT = 0; dodgeDur = 0;
  /** the swapped-in gun: seconds of spray left, cooldown, and the fire-rate accumulator */
  gunT = 0; gunCd = 0; gunAcc = 0;
  /** an aimed shot: seconds of laser left, its target, cooldown */
  aimT = 0; aimAt: Fighter | null = null; snipeCd = 0;
  gotHit = 0; combo = 0; comboT = 0; comboPop = 0; comboDmg = 0; rankPop = 0;
  healCap = 0; jumps = 0; airDash = true; stall = 3; jumpHold = false; chainP = 0; chainK = 0; juggle = 0; bounced = false; wallBounced = false; slam = false; falling = false; qHold = 0; tagCd = 0; assistCd = 0;
  parryT = 0; parryCd = 0; glow = 0; aura = 0;
  /** pack moves: super armour, a counter stance, a timed buff, the status effect the next hit applies, and effects on this fighter */
  armor = 0; armorT = 0; counterT = 0; counterEv: Ev[] | null = null; buffT = 0; buffSpd = 0; buffDef = 0;
  debuffNext: { eff: string; amt: number; s: number } | null = null; dot: { eff: string; amt: number; t: number; max: number } | null = null; floatT = 0; stopT = 0;
  tap = { left: -9, right: -9 };
  /** a dash that came out of a connected hit: attacks from it carry on the string instead of starting a new one */
  chase = false;
  /** a perfect guard pressed while being comboed (the burst window), and how many times they have been hit while down this combo */
  burstT = 0; otg = 0;
  /** guard meter (blocking fills it, a full one is a guard crush), the throw-tech window, EX and link damage timers, the Roman cancel glow,
   *  when a guard was last pressed and a move last ended, and how long a knockdown has been held */
  /** gimmick state (gimTick / gimE / gimFire): a deleted move, scrambled inputs, held bullets, a save point, anxiety, the box, invisibility,
   *  harmless hits left, the first-attacker mark, the pod timer, E locked, the mech */
  lockName: string | null = null; lockT = 0; lastMove = ""; scr: { t: number; map: string[] } | null = null; holdT = 0; saved: { x: number; hp: number } | null = null; rewound = false; eCd = 0;
  pasCd = 0; pasT = 0; pasHp = 0; loreN = 0; loreT = 0; kitCd = 0; drainT = 0; buffNext = 0; cloneUsed = false; blitzCd = 0; luck = 0; ultN = 1; ultVar = 1; anx = 0; boxT = 0; invisT = 0; invisCd = 6; dud = 0; loveT = 0; podAcc = 0; noE = 0; mechT = 0;
  guardM = 0; techT = 0; exT = 0; linkT = 0; rcT = 0; guardAt = -9; lastEnd = -9; wakeD = 0;
  /** the form gauge: fills with time and with damage dealt and taken; full, the form key goes to the next form (each one fills slower) */
  formG = 0; formTier = 0; nx: Char | null = null;
  ai: AI | null = null; inp: Inp = newInp();
  mv!: { punch: Move; kick: Move; blast: Move; special: Move; special2: Move; ult: Move };
  col!: { b: string; l: string; d: string; w: string };
  /** the form picked on the select screen. Transformations last the whole match. */
  base: Char;
  /** speed, damage, health bars and what happens on a knockout (traits.ts) */
  tr!: Traits;
  /** revives left this match, whether the death form has been used, the health bar they are on */
  revives = 0; deathUsed = false; layer = 0;
  /** knocked out of a three-way round: the others fight on */
  out = false;
  constructor(public ch: Char, public pl: number) {
    this.base = ch; this.setChar(ch);
    this.maxHp = this.hp = this.ghost = Math.round(ch.hp * this.tr.hpMul * HP_MUL);
    this.revives = this.tr.revive?.[0] ?? 0;
  }
  /** Moves and colours for a character (also used when transforming into another form mid-fight). */
  setChar(ch: Char) {
    this.ch = ch;
    const pm = packMoves(ch), sp = specialMove(ch);
    this.mv = pm ? { punch: punchMove, kick: kickMove, ...pm } : { punch: punchMove, kick: kickMove, blast: blastMove(ch), special: sp, special2: sp, ult: ultMove(ch) };
    const c = (l: number, s = 1) => { const r = hsl(ch.elem.hue, Math.min(1, ch.elem.sat * s), l); return `rgb(${r[0]},${r[1]},${r[2]})`; };
    this.col = { b: c(.58), l: c(.8, .8), d: c(.34), w: c(.95, .3) };
    this.nx = nextForm(ch);
    this.tr = traits(ch);
  }
  /** Damage out: the trait's, plus 6% for every form reached this match (up to four). */
  get pow() { return this.tr.dmg * (1 + Math.min(4, this.formTier) * .06); }
  /** Damage in: 3% less for every form reached (up to four). Stronger, never untouchable. */
  get guard() { return 1 - Math.min(4, this.formTier) * .03; }
  get grounded() { return this.y >= GROUND; }
  get free() { return FREE.includes(this.state); }
}

interface Proj { /** held in the air until its owner's time stop ends */ hold?: boolean; owner: Fighter; x: number; y: number; vx: number; vy: number; dmg: number; r: number; shape: Shape; life: number; pierce: boolean; homing: boolean; heavy: boolean; hit: boolean; t: number; ult: boolean }
interface Beam { owner: Fighter; oy: number; len: number; h: number; d: number; dmg: number; tick: number; acc: number; t: number }
interface Haz { kind: "pillar" | "meteor" | "bolt" | "geyser" | "rock" | "trap" | "summon"; owner: Fighter | null; x: number; t: number; delay: number; dmg: number; w: number; done: boolean; sx: number; life?: number; hits?: number; every?: number; acc?: number }
/** A breakable piece of a pack stage. Cliff lips that break take the floor with them. */
interface Prop { d: PackProp; hp: number; broken: boolean; shake: number }
interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number }
interface Fx { kind: "slash" | "ring" | "star" | "text" | "spr"; x: number; y: number; t: number; max: number; a: number; c: string; r?: number; s?: string; row?: number; big?: boolean; flip?: boolean }
interface Ghost { img: HTMLCanvasElement; x: number; y: number; face: number; t: number; max: number }

export interface MatchOpts { /** two humans (sides 0 and 1) against a boss CPU (side 2) with five times the life; one round */ coop?: boolean; /** practice room: no timer or knockouts, a dummy that does what you set, frame data and hitboxes */ training?: boolean; /** whether a knockout film is loaded enough to play at once */ filmReady?: (src: string) => boolean; chars: Char[]; /** tag team: two fighters per side, the first one starts. Three sides is the 1v1v1 free-for-all. */ teams?: Char[][]; cpu: boolean[]; stage: number; settings: Settings; audio: Audio8; input: Input; onEnd: (winner: number) => void; /** seeds the cinematic variant rolls, so a replay picks the same ones */ seed?: number; /** online lockstep: everything random in the sim draws from one stream seeded by seed */ net?: boolean }

export class Match {
  fs: Fighter[]; bench: (Fighter | null)[] = []; /** the rest of each team in rotation order: Q sends the front one in and the one leaving goes to the back */ queue: Fighter[][] = []; assistT: number[] = []; assists: { f: Fighter; pl: number; t: number; x0: number; x1: number; hit: boolean; gt: number }[] = []; team: Fighter[][]; pendingTag: number[] = [];
  projs: Proj[] = []; beams: Beam[] = []; haz: Haz[] = []; parts: Part[] = []; fxs: Fx[] = []; ghosts: Ghost[] = [];
  phase: "intro" | "fight" | "ko" | "roundend" | "done" = "intro"; pt = 0; round = 1; wins: number[] = [];
  timer: number; clock = 0; hitstop = 0; slow = 1; slowT = 0; shake = 0; flashA = 0; flashC = "255,255,255";
  fx: StageFx = STAGE_FX[0]; clash: { a: Fighter; b: Fighter; t: number; bar: number; dur: number; seed: number; ult?: boolean } | null = null; clashCd = 0; envT = 5;
  /** an ultimate on screen: "cut" is the cut-in flash before it (or the old drawn cutscene), "anim" the animated ultimate itself */
  /** training mode: dummy behaviour, hitboxes on or off, the last combo, and the last block's frame advantage */
  /** the arena rule Monika's Edit has rewritten, for how long; the dark Mai's ultimate pulls over the arena */
  /** seeded roll for ultimate cinematics, and every pick so far (for a replay or netplay to check) */
  vrng: () => number = seeded(0); ultLog: { pl: number; slug: string; ult: number; variant: number }[] = [];
  /** the stage's own events (stageev.ts) */
  dir: StageDirector | null = null;
  rule: "" | "float" | "heavy" | "mirror" | "timer" = ""; ruleT = 0; dark = 0; hush = false;
  dummy: "stand" | "block" | "crouch" | "jump" | "replay" | "cpu" = "stand"; /** C records what P1 does (up to ten seconds, relative to facing) and the dummy then plays it on a loop */ rec: Record<string, boolean>[] = []; recOn = false; recI = 0; trBest = 0; boxes = true; trainIdle = 0; trLast = { hits: 0, dmg: 0 }; trAdv: number | null = null; trMove = "";
  cine: { f: Fighter; t: number; dur: number; /** plays the form's keyframe sheet (assets.draftUlt) instead of the pack animation */ draft?: boolean; kind?: "cut" | "anim" | "form"; v?: Fighter; dmg?: number; imp?: number[]; next?: number; fx?: number; vx?: number; fz?: number; last?: number; taps?: number; /** the punch flurry (drawFlurry) */ flurry?: boolean; /** a full-resolution knockout film the page plays over the canvas instead of the pixel ultimate */ film?: string } | null = null;
  props: Prop[] = []; edgeL = EDGE_L; edgeR = EDGE_R; entrLen = 0; domain: { owner: Fighter; t: number } | null = null; crack: { x: number; y: number; t: number } | null = null;
  /** a side, -1 none yet, -2 a draw */
  roundWinner = -1; banner = ""; bannerT = 0; stage: Stage; matchWinner = -1; ended = false; sfxFlag = 0;
  private embers: Part[] = [];

  private nrng: (() => number) | null = null;
  constructor(public o: MatchOpts) {
    if (o.net) { this.nrng = seeded(((o.seed ?? 1) ^ 0x9e3779b9) >>> 0); rng.sim = this.nrng; }
    this.vrng = seeded(o.seed ?? (rand() * 4294967296) >>> 0);
    const sides = o.teams ?? o.chars.map((c) => [c]);
    this.team = sides.map((t, i) => t.slice(0, 10).map((c) => new Fighter(c, i)));
    for (let i = 0; i < this.team.length; i++) for (const f of this.team[i]) { if (o.cpu[i]) f.ai = { think: .5, dir: 0, block: 0, seen: -1, jumpWait: 0, chain: 0, mash: 0 }; else f.inp = o.input.inp[i]; }
    this.fs = this.team.map((t) => t[0]); this.queue = this.team.map((t) => t.slice(1)); this.bench = this.queue.map((q) => q.find((x) => x.hp > 0) ?? null); this.assistT = this.team.map(() => 0); this.wins = this.team.map(() => 0);
    if (o.coop && this.team[2]) for (const f of this.team[2]) { f.maxHp = f.hp = f.ghost = Math.round(f.maxHp * 5); }
    for (const f of this.team.flat()) { preload(f.ch.slug); for (let c = nextForm(f.ch); c; c = nextForm(c)) preload(c.slug); } stageArt(o.stage);
    this.stage = getStage(o.stage); this.fx = ((ps) => (ps ? { edge: "wall" as const, ice: ps.surface === "ice", tint: "#ffffff" } : STAGE_FX[o.stage] ?? STAGE_FX[0]))(packStage(o.stage)); this.timer = o.settings.time || 99;
    for (let i = 0; i < 40; i++) this.embers.push({ x: rnd(SW), y: rnd(SH), vx: (rnd() - .5) * 8, vy: -4 - rnd(10), life: rnd(5), max: 5, c: "", s: 1, g: 0 });
    this.resetRound();
    rng.sim = null;
  }
  private get st() { return this.o.settings; }
  private sfx = (n: Parameters<Audio8["sfx"]>[0]) => { if (!this.hush) this.o.audio.sfx(n); };
  /** Who a fighter is up against: the other one, or in a three-way the nearest one still standing. */
  private other(f: Fighter) {
    if (this.fs.length === 2) return this.fs[1 - f.pl];
    let best: Fighter | null = null, bd = 1e9;
    for (const o of this.fs) if (o !== f && !o.out && !this.ally(f, o)) { const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * .5; if (d < bd) { bd = d; best = o; } }
    return best ?? this.fs.find((o) => o !== f)!;
  }
  /** Everyone a blow can land on, nearest first. */
  /** In a co-op boss fight the two humans are on one side. */
  private ally(a: Fighter, b: Fighter) { return !!this.o.coop && a !== b && a.pl !== 2 && b.pl !== 2; }
  private get rounds() { return this.o.coop ? 1 : this.o.settings.rounds; }
  private foes(f: Fighter) { return this.fs.length === 2 ? [this.fs[1 - f.pl]] : this.fs.filter((o) => o !== f && !o.out && !this.ally(f, o)).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x)); }
  /** A blow lands on its target, or in a three-way on whoever else is in the way. */
  private hitAny(f: Fighter, o: Fighter, e: HitEv) {
    if (this.tryHit(f, o, e)) return true;
    if (this.fs.length < 3) return false;
    for (const x of this.foes(f)) if (x !== o && this.tryHit(f, x, e)) return true;
    return false;
  }
  /** Where each side starts a round, facing the middle. */
  private startX(pl: number) { return this.fs.length === 3 ? [70, 160, 250][pl] : pl === 0 ? 100 : 220; }
  private startFace(pl: number) { return this.fs.length === 3 ? (pl === 2 ? -1 : 1) : pl === 0 ? 1 : -1; }

  resetRound() {
    for (let i = 0; i < this.team.length; i++) { this.fs[i] = this.team[i][0]; this.queue[i] = this.team[i].slice(1); this.bench[i] = this.queue[i].find((x) => x.hp > 0) ?? this.queue[i][0] ?? null; this.assistT[i] = 0; }
    this.assists = [];
    this.pendingTag = this.team.map(() => 0);
    const [a, b] = this.fs;
    for (const f of this.team.flat()) {
      f.x = this.startX(f.pl); f.y = GROUND; f.vx = f.vy = 0; f.face = this.startFace(f.pl); f.out = false; f.hp = f.ghost = f.maxHp; f.layer = f.tr.bars; f.ki = 100; f.state = "idle"; f.t = 0; f.move = null; f.active = [];
      f.stun = 0; f.inv = 0; f.flash = 0; f.dashT = 0; f.gotHit = 0; f.combo = 0; f.comboT = 0; f.parryT = 0; f.parryCd = 0; f.aura = 0; f.glow = 0;
      f.jumps = 0; f.airDash = true; f.stall = 4; f.chainP = f.chainK = 0; f.juggle = 0; f.bounced = f.wallBounced = f.slam = f.falling = false; f.comboDmg = 0; f.tagCd = f.assistCd = 0;
      f.armor = f.armorT = f.counterT = f.buffT = f.buffSpd = f.buffDef = f.floatT = f.stopT = 0; f.counterEv = null; f.debuffNext = null; f.dot = null; f.chase = false;
      // every round starts from the base fighter: forms (Gear 5), death forms, revives (return by death) and the form gauge do not carry over
      if (f.ch !== f.base) f.setChar(f.base); f.formTier = 0; f.formG = 0; f.deathUsed = false; f.revives = f.tr.revive?.[0] ?? 0; f.layer = f.tr.bars;
      f.pasCd = 4; f.pasT = 0; f.pasHp = f.hp; f.loreN = 0; f.loreT = 0; f.kitCd = 0; f.drainT = 0; f.buffNext = 0; f.cloneUsed = false; f.blitzCd = 0; f.lockT = 0; f.scr = null; f.holdT = 0; f.saved = null; f.rewound = false; f.eCd = 0; f.anx = 0; f.boxT = 0; f.invisT = 0; f.invisCd = 6; f.dud = 0; f.loveT = 0; f.noE = 0; f.mechT = 0; f.guardM = 0;
    }
    this.rule = ""; this.ruleT = 0; this.dark = 0;
    // the arena is rebuilt every round; the first round opens with both fighters' entrances
    const ps = packStage(this.o.stage);
    this.props = ps ? ps.objects.map((d) => ({ d, hp: d.hp, broken: false, shake: 0 })) : [];
    // both states of every prop now: the broken image used to be fetched the moment a prop broke, mid-fight
    for (const p of this.props) { propArt(this.o.stage, p.d.intact); propArt(this.o.stage, p.d.broken); }
    this.dir = ps?.events?.length || ps?.anim?.length ? new StageDirector(ps as StageDef) : null;
    this.edgeL = EDGE_L; this.edgeR = EDGE_R;
    // the pack's AI-made entrance clips are gone: every round opens straight on the ROUND banner until pixel entrances exist
    this.entrLen = 0;
    this.clash = null; this.clashCd = 0; this.envT = 4 + rnd(3);
    void a; void b;
    this.projs = []; this.beams = []; this.haz = []; this.fxs = []; this.ghosts = []; this.domain = null; this.crack = null; this.cine = null;
    this.phase = "intro"; this.pt = 0; this.timer = this.st.time || 99; this.roundWinner = -1; this.slow = 1; this.slowT = 0; this.sfxFlag = 0;
    this.banner = this.entrLen ? "" : `ROUND ${this.round}`; this.bannerT = 0;
  }

  // ---------------------------------------------------------------- update ------------------------------------------------
  update(dt: number) {
    rng.sim = this.nrng;
    try { this.simStep(dt); } finally { rng.sim = null; }
  }
  /** a hash of the state that matters, for catching desync online */
  checksum() {
    let h = 17;
    const mix = (n: number) => { h = (Math.imul(h, 31) + Math.round(n * 16)) | 0; };
    for (const f of this.team.flat()) { mix(f.x); mix(f.y); mix(f.hp); mix(f.meter ?? 0); }
    mix(this.timer); mix(this.roundWinner);
    return h >>> 0;
  }
  private simStep(dt: number) {
    this.clock += dt;
    this.updateParts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 2.2);
    if (this.cine) { this.updateCine(dt); return; }
    if (this.clash) { this.updateClash(dt); return; }
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    if (this.slowT > 0) { this.slowT -= dt; this.slow = .35; } else this.slow = 1;
    const sdt = dt * this.slow;
    this.pt += dt; this.bannerT += dt;
    if (this.ruleT > 0) { this.ruleT -= dt; if (this.ruleT <= 0) this.rule = ""; }
    if (this.dark > 0) this.dark -= dt;

    if (this.phase === "intro") {
      const t0 = this.entrLen;
      if (this.pt >= t0 && this.sfxFlag === 0) { this.sfxFlag = 1; this.sfx("round"); this.banner = `ROUND ${this.round}`; this.bannerT = 0; }
      if (this.pt > t0 + 1.3 && this.sfxFlag === 1) { this.sfxFlag = 2; this.sfx("fight"); this.banner = "FIGHT!"; this.bannerT = 0; }
      if (this.pt > t0 + 1.95) { this.phase = "fight"; this.pt = 0; }
    }
    const ctrl = this.phase === "fight";
    // ultimates are earned slowly: whatever a tick adds to the super bar (hits, blocks, combos, time) is scaled down here, in one
    // place, so no gain site can forget it. Saitama's takes four times longer still: he is the one who ends the round.
    const m0 = this.fs.map((f) => f.meter);
    // a speedster's own clock runs fast (moving, swinging, recovering from their own moves) but not while
    // they are being hit: their opponent's hitstun stays normal, so they get far more hits in a combo
    for (const f of this.fs) this.step(f, this.other(f), sdt * (f.tr.quick > 1 && f.stopT <= 0 && !this.canFall(f) ? f.tr.quick : 1), ctrl);
    this.pushApart();
    this.updateProjs(sdt); this.updateAssists(sdt); this.updateBeams(sdt); this.updateHaz(sdt); this.spawnEnv(sdt); this.updateProps(sdt); this.updateStage(sdt);
    this.clashCd = Math.max(0, this.clashCd - dt);
    for (let i = 0; i < this.team.length; i++) {
      for (const bn of this.queue[i]) if (bn.hp > 0 && bn.hp < bn.healCap) { bn.hp = Math.min(bn.healCap, bn.hp + 3 * sdt); bn.ghost = bn.hp; } // everyone on the bench slowly recovers
      this.assistT[i] = Math.max(0, this.assistT[i] - sdt);
      if (this.pendingTag[i] > 0 && this.phase === "fight") { this.pendingTag[i] -= sdt; if (this.pendingTag[i] <= 0) this.swapIn(i, this.fs[i], true); }
    }
    for (const f of this.fs) {
      f.ghost = f.ghost > f.hp ? Math.max(f.hp, f.ghost - 18 * sdt) : f.hp; if (f.comboT <= 0) f.combo = 0;
      // breaking one of the stacked health bars: a crack of shards in the bar's colour
      const layer = Math.max(0, Math.ceil(f.hp / (f.maxHp / f.tr.bars) - 1e-6));
      if (layer < f.layer && f.hp > 0) { const c = BAR_COLS[Math.min(5, f.layer - 1)][0]; this.burst(f.x, f.y - 30, 10, c, 120); this.sfx("block"); }
      f.layer = layer;
    }
    this.ambient(sdt);
    if (this.o.training) this.trainTick(dt);
    this.fs.forEach((f, i) => { const d = f.meter - m0[i]; if (d > 0) f.meter = Math.min(100, m0[i] + d * this.ultBuild(f)); });

    if (this.phase === "fight" && this.st.time > 0 && !this.o.training) {
      this.timer = this.rule === "timer" ? Math.min(this.st.time, this.timer + dt) : this.timer - dt;
      if (this.timer <= 0) { this.timer = 0; this.timeUp(); }
    }
    if (this.phase === "ko" && this.pt > 2.3) {
      this.phase = "roundend"; this.pt = 0;
      const w = this.roundWinner;
      if (w === -2) this.wins = this.wins.map((n) => n + 1); else if (w >= 0) this.wins[w]++;
      for (const f of this.fs) if (w === -2 || f.pl === w) { if (f.state !== "ko") { f.state = "win"; f.t = 0; f.move = null; f.vx = 0; } }
      const need = this.rounds;
      if (this.wins.some((n) => n >= need)) {
        const top = Math.max(...this.wins), lead = this.wins.flatMap((n, i) => (n === top ? [i] : []));
        this.matchWinner = lead.length > 1 ? -1 : lead[0];
        this.banner = this.matchWinner < 0 ? "DRAW GAME" : `${this.fs[this.matchWinner].ch.name} WINS`; this.bannerT = 0;
      } else { this.banner = w < 0 ? "DRAW" : `${this.fs[w].ch.name} TAKES IT`; this.bannerT = 0; }
    }
    if (this.phase === "roundend") {
      const over = this.wins.some((n) => n >= this.rounds);
      if (this.pt > (over ? 3 : 2.1)) {
        if (over) { this.phase = "done"; if (!this.ended) { this.ended = true; this.o.onEnd(this.matchWinner); } }
        else { this.round++; this.resetRound(); }
      }
    }
  }

  private timeUp() {
    const frac = this.team.map((t, i) => (this.fs[i].out ? -1 : t.reduce((n, f) => n + f.hp, 0) / t.reduce((n, f) => n + f.maxHp, 0)));
    const top = Math.max(...frac), lead = frac.flatMap((v, i) => (top - v < .002 ? [i] : []));
    this.roundWinner = lead.length > 1 ? -2 : lead[0];
    this.phase = "ko"; this.pt = 0; this.banner = "TIME UP"; this.bannerT = 0; this.sfx("ko");
    for (const f of this.fs) { f.move = null; f.active = []; this.beams = this.beams.filter((x) => x.owner !== f); }
  }

  // ---------------------------------------------------------------- fighter step ------------------------------------------
  private step(f: Fighter, o: Fighter, dt: number, ctrl: boolean) {
    f.t += dt; f.inv = Math.max(0, f.inv - dt); f.flash = Math.max(0, f.flash - dt); f.parryT = Math.max(0, f.parryT - dt);
    f.parryCd = Math.max(0, f.parryCd - dt); f.comboT -= dt; f.comboPop = Math.max(0, f.comboPop - dt); f.rankPop = Math.max(0, f.rankPop - dt); f.glow = Math.max(0, f.glow - dt); f.aura = Math.max(0, f.aura - dt);
    f.tagCd = Math.max(0, f.tagCd - dt); f.assistCd = Math.max(0, f.assistCd - dt);
    f.armorT = Math.max(0, f.armorT - dt); f.burstT = Math.max(0, f.burstT - dt); f.counterT = Math.max(0, f.counterT - dt); f.floatT = Math.max(0, f.floatT - dt);
    if (f.buffT > 0) { f.buffT -= dt; if (f.buffT <= 0) f.buffSpd = f.buffDef = 0; }
    if (f.dot) this.tickDot(f, o, dt);
    // stopped time: frozen mid-air, mid-swing, whatever they were doing
    if (f.stopT > 0) { f.stopT -= dt; return; }
    if (f.falling) { this.physics(f, o, dt); return; }
    if (f.ai && ctrl) this.think(f, o, dt);
    if (ctrl && this.phase === "fight") this.formGain(f, 2.6 * dt);
    if (f.scr) this.scramble(f, dt);
    f.kitCd = Math.max(0, f.kitCd - dt); f.drainT = Math.max(0, f.drainT - dt);
    this.gimDecay(f, dt); if (f.tr.gim) this.gimTick(f, o, dt); else if (f.tr.pas) this.pasTick(f, o, dt);
    if (f.tr.lore) this.loreTick(f, dt);
    // in the box: untouchable and still, until she acts or it runs out
    if (f.boxT > 0) {
      f.boxT -= dt; f.inv = Math.max(f.inv, .1); f.vx *= .8; f.meter = Math.max(0, f.meter - 8 * dt);
      const e = f.inp.edge; if (e.punch || e.kick || e.blast || e.special || e.up || f.meter <= 0) f.boxT = 0;
      if (f.boxT > 0) { f.state = "idle"; this.physics(f, o, dt); return; }
    }
    if (f.tr.gun) this.gunTick(f, dt);
    if (f.tr.snipe) this.snipeTick(f, dt);
    if (f.chase && f.grounded && f.state !== "dash") f.chase = false;
    if (f.free && f.gotHit >= 5) this.comboEnd(o, f);
    if (f.free) { f.otg = 0; f.gotHit = 0; f.juggle = 0; f.bounced = false; f.wallBounced = false; f.slam = false; f.ki = Math.min(100, f.ki + 7 * dt); }
    if (ctrl || f.move) f.meter = Math.min(100, f.meter + .8 * dt);
    f.techT = Math.max(0, f.techT - dt); f.exT = Math.max(0, f.exT - dt); f.linkT = Math.max(0, f.linkT - dt); f.rcT = Math.max(0, f.rcT - dt);
    if (f.state !== "block" && f.state !== "back" && f.guardM > 0) f.guardM = Math.max(0, f.guardM - 16 * dt);
    // press punch and kick together just as a throw lands and it is teched
    if (f.inp.buf.punch > 0 && f.inp.buf.kick > 0 && f.state !== "hit" && f.state !== "air" && f.state !== "down") f.techT = .2;
    // tension: closing the distance charges the super bar, backing away for long bleeds it, so running away stops being free
    if (ctrl && this.phase === "fight" && f.grounded && !f.move && o.state !== "ko") {
      if ((f.state === "run" || f.state === "walk") && f.vx * f.face > 20) f.meter = Math.min(100, f.meter + 2.2 * dt);
      else if (f.state === "back" && f.vx * f.face < -20) f.meter = Math.max(0, f.meter - .9 * dt);
    }
    if (f.grounded && f.state !== "ko") { f.jumps = 0; f.airDash = true; f.stall = 4; }
    const toward = f.face === 1 ? "right" : "left";
    switch (f.state) {
      case "idle": case "walk": case "back": case "jump": case "block": case "run":
        if (ctrl) this.control(f, o, dt); else if (f.grounded) { f.vx = 0; f.state = "idle"; }
        break;
      case "punch": case "kick": case "blast": case "special": case "ult": case "throw": this.runMove(f, o, dt); break;
      case "dash":
        if (ctrl && f.t > .1) {
          if (f.inp.buf.up > 0 && f.grounded) { f.inp.buf.up = 0; this.cancelMove(f); this.jumpUp(f, false); break; }
          if (f.inp.buf.form > 0 && this.transform(f, o)) break;
          if (this.tryAttack(f, o, f.chase)) break;
        }
        // keep holding: a forward dash turns into a run early, a back dash chains into another one
        if (ctrl && f.state === "dash" && f.grounded) {
          const fwd = f.dashV * f.face > 0, away = f.face === 1 ? "left" : "right";
          if (fwd && f.t >= .2 && f.inp.held[toward]) { f.state = "run"; f.t = 0; f.chase = false; f.vx = f.dashV * .8; break; }
          if (!fwd && f.t >= .26 && f.inp.held[away] && !f.inp.held[toward] && !f.inp.held.down) { this.startDash(f, -1, true); break; }
        }
        if (f.t >= .3 && f.state === "dash") { f.state = f.grounded ? (f.dashV * f.face > 0 && f.inp.held[toward] ? "run" : "idle") : "jump"; f.t = 0; f.chase = false; }
        break;
      case "dodge":
        if (ctrl && f.t > .14 && f.t < f.dodgeDur) this.tryAttack(f, o, false); // roll into an attack
        if (f.state === "dodge" && f.t >= f.dodgeDur) { f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.dashT = 0; }
        break;
      case "hit": case "air":
        // Breaker: spend ki to blink out of a combo
        if (ctrl && f.inp.edge.dodge && f.ki >= 40 && f.hp > 0) { this.breaker(f, o); break; }
        if (ctrl && f.inp.buf.tag > 0 && f.meter >= 50 && f.hp > 0 && this.tag(f, o, true)) break; // tag out of a combo for half a super bar
        // burst: guard (down or away) in the instant before the next hit of a combo lands and it is broken. A miss locks it out briefly.
        if (ctrl && f.hp > 0 && f.gotHit >= 2 && f.parryCd <= 0 && (f.inp.edge.down || f.inp.edge[o.x >= f.x ? "left" : "right"])) { f.burstT = .12; f.parryCd = .6; }
        if (f.state === "hit") { f.stun -= dt; if (f.stun <= 0) { f.state = f.grounded ? "idle" : "jump"; f.t = 0; } }
        break;
      case "down": {
        // wakeup options: tap a direction to tech roll that way, tap up for a quick get-up, hold down to lie still and delay it
        const I = f.inp; f.wakeD += dt;
        if (ctrl && f.t > .18 && f.t < .5) {
          if (I.edge.left || I.edge.right) { const d = I.edge.right ? 1 : -1; f.state = "idle"; f.t = 0; f.inv = Math.max(f.inv, .32); f.vx = d * 190; this.ghost(f); this.popup(f.x, f.y - 62, "TECH ROLL", "#aef4ff"); break; }
          if (I.buf.up > 0) { I.buf.up = 0; f.state = "idle"; f.t = 0; f.inv = Math.max(f.inv, .22); this.popup(f.x, f.y - 62, "QUICK UP", "#aef4ff"); break; }
        }
        if (ctrl && I.held.down && f.t > .5 && f.wakeD < .55 + .45) { f.t = .5; break; }
        if (f.t > .55) { f.state = "idle"; f.t = 0; f.inv = Math.max(f.inv, .25); f.wakeD = 0; }
        break;
      }
      default: break;
    }
    this.physics(f, o, dt);
  }

  private ring(x: number, y: number, c: string, r = 22) { this.fxs.push({ kind: "ring", x, y, t: 0, max: .3, a: 0, c, r }); }
  private popup(x: number, y: number, s: string, c: string) { if (this.hush) return; this.fxs.push({ kind: "text", x: clamp(x, 30 + textW(s) / 2 - 8, 290 - textW(s) / 2 + 8), y, t: 0, max: .85, a: 0, c, s }); }

  private control(f: Fighter, o: Fighter, dt: number) {
    const I = f.inp, toward = f.face === 1 ? "right" : "left", away = f.face === 1 ? "left" : "right";
    if (f.grounded) f.face = o.x >= f.x ? 1 : -1;
    // parry: guard the instant before the hit lands
    if (f.grounded && (I.edge.down || I.edge[away])) f.guardAt = this.clock;
    if (f.grounded && (I.edge.down || I.edge[away]) && f.parryCd <= 0) { f.parryT = .13; f.parryCd = .5; }
    if (f.aimT > 0) { f.vx = 0; if (f.grounded) f.state = "idle"; return; } // planted while the laser is on
    if (this.tagKey(f, o)) return;
    if (I.buf.form > 0 && this.transform(f, o)) return;
    if (f.tr.snipe && I.buf.special > 0 && f.grounded && this.snipeUp(f, o)) return;
    if (I.edge.dodge && this.dodge(f, o)) return;
    if (this.dashTap(f)) return;
    if (this.tryAttack(f, o, false)) return;
    const sp = WALK * this.spd(f), A = 1500 * dt * (this.fx.ice ? .09 : 1) * (this.dir?.slick(f.x) ?? 1);
    if (f.grounded) {
      if (I.buf.up > 0) { I.buf.up = 0; this.jumpUp(f, false); return; }
      let target = 0;
      if (I.held.down) this.setSt(f, "block");
      else if (f.state === "run" && I.held[toward]) target = f.face * RUN * this.spd(f);
      else if (I.held[away] && !I.held[toward]) { this.setSt(f, "back"); target = -f.face * sp * .72; }
      // walking forward for a moment breaks into a run on its own: no double tap needed to get moving
      else if (I.held[toward] && !I.held[away] && f.state === "walk" && f.t >= .18) { this.setSt(f, "run"); target = f.face * RUN * this.spd(f); this.dust(f.x, GROUND, 3); }
      else if (I.held[toward] && !I.held[away]) { this.setSt(f, "walk"); target = f.face * sp; }
      else this.setSt(f, "idle");
      f.vx += clamp(target - f.vx, -A, A);
    } else {
      this.setSt(f, "jump");
      if (I.buf.up > 0 && f.jumps < 1) { I.buf.up = 0; f.jumps++; f.vy = -285; f.vx = I.held.right ? sp : I.held.left ? -sp : f.vx * .5; this.sfx("jump"); this.ring(f.x, f.y - 4, "#fff", 16); }
      if (!I.held.up && f.jumpHold && f.vy < -150) { f.vy = -150; f.jumpHold = false; } // let go early for a short hop
      if (I.held.down && f.vy > -20) f.vy += 1100 * dt; // fast fall
      const want = I.held.right ? sp : I.held.left ? -sp : f.vx;
      f.vx += clamp(want - f.vx, -420 * dt, 420 * dt);
    }
  }
  private setSt(f: Fighter, s: St) { if (f.state !== s) { f.state = s; f.t = 0; } }
  /** Walking speed with buffs and slows applied. */
  private spd(f: Fighter) { return (this.dir?.speedMul(f.x) ?? 1) * f.ch.speed * (1 + f.buffSpd) * (f.dot && (f.dot.eff === "slow" || f.dot.eff === "freeze") ? .6 : 1); }
  /** Burn and poison chip away, freeze and slow cut speed. Status damage never finishes anyone off. */
  private tickDot(f: Fighter, o: Fighter, dt: number) {
    const d = f.dot!; d.t += dt;
    if ((d.eff === "burn" || d.eff === "poison") && this.phase === "fight" && f.hp > 1) { f.hp = Math.max(1, f.hp - d.amt / d.max * dt); f.ghost = Math.max(f.ghost, f.hp); }
    if (rand() < .5) this.parts.push({ x: f.x + (rnd() - .5) * 18, y: f.y - rnd(46), vx: 0, vy: d.eff === "freeze" ? 10 : -40, life: .35, max: .35, c: DOT_COL[d.eff] ?? "#fff", s: 1, g: 0 });
    if (d.t >= d.max) f.dot = null;
    void o;
  }

  private jumpUp(f: Fighter, high: boolean) {
    const I = f.inp, sp = WALK * this.spd(f), carry = Math.max(sp, Math.abs(f.vx) * .85);
    f.vy = high ? -345 : -312; f.y = GROUND - 1; f.vx = I.held.right ? carry : I.held.left ? -carry : f.vx * .4; f.jumpHold = !high;
    this.setSt(f, "jump"); this.sfx("jump"); this.dust(f.x, GROUND, 5);
  }
  private cancelMove(f: Fighter) {
    const was = f.state;
    f.move = null; f.active = []; f.aura = 0; f.dashT = 0;
    this.beams = this.beams.filter((b) => b.owner !== f);
    if (was === "ult") { f.inv = 0; if (this.domain?.owner === f) this.domain = null; }
  }

  /** Double-tap a direction: a dash. Keep holding it and the dash becomes a run. */
  private dashTap(f: Fighter): boolean {
    const I = f.inp, toward = f.face === 1 ? "right" : "left";
    for (const d of ["left", "right"] as const) {
      if (!I.edge[d]) continue;
      if (this.clock - f.tap[d] < .24 && f.grounded) { f.tap[d] = -9; this.startDash(f, d === toward ? 1 : -1); return true; }
      f.tap[d] = this.clock;
    }
    return false;
  }
  /** A ground dash. Only a fresh back dash (double tap) slips through attacks; chained and held ones do not. */
  private startDash(f: Fighter, rel: 1 | -1, chain = false) {
    this.cancelMove(f);
    f.state = "dash"; f.t = 0; f.dashV = rel * f.face * (rel > 0 ? DASH : BACKDASH); f.dashT = rel > 0 ? .2 : .22; f.vx = 0; f.chase = false;
    if (rel < 0 && !chain) f.inv = Math.max(f.inv, .16);
    this.sfx("jump"); this.dust(f.x, GROUND, 4); if (chain) this.ghost(f);
  }
  private airDashGo(f: Fighter, rel: 1 | -1) {
    this.cancelMove(f); f.airDash = false; f.state = "dash"; f.t = 0; f.dashV = rel * f.face * 300; f.dashT = .2; f.vy = Math.min(f.vy, -10) * .2; f.vx = 0; f.chase = false;
    this.sfx("slash"); this.ghost(f);
  }
  /**
   * Hold a direction when an attack ends (or once it has connected and is winding down) and you dash that way at once:
   * no double tap. Forward keeps going into a run, back keeps back-dashing. After a hit in the air, holding forward air-dashes
   * after them. A dash out of a hit is a chase: the next button carries on the string.
   */
  private holdDash(f: Fighter, o: Fighter, chase: boolean): boolean {
    if (this.phase !== "fight" || f.hp <= 0) return false;
    const I = f.inp; if (I.held.down) return false;
    const face: 1 | -1 = o.x >= f.x ? 1 : -1, toward = face === 1 ? "right" : "left", away = face === 1 ? "left" : "right";
    const tw = I.held[toward] && !I.held[away], aw = I.held[away] && !I.held[toward];
    if (!tw && !aw) return false;
    if (f.grounded) { f.face = face; this.startDash(f, tw ? 1 : -1, true); f.chase = chase && tw; return true; }
    if (chase && tw && f.airDash) { this.airDashGo(f, 1); f.chase = true; return true; }
    return false;
  }

  /** The dodge key. On the ground: sidestep, roll through them, or back-step (all with brief invulnerability). With DOWN held: blink behind them. In the air: air dash. */
  private dodge(f: Fighter, o: Fighter): boolean {
    const I = f.inp, toward = f.face === 1 ? "right" : "left", away = f.face === 1 ? "left" : "right", tw = I.held[toward], aw = I.held[away];
    if (!f.grounded) {
      if (!f.airDash) return false;
      this.airDashGo(f, aw && !tw ? -1 : 1); return true;
    }
    if (I.held.down) { if (f.ki < 25) return false; this.cancelMove(f); this.blink(f, o, 25); return true; }
    this.cancelMove(f);
    f.state = "dodge"; f.t = 0; f.dodgeDur = tw ? .36 : aw ? .3 : .26; f.inv = Math.max(f.inv, tw ? .26 : .2);
    f.dashV = tw ? f.face * 235 : aw ? -f.face * 200 : 0; f.dashT = f.dodgeDur * .85; f.vx = 0;
    this.sfx("jump"); this.ghost(f); return true;
  }
  /** Teleport behind the opponent. */
  private blink(f: Fighter, o: Fighter, cost: number) {
    f.ki -= cost; this.ghost(f);
    const side = Math.sign(f.x - o.x) || 1, lo = this.minX(), hi = this.maxX();
    let nx = o.x - side * 24; if (nx < lo + 4 || nx > hi - 4) nx = o.x + side * 24;
    f.x = clamp(nx, lo, hi); f.face = o.x >= f.x ? 1 : -1; f.dashT = 0; f.vx = 0; f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.inv = Math.max(f.inv, .22);
    this.burst(f.x, f.y - 24, 12, f.col.l, 110); this.ring(f.x, f.y - 24, f.col.l, 20); this.sfx("slash"); this.ghost(f);
  }
  /** Break out of a combo: costs ki, teleports you away from them. */
  private breaker(f: Fighter, o: Fighter) {
    f.ki -= 40; this.ghost(f);
    const side = Math.sign(f.x - o.x) || 1;
    f.x = clamp(o.x + side * 58, this.minX(), this.maxX()); f.dashT = 0; f.vx = 0; f.vy = 0; f.face = o.x >= f.x ? 1 : -1;
    f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.inv = .4; f.stun = 0; f.gotHit = 0; f.juggle = 0;
    this.burst(f.x, f.y - 24, 20, "#aef4ff", 170); this.ring(f.x, f.y - 24, "#aef4ff", 34); this.popup(f.x, f.y - 60, "BREAKER!", "#aef4ff");
    this.sfx("select"); this.sfx("slash"); this.hitstop = Math.max(this.hitstop, 5 / 60); this.flashA = Math.max(this.flashA, .2); this.flashC = "150,235,255"; this.ghost(f);
  }
  private minX() { return this.fx.edge === "cliff" || this.fx.edge === "lava" ? this.edgeL : WALL_L; }
  private maxX() { return this.fx.edge === "cliff" || this.fx.edge === "lava" ? this.edgeR : WALL_R; }

  /** What a held-over move can turn into once it has connected: jump cancel, double-jump, dash cancel, blink or air-dash cancel. */
  private comboOptions(f: Fighter, o: Fighter): boolean {
    const I = f.inp;
    if (this.tagKey(f, o)) return true;
    if (I.buf.form > 0 && this.transform(f, o)) return true;
    if (I.edge.dodge && this.dodge(f, o)) return true;
    if (I.buf.up > 0) {
      if (f.grounded) { I.buf.up = 0; this.cancelMove(f); this.jumpUp(f, true); return true; }
      if (f.jumps < 1) { I.buf.up = 0; this.cancelMove(f); f.jumps++; f.vy = -295; f.vx = I.held.right ? WALK : I.held.left ? -WALK : f.vx; this.setSt(f, "jump"); this.sfx("jump"); this.ring(f.x, f.y - 4, "#fff", 16); return true; }
    }
    return this.dashTap(f);
  }

  /**
   * Launched them and pressed punch or kick again on the ground: jump up after them on your own, and the press becomes the
   * first air hit. Mashing a string with a launcher in it carries into the air without knowing the jump cancel.
   */
  private chaseJump(f: Fighter, o: Fighter): boolean {
    const I = f.inp;
    if (!f.grounded || o.state !== "air" || (o.y > GROUND - 18 && o.vy > -100) || o.vy > 60 || Math.abs(o.vx) > 150 || o.slam || I.held.down || !(I.buf.punch > 0 || I.buf.kick > 0)) return false;
    this.cancelMove(f); this.jumpUp(f, true);
    const dx = o.x - f.x; f.face = dx >= 0 ? 1 : -1; f.vx = f.face * clamp(Math.abs(dx) * 3, 40, 230); f.chase = true;
    this.ghost(f); return true; // the press stays buffered and comes out as an air attack next frame
  }
  /** Choose the normal for a punch or kick press: strings by mashing, launchers and sweeps with DOWN, heavies with FORWARD, air moves in the air. */
  private normal(f: Fighter, kind: "p" | "k", cancel: boolean): Move {
    const I = f.inp, dn = I.held.down, fw = I.held[f.face === 1 ? "right" : "left"], N = NORMALS;
    if (!f.grounded) return kind === "p" ? (dn ? N.spike : N.airp) : (dn ? N.dive : N.airk);
    if (kind === "p") { if (dn) return N.up; if (fw && !cancel) return N.smash; } else { if (dn) return N.sweep; if (fw && !cancel) return N.lunge; }
    if (!cancel) { f.chainP = 0; f.chainK = 0; }
    const seq = kind === "p" ? ["p1", "p2", "p3", "p4"] : ["k1", "k2", "k3"], i = kind === "p" ? f.chainP : f.chainK;
    if (kind === "p") f.chainP = (i + 1) % seq.length; else f.chainK = (i + 1) % seq.length;
    return N[seq[i]];
  }
  /** Cancel hierarchy: a connected move can cancel up the ladder (normal, blast, special, ultimate) but never into the same rung or back down,
   *  except normal into normal, which is the chain. That is what makes a route: normals into a special into an ultimate. */
  private rung(m: Move) { return m.state === "ult" ? 3 : m.state === "special" ? 2 : m.state === "blast" ? 1 : 0; }
  private tryAttack(f: Fighter, o: Fighter, cancel: boolean): boolean {
    const I = f.inp, cur = cancel && f.move ? this.rung(f.move) : -1, up = (r: number) => cur < 0 || r > cur || (r === 0 && cur === 0);
    if (I.buf.punch > 0 && I.buf.kick > 0 && !cancel && f.grounded && Math.abs(o.x - f.x) < 34 && f.state !== "dash") { I.buf.punch = I.buf.kick = 0; return this.start(f, throwMove, 0); }
    // PERCEPTION BLITZ: kick the instant a dash starts and a huge lunging kick comes out. Once every 30 seconds.
    if (I.buf.kick > 0 && f.state === "dash" && f.t < .2 && f.grounded && this.phase === "fight") {
      if (f.blitzCd <= 0) {
        I.buf.kick = 0; f.blitzCd = this.o.training ? 4 : 30; const ok = this.start(f, NORMALS.blitz, 0);
        if (ok) { this.popup(f.x, f.y - 70, "PERCEPTION BLITZ", "#9fe8ff"); this.ring(f.x, f.y - 26, "#9fe8ff", 40); this.ghost(f); this.sfx("charge"); this.flashA = Math.max(this.flashA, .25); this.flashC = "180,235,255"; f.glow = .4; }
        return ok;
      }
    }
    if (I.buf.ult > 0) { I.buf.ult = 0; if (f.meter >= 100 && f.grounded && f.state !== "ult") { this.startUlt(f); return true; } }
    if (I.buf.special > 0) {
      // special 1, or special 2 with DOWN or BACK held. Some second specials work in the air.
      I.buf.special = 0; const alt = I.held.down || I.held[f.face === 1 ? "left" : "right"], m = alt ? f.mv.special2 : f.mv.special;
      if ((f.grounded || m.air) && f.ki >= m.cost && up(2)) {
        // EX: blast held with the special spends a quarter of the super bar for a harder, armoured version
        if (I.buf.blast > 0 && f.meter >= 25 && f.state !== "ult") { I.buf.blast = 0; f.meter -= 25; this.start(f, m, m.cost); f.exT = m.dur + .2; f.armor = 1; f.armorT = m.dur * .55; this.popup(f.x, f.y - 66, "EX", "#ff9fd8"); this.ring(f.x, f.y - 26, "#ff9fd8", 30); return true; }
        return this.start(f, m, m.cost);
      }
    }
    if (I.buf.blast > 0 && up(1)) { I.buf.blast = 0; if (f.ki >= f.mv.blast.cost) return this.start(f, f.mv.blast, f.mv.blast.cost); }
    if (I.buf.kick > 0) { I.buf.kick = 0; return this.start(f, this.normal(f, "k", cancel), 0); }
    if (I.buf.punch > 0) { I.buf.punch = 0; return this.start(f, this.normal(f, "p", cancel), 0); }
    return false;
  }
  private start(f: Fighter, m: Move, cost: number): boolean {
    // a move Monika has deleted does nothing for as long as it is deleted
    if (f.lockT > 0 && f.lockName === m.name && m.state !== "ult") { this.popup(f.x, f.y - 62, "DELETED", "#6fe08a"); return false; }
    const o2 = this.other(f);
    // Osaka does whatever comes to mind: any attack key is a random move from her whole kit
    if (f.tr.gim === "osaka" && m.state !== "ult" && m.state !== "throw" && m.name !== "reversal") {
      const pool = (f.grounded ? [f.mv.punch, f.mv.kick, f.mv.blast, f.mv.special, f.mv.special2, NORMALS.p1, NORMALS.p2, NORMALS.p3, NORMALS.k1, NORMALS.k2, NORMALS.sweep, NORMALS.up, NORMALS.smash, NORMALS.lunge] : [NORMALS.airp, NORMALS.airk, f.mv.special2]).filter((x) => x.cost <= f.ki && (f.grounded || x.air || x === NORMALS.airp || x === NORMALS.airk));
      // what you pressed comes out half the time; the rest is whatever she thought of. One in five is a lucky one that hits 60% harder.
      f.luck = 0;
      if (pool.length && rand() < .5) { const w = pool.filter((x) => x.state === m.state && !x.name.startsWith("p") && x !== m); if (rand() < .5 && w.length) m = w[Math.floor(rand() * w.length)]; else m = pool[Math.floor(rand() * pool.length)]; cost = m.cost; if (rand() < .4) { f.luck = 1; this.popup(f.x, f.y - 66, "LUCKY!", "#ffd86b"); } else this.popup(f.x, f.y - 66, "?", "#ffd86b"); }
    }
    // Kaguya's rule: the first to move in an exchange has shown their hand and takes 10% more for 3s. Monika sees it coming.
    if (m.state !== "ult" && (f.tr.gim === "kaguya" || o2.tr.gim === "kaguya") && !o2.move && o2.loveT <= 0 && f.loveT <= 0) { f.loveT = 3; this.popup(f.x, f.y - 70, "FIRST!", "#ff9f5c"); }
    if (o2.tr.gim === "monika" && m.state !== "ult" && m.state !== "throw") this.fxs.push({ kind: "text", x: f.x, y: f.y - 72, t: 0, max: .35, a: 0, c: "#6fe08a", s: "!" });
    f.lastMove = m.name;
    // a fighter whose blast throws nothing gets armour on it instead: it hurts, but they walk through it and can keep the combo going
    if (m.state === "blast" && !m.ev.some((e) => e.k === "proj" || e.k === "beam" || e.k === "meteor" || e.k === "pillar") && f.armorT <= 0) { f.armor = 2; f.armorT = m.dur * .9; this.popup(f.x, f.y - 62, "ARMOUR", "#ffd86b"); }
    if ((m.state === "punch" || m.state === "kick") && this.clock - f.lastEnd < .07 && this.other(f).state === "hit") { f.linkT = m.dur + .2; this.popup(f.x, f.y - 66, "LINK!", "#ffd86b"); }
    f.ki -= cost; f.move = m; f.state = m.state; f.t = 0; f.evI = 0; f.connected = false; f.active = []; f.serial++; f.dashT = 0; f.parryT = 0;
    this.beams = this.beams.filter((b) => b.owner !== f);
    if (f.grounded) f.vx *= .2;
    else if (m === NORMALS.dive || m === NORMALS.spike) { f.vy = 330; f.vx = f.face * 120; }
    else if (m === NORMALS.airp || m === NORMALS.airk) {
      // chasing a juggle: air hits drift in after them (and climb with them while the air stall lasts), so a mashed air string keeps reaching
      const o = this.other(f), climb = f.chase && o.y < f.y - 10;
      if (f.stall > 0) { f.stall--; f.vy = Math.min(f.vy, climb ? -150 : -45); } f.vx *= .5;
      if (f.chase) { const dx = o.x - f.x; if (Math.abs(dx) > 14) { f.vx = Math.sign(dx) * Math.min(210, (Math.abs(dx) - 12) * 7); f.face = dx >= 0 ? 1 : -1; } }
    }
    return true;
  }
  private ultName(f: Fighter) { const uv = f.ch.pack?.uv; return uv ? uv.n[f.ultN - 1] ?? f.ch.ult : f.ch.ult; }
  private startUlt(f: Fighter) {
    f.meter = 0; this.start(f, f.mv.ult, 0); f.inv = 99; f.vx = 0;
    // fighters with three ultimates: down + ult is the second, up + ult the third. The cinematic variant is rolled once, here.
    const uv = f.ch.pack?.uv;
    if (uv) {
      f.ultN = f.inp.held.down ? 2 : f.inp.held.up ? 3 : 1; f.ultVar = pickVariant(this.vrng());
      this.ultLog.push({ pl: f.pl, slug: f.ch.slug!, ult: f.ultN, variant: f.ultVar });
    }
    // pack fighters flash their cut-in, then throw the opening; the animated ultimate only plays if the opening lands
    this.cine = f.ch.pack ? { f, t: 0, dur: .8, kind: "cut" } : { f, t: 0, dur: f.ch.ultKind === "fist" ? 2.2 : 1.9 }; this.sfx("ult");
    for (let i = 0; i < 24; i++) this.parts.push({ x: f.x + (rnd() - .5) * 20, y: f.y - rnd(50), vx: (rnd() - .5) * 140, vy: -rnd(90), life: .6, max: .6, c: f.col.l, s: 2, g: 0 });
  }
  private endMove(f: Fighter) {
    const was = f.state; if (was !== "ult") f.lastEnd = this.clock;
    f.move = null; f.active = []; f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.aura = 0;
    if (was === "ult") { f.inv = 0; if (this.domain?.owner === f) this.domain = null; }
    this.beams = this.beams.filter((b) => b.owner !== f);
  }

  private runMove(f: Fighter, o: Fighter, dt: number) {
    const m = f.move;
    if (!m) { this.endMove(f); return; }
    // ROMAN CANCEL: the ultimate key with half a bar (but not a full one) drops the move on the spot, hit or whiff, and keeps the
    // combo alive. It is what turns a risky special into a safe one and a dropped string into a longer one.
    if (f.inp.buf.ult > 0 && f.meter >= 50 && f.meter < 100 && f.state !== "ult" && f.state !== "throw" && this.phase === "fight") { f.inp.buf.ult = 0; this.romanCancel(f, o); return; }
    while (f.move === m && f.evI < m.ev.length && m.ev[f.evI].t <= f.t) this.fire(f, o, m.ev[f.evI++]);
    if (f.move !== m) return;
    f.active = f.active.filter((w) => {
      if (f.t > w.until || f.move !== m) return false;
      if (this.hitAny(f, o, w.ev)) { if (f.move === m) f.connected = true; return false; }
      return true;
    });
    if (f.move !== m) return;
    if (f.t >= m.dur) { const hit = f.connected && m.state !== "ult"; this.endMove(f); if (m.state !== "ult" && m.state !== "throw") this.holdDash(f, o, hit); return; }
    // once a move has connected, almost anything can follow it. That is the whole combo system.
    if (f.connected && m.state !== "ult" && this.phase === "fight" && f.t >= (m.state === "special" ? m.dur * .45 : m.dur * .24)) {
      if (this.comboOptions(f, o)) return;
      if (this.chaseJump(f, o)) return;
      if (this.tryAttack(f, o, true)) return;
      // nothing pressed yet: late in the move, a held direction dashes after them
      if (f.t >= m.dur * .6 && m.state !== "throw") this.holdDash(f, o, true);
    }
    void dt;
  }


  // ---------------------------------------------------------------- gimmicks ----------------------------------------------
  // Each of these is one fighter's own rule (traits.ts GIM; their kits are in scripts/clash-gimmick.py).
  /** Miku's beat: a hit that lands within a few frames of the beat does 30% more, whoever lands it. */
  private beatK() {
    if (!this.fs.some((f) => f.tr.gim === "miku")) return 1;
    const P = 60 / 128, k = (this.clock % P) / P;
    if (Math.min(k, 1 - k) * P < .07) { this.popup((this.fs[0].x + this.fs[1].x) / 2, GROUND - 78, "ON BEAT", "#7fe8ff"); return 1.3; }
    return 1;
  }
  private gravK() { return this.rule === "float" ? .5 : this.rule === "heavy" ? 1.7 : 1; }
  /** Monika's ultimate: for a few seconds every key they press does a different thing. */
  private scramble(f: Fighter, dt: number) {
    const sc = f.scr!; sc.t -= dt; if (sc.t <= 0) { f.scr = null; return; }
    const keys = ["left", "right", "up", "down", "punch", "kick", "blast", "special"] as const, I = f.inp, h = { ...I.held }, e = { ...I.edge };
    keys.forEach((k, i) => {
      const to = sc.map[i] as (typeof keys)[number];
      if (to === k) return;
      if (e[k]) { I.buf[k] = 0; I.buf[to] = BUFFER; }
      I.held[to] = h[k] || (h[to] && sc.map.indexOf(to) === keys.indexOf(to) ? true : I.held[to]); I.edge[to] = e[k] || I.edge[to];
    });
    for (const [i, k] of keys.entries()) { const to = sc.map[i] as (typeof keys)[number]; if (to !== k) { I.held[k] = false; I.edge[k] = false; } }
    for (const [i, k] of keys.entries()) { const to = sc.map[i] as (typeof keys)[number]; if (to !== k) { I.held[to] = h[k]; I.edge[to] = e[k]; } }
  }
  /** Timers every fighter has: a deleted move, the first-attacker mark, an E lock, the cooldown on their E, a held-bullet window. */
  private gimDecay(f: Fighter, dt: number) {
    f.blitzCd = Math.max(0, f.blitzCd - dt); f.lockT = Math.max(0, f.lockT - dt); f.loveT = Math.max(0, f.loveT - dt); f.noE = Math.max(0, f.noE - dt); f.eCd = Math.max(0, f.eCd - dt); f.holdT = Math.max(0, f.holdT - dt);
    if (f.mechT > 0) { f.mechT -= dt; f.armor = 99; f.armorT = .3; if (f.mechT <= 0) { f.armor = 0; f.armorT = 0; this.popup(f.x, f.y - 66, "MECH OFF", "#ff9f5c"); } }
  }
  /** Per-frame lore mechanics (traits.ts LORE). */
  private loreTick(f: Fighter, _dt: number) {
    if (this.phase !== "fight" || f.state === "ko" || f.out) return;
    // Shadow Clone: the first time Naruto would drop under 30%, the clone takes the blow and he heals a fifth of his life
    if (f.tr.lore === "susanoo" && !f.cloneUsed && f.hp > 0 && f.hp < f.maxHp * .5) {
      f.cloneUsed = true; f.mechT = 4; this.popup(f.x, f.y - 70, "SUSANOO!", "#c9b8ff"); this.ring(f.x, f.y - 26, "#c9b8ff", 36);
    }
    if (f.tr.lore === "requip" || f.tr.lore === "deathnote") {
      f.pasT += _dt;
      if (f.pasT >= 15) {
        f.pasT = 0; f.loreT = f.tr.lore === "requip" ? 4 : 1;
        this.popup(f.x, f.y - 70, f.tr.lore === "requip" ? "REQUIP!" : "NAME WRITTEN", f.tr.lore === "requip" ? "#ff9fd0" : "#ff6f6f");
      }
    }
    if (f.loreT > 0 && f.tr.lore === "requip") f.loreT -= _dt;
    if (f.tr.lore === "clone" && !f.cloneUsed && f.hp > 0 && f.hp < f.maxHp * .3) {
      f.cloneUsed = true; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .2); f.inv = Math.max(f.inv, 1);
      this.popup(f.x, f.y - 70, "SHADOW CLONE!", "#ffb15c"); this.ring(f.x, f.y - 26, "#ffb15c", 30); this.burst(f.x, f.y - 26, 16, "#ffb15c", 180); this.sfx("select");
    }
  }
  /** Lore mechanics that change a hit (traits.ts LORE): run before a blow is resolved. */
  private loreHit(a: Fighter, v: Fighter, d: Hit): Hit {
    if (v.tr.lore === "rubber" && d.kb) d = { ...d, kb: d.kb * .4 };
    if (a.tr.lore === "pride" && a.hp / a.maxHp > .75) d = { ...d, dmg: d.dmg * 1.25 };
    if (a.tr.lore === "serious" && this.clock > 20) d = { ...d, dmg: d.dmg * (1 + Math.min(.6, (this.clock - 20) / 50)) };
    if (a.buffNext > 0 && !d.throw) { d = { ...d, dmg: d.dmg * (a.buffNext === 2 ? 1.8 : 2), kb: d.kb * 1.5, heavy: true }; a.buffNext = 0; }
    if (a.tr.lore === "diable" && a.state === "kick") d = { ...d, dmg: d.dmg * 1.3 };
    if (a.tr.lore === "anger" && a.hp / a.maxHp < .4) d = { ...d, dmg: d.dmg * 1.3 };
    if (v.tr.lore === "requip" && v.loreT > 0) d = { ...d, dmg: d.dmg * .75 };
    if (a.tr.lore === "sweat" && a.loreN > 0 && a.state === "punch") d = { ...d, dmg: d.dmg * 1.4 };
    if (a.tr.lore === "deathnote" && a.loreT > 0) d = { ...d, dmg: d.dmg + 6 };
    return d;
  }
  /** Lore effects after a blow connects (traits.ts LORE). Never knocks out, so only the normal damage can end a round. */
  private loreAfter(a: Fighter, v: Fighter) {
    if (a.tr.lore === "santoryu" && ++a.loreN % 3 === 0) {
      v.hp = Math.max(1, v.hp - 5 * a.ch.power); this.popup(v.x, v.y - 74, "SANTORYU!", "#7fe8c8"); this.ring(v.x, v.y - 26, "#7fe8c8", 24);
    }
    if (v.tr.lore === "sweat") v.loreN = 2;
    if (a.tr.lore === "sweat" && a.loreN > 0 && a.state === "punch") a.loreN--;
    if (a.tr.lore === "deathnote" && a.loreT > 0) { a.loreT = 0; this.popup(v.x, v.y - 74, "DEATH NOTE!", "#ff6f6f"); this.ring(v.x, v.y - 26, "#ff6f6f", 30); }
    if (a.tr.lore === "decay") v.guardM = Math.min(100, v.guardM + 8);
    if (v.tr.lore === "flame") {
      a.hp = Math.max(1, a.hp - 2); this.popup(a.x, a.y - 70, "BURN!", "#ff9f43"); this.burst(a.x, a.y - 26, 8, "#ff9f43", 120);
    }
  }
  /** The passive every ordinary fighter has (traits.ts PAS): timers here, the hit-side parts are in strikeIn and strike. */
  private pasTick(f: Fighter, o: Fighter, dt: number) {
    if (this.phase !== "fight" || f.state === "ko" || f.out) return;
    const p = f.tr.pas;
    f.pasCd = Math.max(0, f.pasCd - dt);
    if (f.hp < f.pasHp) f.pasT = 0; else f.pasT += dt;
    f.pasHp = f.hp;
    if (p === "regen" && f.pasT > 3 && f.hp < f.maxHp) { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .02 * dt); f.ghost = Math.max(f.ghost, f.hp); }
    if (p === "focus") f.ki = Math.min(100, f.ki + 7 * dt);
    if (p === "auto" && f.pasCd <= 0 && f.grounded && (f.state === "idle" || f.state === "walk") && !f.move && Math.abs(o.x - f.x) < 52 && Math.abs(o.y - f.y) < 40) {
      f.pasCd = 4.5; f.face = o.x >= f.x ? 1 : -1;
      this.popup(f.x, f.y - 66, "AUTO", f.col.l); this.ring(f.x + f.face * 22, f.y - 28, f.col.l, 20);
      this.strike(f, o, { dmg: 4, kb: 200, stun: .3, hs: 3 });
    }
  }
  private gimTick(f: Fighter, o: Fighter, dt: number) {
    const g = f.tr.gim, dist = Math.abs(o.x - f.x);
    if (g === "bocchi" && this.phase === "fight") {
      f.anx = clamp(f.anx + (dist < 80 && f.boxT <= 0 ? 24 : -12) * dt, 0, 100);
      if (f.anx >= 100) {
        // the solo: everything near her is thrown away
        f.anx = 0; this.popup(f.x, f.y - 70, "SOLO!!", "#ff9fd8"); this.ring(f.x, f.y - 26, "#ff9fd8", 60); this.ring(f.x, f.y - 26, "#fff", 40); this.burst(f.x, f.y - 26, 22, "#ffc2e8", 240); this.sfx("boom"); this.shake = Math.max(this.shake, 4); this.flashA = Math.max(this.flashA, .3); this.flashC = "255,170,220";
        if (dist < 95) this.strike(f, o, { dmg: 9, kb: 330, stun: .55, heavy: true, hs: 6, noScale: true, unb: true });
      }
    }
    if (g === "mai") {
      if (f.invisT > 0) { f.invisT -= dt; if (f.invisT <= 0) f.invisCd = 10; }
      else if (this.phase === "fight") { f.invisCd -= dt; if (f.invisCd <= 0) { f.invisT = 3; this.popup(f.x, f.y - 66, "...", "#c9b8ff"); } }
    }
    if (g === "twob" && this.phase === "fight" && f.state !== "ko" && !f.out) {
      // the pod shoots on its own at whoever she is facing, about once a second
      f.podAcc += dt;
      if (f.podAcc >= .85 && f.state !== "hit" && f.state !== "down") {
        f.podAcc = 0; const px = f.x - f.face * 12, py = f.y - 54, dx = o.x - px, dy = o.y - 30 - py, L = Math.max(1, Math.hypot(dx, dy));
        this.projs.push({ owner: f, x: px, y: py, vx: dx / L * 430, vy: dy / L * 430, dmg: 1.6, r: 2, shape: "bullet", life: .9, pierce: false, homing: false, heavy: false, hit: false, t: 0, ult: false });
        this.sfx("shot");
      }
    }
    if (g === "zerotwo" && this.phase === "fight" && !this.bench[f.pl] && f.mechT <= 0) f.hp = Math.max(1, f.hp - .9 * dt); // no partner: she burns herself
  }
  /** The E key for fighters whose E is a gimmick, not a form. True when it was used. */
  /** A character's own E move (traits.ts KITS). Cooldown shows as a count on the press. */
  private kitE(f: Fighter, o: Fighter): boolean {
    const k = f.tr.kit!;
    if (this.phase !== "fight" || f.hp <= 0 || f.state === "ko" || f.out) return false;
    if (f.kitCd > 0) { this.popup(f.x, f.y - 62, `${k.name} ${Math.ceil(f.kitCd)}s`, "#9a8fb5"); return true; }
    f.kitCd = k.cd;
    this.popup(f.x, f.y - 70, k.name, f.col.l); this.ring(f.x, f.y - 26, f.col.l, 36); this.sfx("select");
    const near = Math.abs(o.x - f.x) < k.r && Math.abs(o.y - f.y) < 50;
    switch (k.eff) {
      case "heal": f.hp = Math.min(f.maxHp, f.hp + f.maxHp * k.n); f.ghost = Math.max(f.ghost, f.hp); this.burst(f.x, f.y - 26, 14, "#9fffb0", 120); break;
      case "shield": f.inv = Math.max(f.inv, k.n); break;
      case "warp": { const x = clamp(o.x - o.face * 24, this.minX(), this.maxX()); f.x = x; f.face = o.x >= x ? 1 : -1; f.buffNext = 2; this.ghost(f); break; }
      case "drain": f.drainT = 3; break;
      case "buff": f.buffNext = 1; break;
      case "guard": f.mechT = k.n; break;
      case "ki": f.ki = 100; f.meter = Math.min(100, f.meter + k.n); break;
      case "blast": if (near) this.strike(f, o, { dmg: k.n, kb: 260, stun: .5, heavy: true, hs: 6 }); break;
      case "stun": if (near) { o.move = null; o.active = []; o.state = "hit"; o.stun = Math.max(o.stun, k.n); o.vx = 0; } break;
      case "pull": if (Math.abs(o.x - f.x) < 110) { o.x = clamp(f.x + f.face * 22, this.minX(), this.maxX()); o.face = f.x >= o.x ? 1 : -1; o.state = "hit"; o.stun = .3; o.vx = 0; } break;
    }
    return true;
  }
  private gimE(f: Fighter, o: Fighter): boolean {
    const g = f.tr.gim;
    if (this.phase !== "fight" || f.hp <= 0 || (g !== "monika" && g !== "homura" && g !== "twob" && g !== "zerotwo")) return false;
    if (f.eCd > 0) { this.popup(f.x, f.y - 62, `E ${Math.ceil(f.eCd)}s`, "#9a8fb5"); return true; }
    if (g === "monika") {
      const rules = ["float", "heavy", "mirror", "timer"] as const, names = { float: "GRAVITY OFF", heavy: "GRAVITY x2", mirror: "SCREEN FLIPPED", timer: "TIME RUNS BACK" };
      this.rule = rules[Math.floor(rand() * rules.length)]; this.ruleT = 10; f.eCd = 14;
      this.popup(f.x, f.y - 70, names[this.rule], "#6fe08a"); this.ring(f.x, f.y - 26, "#6fe08a", 50); this.sfx("select"); this.flashA = Math.max(this.flashA, .3); this.flashC = "120,255,160"; return true;
    }
    if (g === "homura") {
      if (!f.saved) { f.saved = { x: f.x, hp: f.hp }; f.eCd = 1; this.popup(f.x, f.y - 66, "CHECKPOINT", "#c9b8ff"); this.ring(f.x, f.y - 26, "#c9b8ff", 36); this.sfx("select"); return true; }
      if (f.rewound) { f.saved = null; return true; }
      f.rewound = true; this.ghost(f); f.x = clamp(f.saved.x, this.minX(), this.maxX()); f.hp = f.ghost = Math.max(f.hp, f.saved.hp); f.saved = null; f.ki = 100; f.inv = .5; f.stun = 0; if (f.state === "hit" || f.state === "air") { f.state = "idle"; f.vy = 0; f.y = GROUND; }
      this.popup(f.x, f.y - 66, "REWIND", "#c9b8ff"); this.ring(f.x, f.y - 26, "#c9b8ff", 50); this.sfx("boom"); this.flashA = Math.max(this.flashA, .4); this.flashC = "200,180,255"; this.ghost(f); return true;
    }
    if (g === "twob") {
      f.eCd = 14; o.noE = 10; this.popup(o.x, o.y - 66, "HACKED", "#7fe8ff"); this.ring(o.x, o.y - 26, "#7fe8ff", 40); this.sfx("charge"); return true;
    }
    // Zero Two: Strelizia
    f.mechT = 12; f.eCd = 24; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .08); this.popup(f.x, f.y - 70, "STRELIZIA!", "#ff6f8a"); this.ring(f.x, f.y - 26, "#ff6f8a", 60); this.burst(f.x, f.y - 26, 26, "#ff9fb0", 240); this.sfx("ult"); this.flashA = Math.max(this.flashA, .5); this.flashC = "255,120,150"; this.shake = Math.max(this.shake, 4);
    return true;
  }
  /** The `gimmick` events in a kit's moves. */
  private gimFire(f: Fighter, o: Fighter, what: string, a = 0) {
    switch (what) {
      case "delete":
        if (this.inRange(f, o, 80) && o.lastMove) { o.lockName = o.lastMove; o.lockT = 8; this.popup(o.x, o.y - 66, `DELETED: ${o.lastMove.toUpperCase().slice(0, 12)}`, "#6fe08a"); this.ring(o.x, o.y - 26, "#6fe08a", 36); this.sfx("select"); }
        break;
      case "tstop_hold": f.holdT = a || 2; o.stopT = Math.max(o.stopT, a || 2); this.popup(f.x, f.y - 66, "TIME STOP", "#c9b8ff"); this.flashA = Math.max(this.flashA, .35); this.flashC = "180,160,255"; this.sfx("ult"); break;
      case "box": f.boxT = a || 3; this.popup(f.x, f.y - 62, "...", "#ffc2e8"); break;
      case "invis": f.invisT = a || 3; this.popup(f.x, f.y - 62, "...", "#c9b8ff"); break;
    }
  }
  private romanCancel(f: Fighter, o: Fighter) {
    f.meter -= 50; const hit = f.connected;
    this.endMove(f); f.inv = Math.max(f.inv, .12); f.rcT = .9; f.ki = Math.min(100, f.ki + 20); f.chase = false;
    // on a hit it also refreshes their stun so the next move still connects
    if (hit && (o.state === "hit" || o.state === "air")) { o.stun = Math.max(o.stun, .5); o.juggle = Math.max(0, o.juggle - 3); }
    this.popup(f.x, f.y - 66, "ROMAN CANCEL", "#ff6f8a"); this.ring(f.x, f.y - 26, "#ff6f8a", 46); this.ring(f.x, f.y - 26, "#fff", 30); this.burst(f.x, f.y - 26, 16, "#ff9fb0", 200);
    this.sfx("select"); this.sfx("boom"); this.slowT = Math.max(this.slowT, .22); this.flashA = Math.max(this.flashA, .3); this.flashC = "255,90,120"; this.ghost(f);
  }
  private inRange(f: Fighter, o: Fighter, range: number) {
    const dx = (o.x - f.x) * f.face;
    return dx > -9 && dx < range + 10 && Math.abs(o.y - f.y) < 48;
  }
  private hitOf(e: HitEv): Hit { return { dmg: e.dmg, kb: e.kb, stun: e.stun, hs: e.hs, heavy: e.heavy, launch: e.launch, drain: e.drain, unb: e.unb, throw: e.unb, ht: e.ht, slam: e.slam, kd: e.kd }; }
  /** The blow this fighter is landing right now or within the next few frames, if any (throws and ultimates are never traded). */
  private swinging(o: Fighter): { ev: HitEv; idx: number } | null {
    if (o.active.length && !o.active[0].ev.unb) return { ev: o.active[0].ev, idx: -1 };
    const m = o.move;
    if (!m || o.state === "ult" || (o.state !== "punch" && o.state !== "kick" && o.state !== "special")) return null;
    for (let i = o.evI; i < m.ev.length; i++) {
      const e = m.ev[i];
      if (e.t - o.t > .07) break;
      if (e.k === "hit" && !e.unb) return { ev: e, idx: i };
    }
    return null;
  }
  private tryHit(f: Fighter, o: Fighter, e: HitEv): boolean {
    if (!this.inRange(f, o, e.range)) return false;
    if (e.unb && (o.state === "hit" || o.state === "air" || o.state === "down" || o.state === "ko" || !o.grounded)) return false;
    // Both swung at the same moment: it is a trade (both land), and one time in ten a clash where you mash it out.
    // "At the same moment" means their blow lands within a few frames of ours, so whoever happens to be processed first gets no free hit.
    const sw = this.phase === "fight" && !this.clash && !e.unb && f.state !== "ult" && o.state !== "ult" && o.inv <= 0 && f.inv <= 0 ? this.swinging(o) : null;
    if (sw && this.inRange(o, f, sw.ev.range)) {
      o.active = []; if (sw.idx >= 0) o.evI = Math.max(o.evI, sw.idx + 1);
      if (rand() < .1) { this.startClash(f, o); return true; }
      const rO = this.strike(o, f, { ...this.hitOf(sw.ev), trade: true }), rF = this.strike(f, o, { ...this.hitOf(e), trade: true });
      if (rO) o.connected = true;
      if (rO || rF) this.popup((f.x + o.x) / 2, Math.min(f.y, o.y) - 64, "TRADE!", "#ffd86b");
      return rF !== false;
    }
    const r = f.state === "ult" ? { ...this.hitOf(e), chip: .25 } : this.hitOf(e);
    return this.strike(f, o, r) !== false;
  }

  private fire(f: Fighter, o: Fighter, e: Ev) {
    const fy = f.y;
    switch (e.k) {
      case "hit": f.active.push({ ev: e, until: f.t + .09 }); if (this.hitAny(f, o, e)) { f.connected = true; f.active.pop(); } else this.sfx(e.heavy ? "slash" : "jump"); break;
      case "proj": {
        const ground = e.shape === "ground";
        this.projs.push({ owner: f, x: f.x + f.face * 14, y: ground ? GROUND - 4 : fy + e.oy, vx: f.face * e.sp, vy: e.vy ?? 0, dmg: e.dmg, r: e.r, shape: e.shape, life: e.life, pierce: !!e.pierce, homing: !!e.homing, heavy: !!e.heavy, hit: false, t: 0, ult: f.state === "ult", hold: f.holdT > 0 || undefined });
        if (!(f.state === "ult" && e.shape === "bullet")) this.sfx(e.shape === "bullet" ? "shot" : e.shape === "shuriken" || e.shape === "slice" ? "slash" : "blast");
        else if (this.sfxFlag % 3 === 0) this.sfx("shot");
        this.sfxFlag++;
        break;
      }
      case "dash": f.dashV = e.v * f.face; f.dashT = e.d; this.sfx("slash"); break;
      case "warp": {
        this.ghost(f);
        const side = Math.sign(f.x - o.x) || 1;
        let nx = e.side === "behind" ? o.x - side * e.dist : o.x + side * e.dist;
        if (nx < this.minX() + 4 || nx > this.maxX() - 4) nx = e.side === "behind" ? o.x + side * e.dist : o.x - side * e.dist;
        f.x = clamp(nx, this.minX(), this.maxX()); f.face = o.x >= f.x ? 1 : -1; f.y = o.grounded ? GROUND : f.y;
        this.sfx("slash"); this.burst(f.x, f.y - 24, 10, f.col.l, 90); this.ghost(f);
        break;
      }
      case "beam": this.beams.push({ owner: f, oy: e.oy, len: e.len, h: e.h, d: e.d, dmg: e.dmg, tick: e.tick, acc: e.tick, t: 0 }); this.sfx("beam"); break;
      case "pillar": this.haz.push({ kind: "pillar", owner: f, x: o.x, t: 0, delay: e.delay, dmg: e.dmg, w: e.w, done: false, sx: 0 }); this.sfx("charge"); break;
      case "meteor": this.haz.push({ kind: "meteor", owner: f, x: clamp(o.x + e.dx, 18, 302), t: 0, delay: e.delay, dmg: e.dmg, w: 24, done: false, sx: Math.sign(e.dx) || 1 }); break;
      case "strike": {
        const v = o;
        const r = this.strike(f, v, { dmg: e.dmg, kb: e.kb, stun: e.stun, heavy: e.heavy, launch: e.launch, unb: true, hs: e.heavy ? 6 : 0 });
        if (r) {
          const px = v.x + (rnd() - .5) * 18, py = v.y - 12 - rnd(30);
          if (e.fx === "slash") this.fxs.push({ kind: "slash", x: px, y: py, t: 0, max: .22, a: rnd(Math.PI), c: f.col.w });
          else if (e.fx === "punch") this.fxs.push({ kind: "star", x: px, y: py, t: 0, max: .2, a: 0, c: f.col.w });
          else this.fxs.push({ kind: "ring", x: v.x, y: v.y - 26, t: 0, max: .4, a: 0, c: f.col.l, r: 36 });
          this.sfx(e.heavy ? "heavy" : "slash");
        }
        break;
      }
      case "nova": {
        this.fxs.push({ kind: "ring", x: f.x, y: f.y - 24, t: 0, max: .7, a: 0, c: f.col.l, r: e.r }, { kind: "ring", x: f.x, y: f.y - 24, t: 0, max: .5, a: 0, c: "#fff", r: e.r * .7 });
        this.burst(f.x, f.y - 24, 40, f.col.l, 220);
        if (Math.abs(o.x - f.x) < e.r) this.strike(f, o, { dmg: e.dmg, kb: e.kb, stun: .8, heavy: true, launch: 170, unb: true, hs: 10 });
        f.hp = Math.min(f.maxHp, f.hp + e.heal);
        break;
      }
      case "heal": f.hp = Math.min(f.maxHp, f.hp + e.hp); this.sfx("heal"); for (let i = 0; i < 18; i++) this.parts.push({ x: f.x + (rnd() - .5) * 24, y: f.y - rnd(54), vx: 0, vy: -20 - rnd(30), life: .8, max: .8, c: i % 2 ? "#9ff7b0" : "#fff", s: 2, g: 0 }); break;
      case "fx":
        if (e.what === "charge") { f.aura = (f.state === "ult" ? .9 : .6); this.sfx("charge"); }
        else if (e.what === "shake") this.shake = Math.max(this.shake, e.a ?? 2);
        else if (e.what === "flash") { this.flashA = e.a ?? .5; this.flashC = "255,255,255"; }
        else if (e.what === "crack") this.crack = { x: o.x, y: o.y - 26, t: 0 };
        else if (e.what === "domain") { this.domain = { owner: f, t: 0 }; this.sfx("boom"); }
        else if (e.what === "dimoff") this.domain = null;
        break;
      case "counter": f.counterT = e.w; f.counterEv = e.then; break;
      case "armor": f.armor = e.hits; f.armorT = e.s; this.sfx("charge"); break;
      case "buff":
        f.buffT = e.s; if (e.stat === "speed") f.buffSpd = Math.min(.5, e.amt); else f.buffDef = Math.min(.5, e.amt);
        this.ring(f.x, f.y - 26, f.col.l, 26); this.sfx("charge"); break;
      case "debuff": f.debuffNext = { eff: e.eff, amt: e.amt, s: e.s }; break;
      case "trap": { const x = e.seal ? clamp(f.x + f.face * 34, this.minX(), this.maxX()) : o.x; this.haz.push({ kind: "trap", owner: f, x, t: 0, delay: .3, dmg: e.dmg, w: 26, done: false, sx: 0, life: e.s + .3 }); this.sfx("charge"); break; }
      case "summon": this.haz.push({ kind: "summon", owner: f, x: clamp(f.x + f.face * 20, this.minX(), this.maxX()), t: 0, delay: .2, dmg: e.dmg, w: 22, done: false, sx: f.face, life: e.s + .5, hits: e.hits, every: e.s / e.hits, acc: 0 }); this.sfx("charge"); break;
      case "float": if (Math.abs(o.x - f.x) < 150 && this.strike(f, o, { dmg: 3, kb: 20, stun: .3, hs: 4, launch: 190, unb: true }) === "hit") { o.floatT = e.s; this.popup(o.x, o.y - 62, "FLOAT!", f.col.l); } break;
      case "gim": this.gimFire(f, o, e.what, e.a); break;
      case "tstop":
        if (o.inv <= 0 && o.state !== "ko" && !o.falling && this.phase === "fight") { o.stopT = e.s; this.flashA = Math.max(this.flashA, .3); this.flashC = "200,200,255"; this.popup(o.x, o.y - 62, "TIME STOP!", "#c9b8ff"); this.sfx("ult"); }
        break;
      case "inv": f.inv = Math.max(f.inv, e.s); break;
      case "ultgo": this.ultGo(f, o, e.reach); break;
    }
  }

  /** The ultimate's opening lands, is guarded, or misses. If it lands the world stops for the fighter's animated ultimate. */
  private ultGo(f: Fighter, o: Fighter, reach: Extract<Ev, { k: "ultgo" }>["reach"]) {
    const pk = f.ch.pack; f.inv = 0;
    if (!pk) return;
    const dx = (o.x - f.x) * f.face, dy = Math.abs(o.y - f.y);
    const inReach = reach === "line" ? dx > -8 && dy < 44 : reach === "rush" ? dx > -12 && dx < 64 && dy < 50 : reach === "area" ? Math.abs(o.x - f.x) < 120 && dy < 70 : true;
    if (!inReach || o.inv > 0 || o.state === "ko" || o.falling || this.phase !== "fight") {
      this.popup(f.x + f.face * 20, f.y - 62, "MISSED", "#c9b8ff"); this.ring(f.x + f.face * 30, f.y - 26, f.col.l, 40); this.burst(f.x + f.face * 30, f.y - 26, 18, f.col.l, 200); this.sfx("blast");
      return;
    }
    if (o.grounded && (o.state === "block" || o.state === "back")) { this.strike(f, o, { dmg: ultDamage(pk.g.ult), kb: 230, stun: .5, heavy: true, chip: .2, hs: 8 }); this.popup(o.x, o.y - 62, "GUARDED", "#9fe8ff"); return; }
    const scale = Math.max(.55, 1 - o.gotHit * .035), ms = pk.u.ms, dur = animLen(ms) / 1000 / ULT_SPEED;
    const imp = pk.u.imp.length ? pk.u.imp.map((x) => Math.min(dur - .1, x / 1000 / ULT_SPEED)) : [dur * .6];
    this.beams = this.beams.filter((b) => b.owner !== o); if (this.domain?.owner === o) this.domain = null;
    o.move = null; o.active = []; o.dashT = 0; o.parryT = 0; o.counterT = 0; o.aura = 0; o.state = "hit"; o.stun = 99; o.vx = 0; o.t = 0;
    let dmg = ultDamage(pk.g.ult) * f.ch.power * f.pow * scale * (1 - o.buffDef) * o.guard;
    // Serious Punch is the whole joke of the character: it takes nearly everything off whoever it lands on
    if (/serious punch/i.test(pk.g.ult.name ?? "")) dmg = Math.max(dmg, o.maxHp * .92);
    if (f.tr.gim === "twob") dmg *= 1.5;
    // a fighter with a knockout film plays it instead, but only when this hit is certain to finish them: enough damage,
    // and no death form or revive waiting to get them back up (a film that ends with them standing would be a lie)
    const sure = dmg >= o.hp && !(o.tr.deathForm && !o.deathUsed) && !(o.tr.revive && o.revives > 0);
    // the film is one fixed picture (its own opponent, whoever you are really fighting), played on any knockout as long as it is
    // already loaded: a black screen is worse than the live ultimate
    const src = `/clash/film/${f.ch.slug}.mp4`;
    // the three-ultimate fighters play their chosen cinematic whenever the ultimate connects, lethal or not; damage and timing are the same either way
    const uv = pk.uv, usrc = uv ? ultFilm(f.ch.slug!, f.ultN, f.ultVar) : "";
    if (USE_FILMS && uv && this.o.filmReady?.(usrc) !== false) {
      const fd = (uv.d[f.ultN - 1]?.[f.ultVar - 1] ?? 9) / ULT_SPEED;
      this.cine = { f, v: o, t: 0, dur: fd, kind: "anim", dmg, imp: [fd - .05], next: 0, film: usrc };
      this.ultFx(f, o); this.sfx("boom"); return;
    }
    if (USE_FILMS && pk.ko && !uv && sure && this.o.filmReady?.(src) !== false) {
      const fd = pk.ko / 1000 / ULT_SPEED;
      this.cine = { f, v: o, t: 0, dur: fd, kind: "anim", dmg, imp: [fd - .05], next: 0, film: src };
      this.sfx("boom"); return;
    }
    // a form with an approved keyframe sheet gets its own cinematic: sixteen keyframes, the blows landing on the strike beats (9 to 12)
    if (f.tr.flurry) {
      // the fast punch flurry: sixteen quick blows, the same damage split across them
      const fimp = Array.from({ length: 16 }, (_, i) => .35 + i * .115);
      this.cine = { f, v: o, t: 0, dur: 2.5, kind: "anim", dmg, imp: fimp, next: 0, fx: f.x, vx: o.x, flurry: true };
      this.ultFx(f, o); return;
    }
    if (draftUlt(f.ch.slug)) {
      this.cine = { f, v: o, t: 0, dur: DRAFT_KEYS * DRAFT_STEP + .25, kind: "anim", dmg, imp: [8, 9, 10, 11].map((k) => k * DRAFT_STEP), next: 0, fx: f.x, vx: o.x, draft: true };
      this.ultFx(f, o); return;
    }
    this.cine = { f, v: o, t: 0, dur, kind: "anim", dmg, imp, next: 0, fx: f.x, vx: o.x };
    this.ultFx(f, o);
  }
  /** what each gimmick fighter's ultimate does on top of its hits */
  private ultFx(f: Fighter, o: Fighter) {
    const gk = f.tr.gim;
    if (gk === "monika") { const ks = ["left", "right", "up", "down", "punch", "kick", "blast", "special"]; const map = ks.slice(); for (let i = map.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [map[i], map[j]] = [map[j], map[i]]; } o.scr = { t: 5, map }; this.popup(o.x, o.y - 66, "INPUTS REWRITTEN", "#6fe08a"); }
    if (gk === "kaguya") o.dud = 5;
    if (gk === "mai") this.dark = 5;
    this.flashA = .8; this.flashC = "255,255,255"; this.sfx("boom");
  }
  private updateCine(dt: number) {
    const c = this.cine!;
    // the other fighter can answer an ultimate that is still winding up with one of their own
    if (c.kind === "cut") {
      const r = this.other(c.f);
      if (this.canUltClash(r, c.f)) {
        const lv = clamp(this.st.difficulty, 0, 5), wants = r.ai ? rand() < dt * (.4 + lv * .5) : r.inp.buf.ult > 0 || r.inp.edge.ult;
        if (wants) { r.inp.buf.ult = 0; this.startUltClash(c.f, r); return; }
      }
    }
    c.t += dt;
    if (c.kind === "anim") {
      if (c.f.tr.gim === "bocchi") { const e = c.f.inp.edge; if (e.punch || e.kick || e.blast || e.special) c.taps = (c.taps ?? 0) + 1; }
      if (c.fz! > 0) { c.fz! -= dt; c.t -= dt; return; } // a frame of stillness on every blow
      while (c.next! < c.imp!.length && c.t >= c.imp![c.next!]) { c.next!++; this.ultImpact(c, c.next === c.imp!.length); }
      if (c.t >= c.dur) this.endUlt(c);
      return;
    }
    if (c.t < c.dur) return;
    this.cine = null;
    if (c.kind === "form") { this.flashA = .6; this.shake = Math.max(this.shake, 3); this.sfx("boom"); this.burst(c.f.x, c.f.y - 26, 30, c.f.col.l, 220); this.ring(c.f.x, c.f.y - 26, c.f.col.l, 44); }
    else { this.flashA = .7; this.shake = Math.max(this.shake, 2); this.sfx("boom"); }
  }
  /** One hit of the animated ultimate: its share of the damage, but nobody is finished off until the last one. */
  private ultImpact(c: NonNullable<Match["cine"]>, last: boolean) {
    const f = c.f, v = c.v!, rhythm = f.tr.gim === "bocchi" ? .6 + Math.min(1, (c.taps ?? 0) / c.imp!.length) : 1, share = c.dmg! / c.imp!.length * rhythm;
    if (v.gotHit === 0) f.comboDmg = 0;
    v.hp = last ? Math.max(0, v.hp - share) : Math.max(1, v.hp - share); f.comboDmg += share; v.gotHit++; f.combo = v.gotHit; f.comboT = 2.2; f.comboPop = .12;
    v.meter = Math.min(100, v.meter + share * .5);
    this.flashA = Math.max(this.flashA, .55); this.flashC = "255,255,255"; this.shake = Math.max(this.shake, 4); this.sfx("heavy"); if (last) this.sfx("boom");
    if (!c.film) { c.fz = c.flurry ? (last ? .08 : .015) : last ? .16 : Math.min(.07, .8 / c.imp!.length); c.last = c.t; }
  }
  private endUlt(c: NonNullable<Match["cine"]>) {
    this.cine = null;
    const f = c.f, v = c.v!, dir: 1 | -1 = v.x >= f.x ? 1 : -1;
    while (c.next! < c.imp!.length) { c.next!++; this.ultImpact(c, c.next === c.imp!.length); }
    this.endMove(f); f.inv = .25;
    v.stun = 0; v.state = "air"; v.y = Math.min(v.y, GROUND - 1); v.vy = -240; v.vx = dir * 210; v.slam = false; v.juggle = Math.max(v.juggle, 6); v.t = 0;
    // the hit lands in the arena too: anything breakable near it takes the blow, and the heaviest ultimates can take a cliff edge with them
    const si = f.ch.pack?.g.ult.stage_impact, rad = (si?.radius ?? 40) + 16;
    for (const p of this.props) if (Math.abs(p.d.x + p.d.width / 2 - v.x) < rad + p.d.width / 2) this.damageProp(p, si?.force ?? 30, f, !!si?.allowCollapse);
    if (f.tr.gim === "twob") { f.hp = 1; f.ghost = 1; this.popup(f.x, f.y - 66, "1 HP", "#ff6f8a"); }
    if (f.tr.gim === "miku") for (let i = 0; i < 6; i++) this.haz.push({ kind: "meteor", owner: f, x: clamp(v.x + (i - 3) * 24, 18, 302), t: 0, delay: .4 + i * .18, dmg: 4, w: 22, done: false, sx: 1 });
    this.flashA = .8; this.flashC = "255,255,255"; this.shake = Math.max(this.shake, 5); this.hitstop = Math.max(this.hitstop, 8 / 60);
    this.burst(v.x, v.y - 26, 30, f.col.l, 240); this.ring(v.x, v.y - 26, "#fff", 46);
    if (v.hp <= 0 && this.phase === "fight") this.knockout(v, f, dir);
  }
  /** Damage and time fill the form gauge; each form after the first fills it slower. */
  private snipeUp(f: Fighter, o: Fighter): boolean {
    f.inp.buf.special = 0;
    if (this.phase !== "fight" || f.gunT > 0) return false;
    if (f.snipeCd > 0) { this.popup(f.x, f.y - 66, `SCOPE ${Math.ceil(f.snipeCd)}s`, "#9a8fb5"); return true; }
    f.aimT = f.tr.snipe!.aim; f.aimAt = o; f.vx = 0; this.sfx("charge");
    return true;
  }
  /** The laser tracks its target for the whole aim, then the round lands for exactly the listed damage unless
   *  they dodged through it. Getting hit while aiming spoils the shot. */
  private snipeTick(f: Fighter, dt: number) {
    if (f.snipeCd > 0 && f.aimT <= 0) f.snipeCd -= dt;
    if (f.aimT <= 0) return;
    const sn = f.tr.snipe!;
    if (f.state === "hit" || f.state === "air" || f.state === "ko" || f.hp <= 0) { f.aimT = 0; f.snipeCd = sn.cd * .5; return; }
    const v = f.aimAt && !f.aimAt.out && f.aimAt.hp > 0 ? f.aimAt : this.other(f);
    f.aimAt = v; f.face = v.x >= f.x ? 1 : -1;
    f.aimT -= dt;
    if (f.aimT > 0) return;
    f.aimT = 0; f.snipeCd = sn.cd;
    this.shake = Math.max(this.shake, 4); this.sfx("boom"); this.flashA = .25; this.flashC = "255,240,220";
    const mx = f.x + f.face * 34, my = f.y - 33;
    this.fxs.push({ kind: "star", x: mx, y: my, t: 0, max: .12, a: 0, c: "#fff3a0", r: 6 });
    if (v.state === "dodge" || v.inv > 0) { this.popup(v.x, v.y - 60, "MISS", "#c9c3d9"); return; }
    // the listed damage exactly: strike multiplies by power, form and guard, so divide those back out
    const k = f.ch.power * f.pow * v.guard * (1 - v.buffDef);
    const r = this.strike(f, v, { dmg: sn.dmg / Math.max(.01, k), kb: 260, stun: .5, launch: 120, unb: true, heavy: true, hs: 8, noScale: true });
    if (r === "hit") { this.burst(v.x, v.y - 30, 14, "#ff4d6d", 160); this.popup(v.x, v.y - 64, "HEADSHOT", "#ff4d6d"); }
  }
  private gunUp(f: Fighter): boolean {
    const g = f.tr.gun!;
    if (this.phase !== "fight" || f.hp <= 0 || f.gunT > 0) return false;
    if (f.gunCd > 0) { this.popup(f.x, f.y - 66, `${g.name} ${Math.ceil(f.gunCd)}s`, "#9a8fb5"); return false; }
    f.gunT = g.dur; f.gunAcc = 0; this.sfx("charge"); this.popup(f.x, f.y - 66, g.name + "!", g.col === "#3a3a46" ? "#c9c3d9" : g.col);
    return false; // not a move: she keeps walking, jumping and fighting while it sprays
  }
  /** Full auto while the timer runs: a round every 1/rate s out of the muzzle, scattered a little, held fire while hit. */
  private gunTick(f: Fighter, dt: number) {
    if (f.gunCd > 0 && f.gunT <= 0) f.gunCd -= dt;
    if (f.gunT <= 0) return;
    const g = f.tr.gun!;
    f.gunT -= dt;
    if (f.gunT <= 0) { f.gunCd = g.cd; return; }
    if (f.state === "hit" || f.state === "air" || f.state === "ko" || f.state === "ult") return;
    f.gunAcc += dt;
    const fy = f.y - 30 - (f.state === "block" ? -4 : 0);
    while (f.gunAcc >= 1 / g.rate) {
      f.gunAcc -= 1 / g.rate;
      this.projs.push({ owner: f, x: f.x + f.face * (10 + g.len), y: fy, vx: f.face * g.sp, vy: (rand() - .5) * g.spread, dmg: g.dmg, r: 1.5, shape: "bullet", life: .9, pierce: false, homing: false, heavy: false, hit: false, t: 0, ult: false });
      this.fxs.push({ kind: "star", x: f.x + f.face * (12 + g.len), y: fy, t: 0, max: .06, a: 0, c: "#fff3a0", r: 3 });
      if (rand() < .35) this.sfx("hit");
    }
  }
  private formGain(f: Fighter, amt: number) {
    if (!f.nx || f.formG >= 100) return;
    f.formG = Math.min(100, f.formG + amt / (1 + f.formTier * .2));
    if (f.formG >= 100) { this.popup(f.x, f.y - 70, "FORM READY", "#ffd86b"); this.sfx("charge"); this.ring(f.x, f.y - 26, "#ffd86b", 26); }
  }
  /** The form key with a full gauge: the next form, its moves, a refill of ki and a little life. Works mid-combo too. */
  private transform(f: Fighter, o: Fighter): boolean {
    f.inp.buf.form = 0;
    if (f.noE > 0) { this.popup(f.x, f.y - 62, "E LOCKED", "#ff6f8a"); return false; }
    if (f.tr.gim && this.gimE(f, o)) return true;
    // every other fighter with a kit: E uses it, unless the form gauge is full (then the form comes first)
    if (f.tr.kit && !f.tr.gun && !(f.nx && f.formG >= 100) && this.kitE(f, o)) return true;
    // gunners: the form key pulls the gun, unless the form gauge is full (then it transforms as usual)
    if (f.tr.gun && !(f.nx && f.formG >= 100)) return this.gunUp(f);
    if (this.phase !== "fight" || !f.nx || f.formG < 100 || f.hp <= 0) return false;
    const nx = f.nx, frac = f.hp / f.maxHp, comboing = o.state === "hit" || o.state === "air";
    f.setChar(nx); f.maxHp = Math.round(nx.hp * f.tr.hpMul * HP_MUL); f.hp = Math.min(f.maxHp, f.maxHp * frac + f.maxHp * .08); f.ghost = f.hp;
    f.formG = 0; f.formTier++;
    this.cancelMove(f); f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.vx = 0; f.inv = .4; f.ki = 100; f.aura = .8; f.glow = .6;
    // the power-up blows a close opponent back, unless they are already in a combo (then it is a combo extension)
    if (!comboing && Math.abs(o.x - f.x) < 46 && o.grounded && o.hp > 0 && o.inv <= 0) { const d = o.x >= f.x ? 1 : -1; this.cancelMove(o); o.state = "hit"; o.stun = .3; o.t = 0; o.vx = d * 220; }
    this.cine = { f, t: 0, dur: 1.0, kind: "form" }; this.sfx("ult"); this.flashA = .45; this.flashC = "255,255,255";
    this.popup(f.x, f.y - 66, (nx.form ?? "").toUpperCase().slice(0, 22) + "!", f.col.l);
    return true;
  }

  /** A combo reaching the next rank: a sting, a ring and a little meter and ki. */
  private rankUp(a: Fighter, v: Fighter, i: number) {
    a.meter = Math.min(100, a.meter + 3 + i * 2); a.ki = Math.min(100, a.ki + 6); a.rankPop = .45;
    this.ring(v.x, v.y - 26, i >= 5 ? "#fff3a0" : RANKS[i][2] as string, 18 + i * 4); this.sfx(i >= 4 ? "charge" : "select");
    if (i >= 3) { this.flashA = Math.max(this.flashA, .12 + i * .02); this.flashC = "255,240,200"; this.hitstop = Math.max(this.hitstop, (3 + i) / 60); }
  }
  /** A finished combo of five or more pays out in meter and ki, and says how long it was. */
  private comboEnd(a: Fighter, v: Fighter) {
    const n = v.gotHit; if (a.hp <= 0 || this.phase !== "fight") return;
    a.meter = Math.min(100, a.meter + Math.min(24, n * .8)); a.ki = Math.min(100, a.ki + Math.min(30, n));
    this.popup(a.x, a.y - 66, `${n} HIT COMBO!`, n >= 15 ? "#fff3a0" : "#ffd86b");
  }

  // ---------------------------------------------------------------- stage props -------------------------------------------
  private inProp(p: Prop, x: number, y: number, r: number) { const d = p.d; return x + r > d.x && x - r < d.x + d.width && y + r > d.y && y - r < d.y + d.height; }
  private updateProps(dt: number) {
    if (!this.props.length) return;
    for (const p of this.props) p.shake = Math.max(0, p.shake - dt);
    // a fighter flung into a prop smashes into it; shots crash into whatever is in their way
    for (const f of this.fs) {
      if (!(f.state === "air" || f.state === "hit" || f.falling) || Math.abs(f.vx) < 110) continue;
      for (const p of this.props) if (!p.broken && !p.d.collapse && this.inProp(p, f.x, f.y - 20, 8)) { this.damageProp(p, 10 + Math.abs(f.vx) / 40, this.other(f), false); f.vx *= .6; }
    }
    for (const q of this.projs) if (q.life > 0) for (const p of this.props) if (!p.broken && !p.d.collapse && this.inProp(p, q.x, q.y, q.r)) { this.damageProp(p, q.dmg, q.owner, false); if (!q.pierce) q.life = -1; }
  }
  /** Damage a prop (more from its weak element). Cliff lips only give way to an ultimate, and take the floor with them. */
  private damageProp(p: Prop, dmg: number, by: Fighter | null, collapse: boolean) {
    if (p.broken || (p.d.collapse && !collapse)) return;
    p.hp -= dmg * (by && by.ch.elem.id === p.d.weakness ? 1.35 : 1); p.shake = .15;
    if (p.hp > 0) return;
    p.broken = true;
    const d = p.d, cx = d.x + d.width / 2, cy = d.y + d.height / 2;
    for (let i = 0; i < 26; i++) this.parts.push({ x: cx + (rnd() - .5) * d.width, y: cy + (rnd() - .5) * d.height, vx: (rnd() - .5) * 160, vy: -rnd(160), life: .7 + rnd(.5), max: 1.2, c: d.debrisColors[i % d.debrisColors.length] ?? "#888", s: 1 + (i % 2), g: 420 });
    this.sfx("heavy"); this.shake = Math.max(this.shake, 3); this.dust(cx, GROUND, 8);
    if (d.collapse && this.fx.edge !== "wall") {
      const [c0, c1] = d.collapse;
      if (c0 <= this.edgeL + 2) this.edgeL = Math.max(this.edgeL, c1 + 1); else if (c1 >= this.edgeR - 2) this.edgeR = Math.min(this.edgeR, c0 - 1);
      this.popup(cx, GROUND - 40, "THE EDGE BROKE!", "#ff9f5c");
      for (const f of this.fs) if (!f.falling && f.grounded && this.overVoid(f) && this.phase === "fight") this.startFall(f);
    }
  }

  // ---------------------------------------------------------------- physics -----------------------------------------------
  private overVoid(f: Fighter) { return this.fx.edge !== "wall" && (f.x < this.edgeL - 2 || f.x > this.edgeR + 2); }
  private canFall(f: Fighter) { return f.state === "hit" || f.state === "air" || f.state === "down" || f.state === "ko"; }
  private startFall(f: Fighter) {
    f.falling = true; f.state = "air"; f.t = 0; f.move = null; f.active = []; f.dashT = 0; f.vy = Math.max(f.vy, 40); f.aura = 0;
    this.beams = this.beams.filter((b) => b.owner !== f); this.sfx("jump");
  }
  private physics(f: Fighter, o: Fighter, dt: number) {
    const edge = this.fx.edge !== "wall";
    if (f.falling) {
      f.vy += G * this.gravK() * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.vx *= .985;
      if (f.y > GROUND + 78) this.ringOut(f);
      return;
    }
    if (f.dashT > 0) {
      f.dashT -= dt; f.x += f.dashV * dt; f.afterT -= dt;
      if (f.afterT <= 0) { f.afterT = .035; this.ghost(f); }
      // a dash stops at the opponent instead of passing through (a roll goes straight through; airborne never collides)
      if (f.state !== "dodge" && f.grounded && o.grounded && Math.abs(f.x - o.x) < 16 && Math.sign(o.x - f.x) === Math.sign(f.dashV)) { f.x = o.x - Math.sign(f.dashV) * 16; f.dashT = 0; }
    }
    f.x += f.vx * dt;
    const fall = this.phase === "fight" && edge && this.canFall(f);
    const hover = f.state === "dash" && !f.grounded && f.dashT > 0;
    if (!f.grounded || f.vy < 0) {
      if (!hover) f.vy += G * this.gravK() * (f.juggle > 0 && f.state === "air" ? .72 : 1) * (f.floatT > 0 ? .12 : 1) * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND) {
        if (fall && this.overVoid(f)) { this.startFall(f); return; }
        f.y = GROUND; this.land(f);
      }
    } else if (fall && this.overVoid(f)) { this.startFall(f); return; }
    if (f.grounded && !f.free) f.vx = shrink(f.vx, (this.fx.ice ? 150 : 900) * (this.dir?.slick(f.x) ?? 1) * dt);
    // edges: walls keep you in; on a cliff you stay on the floor unless something knocks you off it
    const lo = edge ? (this.canFall(f) ? -14 : this.edgeL) : WALL_L, hi = edge ? (this.canFall(f) ? 334 : this.edgeR) : WALL_R;
    if (!edge && f.state === "air" && !f.wallBounced && this.phase === "fight" && Math.abs(f.vx) > 110 && (f.x <= lo || f.x >= hi)) this.wallBounce(f, f.x <= lo ? 1 : -1);
    f.x = clamp(f.x, lo, hi);
  }
  private wallBounce(f: Fighter, dir: number) {
    const a = this.other(f), zap = !!this.fx.electric, px = f.x < 160 ? WALL_L : WALL_R;
    f.wallBounced = true; f.vx = dir * Math.max(60, Math.abs(f.vx) * .45); f.vy = Math.min(f.vy, -125);
    this.sfx(zap ? "boom" : "heavy"); this.shake = Math.max(this.shake, 3); this.hitstop = Math.max(this.hitstop, 5 / 60);
    this.burst(px, f.y - 26, zap ? 22 : 12, zap ? "#aef4ff" : "#fff", 150); this.ring(px, f.y - 26, zap ? "#aef4ff" : "#fff", 26);
    this.popup(f.x, f.y - 62, zap ? "ZAP!" : "WALL BOUNCE", zap ? "#aef4ff" : "#ffd86b");
    if (zap) { this.flashA = Math.max(this.flashA, .18); this.flashC = "150,235,255"; }
    this.extra(f, a, zap ? 8 : 4, dir);
  }
  /** Damage that is not an attack (wall, floor, hazards) but still counts toward the combo. */
  private extra(v: Fighter, a: Fighter | null, dmg: number, dir: number) {
    if (this.phase !== "fight") return;
    v.hp = Math.max(0, v.hp - dmg);
    if (a) { if (v.gotHit === 0) a.comboDmg = 0; v.gotHit++; a.combo = v.gotHit; a.comboT = 2.2; a.comboPop = .12; a.comboDmg += dmg; a.meter = Math.min(100, a.meter + dmg * .6); }
    if (v.hp <= 0) this.knockout(v, a ?? this.other(v), dir);
  }
  private land(f: Fighter) {
    const hard = f.vy > 220;
    this.dust(f.x, GROUND, hard ? 8 : 3);
    if (f.state === "ko") { if (f.vy > 150) { f.vy *= -.32; f.y = GROUND - 1; this.sfx("heavy"); this.shake = Math.max(this.shake, 2); return; } f.vy = 0; f.vx *= .4; return; }
    if (f.state === "air") {
      if (f.slam && !f.bounced && f.hp > 0) {
        // ground bounce: the floor throws them back up so the combo carries on
        f.bounced = true; f.slam = false; f.vy = -240; f.y = GROUND - 1; f.vx *= .5;
        this.sfx("heavy"); this.shake = Math.max(this.shake, 3.5); this.hitstop = Math.max(this.hitstop, 4 / 60); this.ring(f.x, GROUND - 2, "#ffd86b", 28); this.burst(f.x, GROUND - 4, 14, "#fff", 150);
        this.popup(f.x, f.y - 62, "BOUNCE!", "#ffd86b"); this.extra(f, this.other(f), 3, Math.sign(f.vx) || 1);
        return;
      }
      f.vy = 0; f.state = "down"; f.t = 0; if (f.otg >= 2) f.inv = Math.max(f.inv, .6); f.vx *= .35; this.sfx("hit"); this.shake = Math.max(this.shake, 1.5);
      return;
    }
    f.vy = 0;
    if (f.state === "jump") { f.state = "idle"; f.t = 0; }
    else if ((f.move === NORMALS.dive || f.move === NORMALS.spike) && f.state !== "hit") { f.vx = 0; this.shake = Math.max(this.shake, 1.2); }
  }
  private pushApart() {
    const live = this.fs.filter((f) => !f.out);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.pushPair(live[i], live[j]);
  }
  private pushPair(a: Fighter, b: Fighter) {
    if (!a.grounded && !b.grounded) return;
    if (a.falling || b.falling) return;
    if (Math.abs(a.y - b.y) > 34) return;
    if ((a.state === "dodge" && a.dashV * a.face > 0) || (b.state === "dodge" && b.dashV * b.face > 0)) return; // a roll passes through
    const dx = b.x - a.x, min = 15;
    if (Math.abs(dx) < min) {
      const push = (min - Math.abs(dx)), dir = dx === 0 ? (a.face) : Math.sign(dx);
      const lo = this.minX(), hi = this.maxX();
      const aStuck = a.x <= lo + .5 || a.x >= hi - .5, bStuck = b.x <= lo + .5 || b.x >= hi - .5;
      if (aStuck) b.x += dir * push; else if (bStuck) a.x -= dir * push; else { a.x -= dir * push / 2; b.x += dir * push / 2; }
      a.x = clamp(a.x, lo, hi); b.x = clamp(b.x, lo, hi);
    }
  }

  // ---------------------------------------------------------------- combat ------------------------------------------------
  /** Resolves one attack against one target: parry, block (high / low rules), or a clean hit with scaling, counter-hit, juggle and bounce. */
  private strike(a: Fighter, v: Fighter, d: Hit): "hit" | "block" | "parry" | false {
    // Komi's hits make no sound and no text
    if (a.tr.gim === "komi") { this.hush = true; try { return this.strikeIn(a, v, d); } finally { this.hush = false; } }
    if (a.tr.pas === "vamp" || a.drainT > 0) { const hp0 = v.hp, r = this.strikeIn(a, v, d); if (r === "hit" && v.hp < hp0 && a.state !== "ko") a.hp = Math.min(a.maxHp, a.hp + (hp0 - v.hp) * (a.drainT > 0 ? .4 : .2)); return r; }
    return this.strikeIn(a, v, d);
  }
  private strikeIn(a: Fighter, v: Fighter, d: Hit): "hit" | "block" | "parry" | false {
    if (this.phase !== "fight" && this.phase !== "intro") return false;
    if (v.state === "ko" || v.state === "win" || v.inv > 0 || v.falling) return false;
    // knocked down: still hittable (a blitz) twice per combo, never by a throw
    const otg = v.state === "down";
    if (otg && (v.otg >= 2 || d.throw)) return false;
    const fromUlt = a.state === "ult", dir: 1 | -1 = v.x >= a.x ? 1 : -1, px = (a.x + v.x) / 2 + dir * 3, py = v.y - 14 - rnd(22);
    // passives on the receiving side
    if (v.tr.pas === "sense" && v.pasCd <= 0 && !fromUlt && !d.throw && v.free) { v.pasCd = 9; v.inv = Math.max(v.inv, .3); this.popup(v.x, v.y - 62, "SENSED", "#aef4ff"); this.ring(v.x, v.y - 26, "#aef4ff", 26); this.ghost(v); this.sfx("select"); return false; }
    if (v.tr.pas === "riposte" && v.pasCd <= 0 && !fromUlt && !d.throw && v.free && v.grounded && a.state !== "hit") {
      v.pasCd = 10; a.move = null; a.active = []; a.dashT = 0; a.state = "hit"; a.stun = .35; a.t = 0; a.vx = -dir * 120; v.face = a.x >= v.x ? 1 : -1;
      this.popup(v.x, v.y - 62, "RIPOSTE", "#ffd86b"); this.ring(v.x, v.y - 26, "#ffd86b", 28); this.sfx("block");
      this.strike(v, a, { dmg: 7, kb: 260, stun: .45, heavy: true, hs: 5 }); return "parry";
    }
    if (v.tr.pas === "tank") d = { ...d, dmg: d.dmg * .8 };
    d = this.loreHit(a, v, d);
    if (a.tr.pas === "rage" && !d.throw) d = { ...d, dmg: d.dmg * (1 + (1 - Math.max(0, a.hp / a.maxHp)) * .5) };
    // PARRY: guard in the last instant, and the attack is turned back on its owner. Ultimates and throws cannot be parried.
    if (v.parryT > 0 && v.free && v.grounded && !fromUlt && !d.throw) { this.parry(a, v, px, py); return "parry"; }
    // Kaguya's How Cute: their next few hits do no damage at all
    if (a.dud > 0 && !fromUlt && !d.throw) { a.dud--; d = { ...d, dmg: 0 }; this.popup(v.x, v.y - 62, "HOW CUTE", "#ff9fb0"); }
    // THROW TECH: press punch and kick together as the grab lands and both are pushed apart with nothing taken
    if (d.throw && v.techT > 0 && v.free && v.grounded) {
      a.move = null; a.active = []; a.state = "hit"; a.stun = .22; a.t = 0; a.vx = -dir * 170; v.vx = dir * 170; v.techT = 0;
      this.popup((a.x + v.x) / 2, v.y - 62, "THROW TECH!", "#aef4ff"); this.ring(px, py, "#aef4ff", 26); this.sfx("block"); this.hitstop = Math.max(this.hitstop, 5 / 60);
      return "parry";
    }
    // a counter stance catches the attack and answers it (ultimates and throws go straight through)
    if (v.counterT > 0 && v.counterEv && !fromUlt && !d.throw && !d.trade) { this.reversal(a, v); return "parry"; }
    if (v.burstT > 0 && v.gotHit >= 2 && !fromUlt && !d.throw) { this.burstBreak(a, v); return "parry"; }
    // crouching blocks mid and low, standing (holding away) blocks mid and high
    const guard = !d.unb && v.grounded && ((v.state === "block" && d.ht !== "high") || (v.state === "back" && d.ht !== "low"));
    if (guard) {
      // INSTANT BLOCK: the guard went up in the last few frames before the hit, so it costs less, pushes back less and fills no guard meter
      const inst = this.clock - v.guardAt < .26 && !fromUlt;
      const dmg = d.dmg * a.ch.power * a.pow * v.guard * (d.chip ?? .12) * (inst ? .4 : 1);
      v.hp = Math.max(1, v.hp - dmg); v.vx = dir * Math.min(d.kb, 140) * (inst ? .2 : .55); v.ki = Math.min(100, v.ki + (inst ? 6 : 3)); v.glow = .1;
      if (this.o.training && a.move && a === this.fs[0]) this.trAdv = -Math.round((a.move.dur - a.t) * 60);
      if (inst) { this.popup(v.x, v.y - 62, "INSTANT BLOCK", "#aef4ff"); v.meter = Math.min(100, v.meter + 3); }
      else v.guardM += (d.heavy ? 18 : 10) + d.dmg * .7;
      if (v.guardM >= 100) {
        // GUARD CRUSH: out of guard, so the block breaks and they are left standing open
        v.guardM = 30; v.state = "hit"; v.stun = 1.05; v.t = 0; v.vx = dir * 90; v.move = null; v.flash = .12; v.flashCol = "#ffb15c";
        this.popup(v.x, v.y - 66, "GUARD CRUSH!", "#ffb15c"); this.ring(v.x, v.y - 26, "#ffb15c", 34); this.sfx("heavy"); this.hitstop = Math.max(this.hitstop, 9 / 60); this.shake = Math.max(this.shake, 3);
        a.connected = true; return "hit";
      }
      a.connected = true; a.meter = Math.min(100, a.meter + dmg * .4);
      if (a.grounded && !a.dashT && a.state !== "ult" && (v.x <= this.minX() + 2 || v.x >= this.maxX() - 2)) a.vx = -dir * Math.min(d.kb, 140) * .5;
      this.sfx("block"); this.burst(px, py, 5, "#9fe8ff", 80); this.fxs.push({ kind: "star", x: px, y: py, t: 0, max: .14, a: 0, c: "#bff3ff" });
      this.hitstop = Math.max(this.hitstop, 2 / 60);
      return "block";
    }
    // super armour: takes the damage but not the stagger
    if (v.armor > 0 && v.armorT > 0 && !d.throw && !fromUlt) {
      v.armor--; const dmg = d.dmg * a.ch.power * a.pow * v.guard * .8 * (1 - v.buffDef);
      v.hp = Math.max(1, v.hp - dmg); v.flash = .08; v.flashCol = "#ffd86b"; a.connected = true; a.meter = Math.min(100, a.meter + dmg * .5);
      this.popup(v.x, v.y - 62, "ARMOR", "#ffd86b"); this.sfx("block"); this.burst(px, py, 8, "#ffd86b", 110); this.hitstop = Math.max(this.hitstop, 4 / 60);
      return "block";
    }
    if (d.ht && v.grounded && (v.state === "block" || v.state === "back")) this.popup(v.x, v.y - 62, d.ht === "high" ? "OVERHEAD!" : "LOW!", "#ffb15c");
    const stunned = v.state === "hit" || v.state === "air" || !v.grounded;
    const counter = !stunned && !d.throw && !d.trade && !fromUlt && !!v.move && v.state !== "ult" && v.evI < v.move.ev.length;
    // PUNISH: they swung, it is over, and they are stuck in the recovery: it hurts more and gives a longer stun, so it can lead to a combo
    const punish = !stunned && !counter && !d.throw && !d.trade && !fromUlt && !!v.move && v.state !== "ult" && v.evI >= v.move.ev.length;
    const scale = fromUlt || d.noScale ? 1 : Math.max(.22, 1 - v.gotHit * .048);
    const dmg = d.dmg * a.ch.power * a.pow * v.guard * scale * (counter ? 1.25 : punish ? 1.45 : 1) * (a.exT > 0 && a.state === "special" ? 1.35 : 1) * (v.loveT > 0 ? 1.1 : 1) * (a.mechT > 0 ? 1.4 : 1) * (a.luck > 0 ? 1.6 : 1) * (a.tr.gim === "zerotwo" && !this.bench[a.pl] ? 1.25 : 1) * this.beatK() * (a.linkT > 0 ? 1.15 : 1) * (otg ? .7 : 1) * (1 - v.buffDef);
    if (v.gotHit === 0) a.comboDmg = 0;
    v.hp = Math.max(0, v.hp - dmg); a.comboDmg += dmg; if (dmg >= 12 && this.dir) this.dir.bigHit = true;
    if (d.drain) a.hp = Math.min(a.maxHp, a.hp + d.drain);
    v.gotHit++; a.combo = v.gotHit; a.comboT = 2.2; a.comboPop = .12;
    this.formGain(a, dmg * 1.1); this.formGain(v, dmg * .8);
    const rk = RANKS.findIndex((r) => r[0] === v.gotHit); if (rk >= 0) this.rankUp(a, v, rk);
    if (v.move || v.state === "ult") { this.beams = this.beams.filter((b) => b.owner !== v); if (this.domain?.owner === v) this.domain = null; }
    v.move = null; v.active = []; v.dashT = 0; v.parryT = 0; v.aura = 0; v.flash = .09; v.flashCol = "#fff"; v.t = 0;
    if (!fromUlt) a.meter = Math.min(100, a.meter + dmg * .8);
    a.ki = Math.min(100, a.ki + 3);
    v.meter = Math.min(100, v.meter + dmg * .5);
    // launching: the first hit lifts, every further hit in the air lifts a little less, and a long enough juggle ends in a knockdown
    const wasAir = !v.grounded || v.state === "air";
    let lift = d.launch ?? 0;
    if (wasAir) { v.juggle += d.heavy ? 2 : 1; lift = Math.max(60, (d.launch ?? 150) - v.juggle * 9); }
    if (!wasAir && lift >= 200) v.juggle += 2; // a launcher spends juggle points too, so a route has a budget to plan
    if (v.hp <= 0 && lift < 110) lift = 110;
    if (lift > 0 || d.slam || wasAir) {
      v.state = "air"; v.y = Math.min(v.y, GROUND - 1);
      if (d.slam) { v.vy = 340; v.vx = dir * d.kb * .4; v.slam = true; }
      else if (v.juggle >= JUGGLE_MAX && v.hp > 0) { v.vy = 230; v.vx = dir * d.kb * .6; v.slam = false; }
      else { v.vy = -lift; v.vx = dir * d.kb * (wasAir ? .6 : 1); v.slam = false; }
    } else if (otg) {
      // blitz: a hit on the floor scoops them back up into the air for more
      v.state = "air"; v.y = GROUND - 1; v.vy = -185; v.vx = dir * 45; v.slam = false; v.juggle += 2; v.otg++;
      if (v.otg === 1) this.popup(v.x, v.y - 62, "BLITZ!", "#ff9fd8");
    } else { v.state = "hit"; v.stun = (d.stun + (counter ? .12 : 0) + (punish ? .24 : 0)) * Math.max(.5, 1 - Math.max(0, v.gotHit - 10) * .025); v.vx = dir * d.kb; } // long ground strings slowly run out of stun
    if (a.debuffNext && !d.trade) {
      const b = a.debuffNext; a.debuffNext = null; v.dot = { eff: b.eff, amt: b.amt, t: 0, max: Math.max(.6, b.s) };
      if (b.eff === "freeze" && v.state === "hit") v.stun += .3;
      this.popup(v.x, v.y - 70, b.eff.toUpperCase() + "!", DOT_COL[b.eff] ?? "#fff");
    }
    if (a.grounded && !a.dashT && a.state !== "ult" && (v.x <= this.minX() + 2 || v.x >= this.maxX() - 2)) a.vx = -dir * d.kb * .5;
    this.sfx(d.heavy ? "heavy" : "hit");
    this.burst(px, py, (d.heavy ? 14 : 8) + Math.min(12, v.gotHit >> 1), v.gotHit >= 15 ? "#fff3a0" : a.col.l, (d.heavy ? 150 : 100) + Math.min(80, v.gotHit * 3));
    // hit sparks: kicks slash, heavy hits blast the way they are sent, launchers light a flame under them
    const row = a.state === "kick" ? FX_ROW.slash : d.heavy && !lift ? FX_ROW.blast : FX_ROW.spark;
    this.fxs.push({ kind: "spr", x: px, y: py, t: 0, max: d.heavy ? .24 : .16, a: 0, c: d.heavy ? "#fff3a0" : "#fff", row, big: !!d.heavy || v.gotHit >= 10, flip: dir < 0 });
    if (lift >= 200 && !wasAir) this.fxs.push({ kind: "spr", x: v.x, y: GROUND - 14, t: 0, max: .3, a: 0, c: "#ffd86b", row: FX_ROW.flame, big: true, flip: dir < 0 });
    if (counter) { this.popup(v.x, v.y - 62, "COUNTER!", "#ff9f5c"); this.ring(px, py, "#ff9f5c", 22); }
    else if (punish) { this.popup(v.x, v.y - 62, "PUNISH!", "#ff6f8a"); this.ring(px, py, "#ff6f8a", 26); }
    this.hitstop = Math.max(this.hitstop, ((d.hs ?? (fromUlt ? 0 : 3)) + (counter ? 3 : 0) + (punish ? 5 : 0)) / 60);
    this.shake = Math.max(this.shake, d.heavy ? 2.5 : .8);
    if (a.invisT > 0) { a.invisT = 0; a.invisCd = 10; }
    this.loreAfter(a, v);
    if (v.hp <= 0 && this.phase === "fight") this.knockout(v, a, dir);
    return "hit";
  }

  /** A perfect guard in the middle of a combo: the combo breaks, the attacker is knocked back and stunned, the defender is free. */
  private burstBreak(a: Fighter, v: Fighter) {
    const side = Math.sign(v.x - a.x) || 1;
    if (a.move || a.state === "ult") this.beams = this.beams.filter((b) => b.owner !== a);
    a.move = null; a.active = []; a.dashT = 0; a.chase = false; a.state = "hit"; a.stun = .45; a.t = 0; a.vx = -side * 210; a.flash = .1; a.flashCol = "#ff9fd8";
    v.burstT = 0; v.parryCd = .3; v.state = v.grounded ? "idle" : "jump"; v.t = 0; v.stun = 0; v.vx = side * 60; if (!v.grounded) v.vy = Math.min(v.vy, -140);
    v.inv = .35; v.gotHit = 0; v.juggle = 0; v.slam = false; v.otg = 0; v.meter = Math.min(100, v.meter + 10); v.glow = .3;
    this.popup(v.x, v.y - 62, "BURST!", "#ff9fd8"); this.ring(v.x, v.y - 26, "#ff9fd8", 36); this.burst(v.x, v.y - 26, 22, "#ffc2e8", 190);
    this.sfx("block"); this.sfx("select"); this.hitstop = Math.max(this.hitstop, 10 / 60); this.flashA = Math.max(this.flashA, .25); this.flashC = "255,170,220"; this.ghost(v);
  }
  /** The defender's counter stance caught a hit: the attacker is stunned and the defender steps in with the stance's answer. */
  private reversal(a: Fighter, v: Fighter) {
    const then = v.counterEv!; v.counterT = 0; v.counterEv = null;
    if (a.move || a.state === "ult") this.beams = this.beams.filter((b) => b.owner !== a);
    a.move = null; a.active = []; a.dashT = 0; a.state = "hit"; a.stun = .5; a.t = 0; a.vx = 0; a.flash = .08; a.flashCol = "#aef4ff";
    this.ghost(v);
    const side = Math.sign(v.x - a.x) || 1;
    v.x = clamp(a.x + side * 20, this.minX(), this.maxX()); v.face = a.x >= v.x ? 1 : -1;
    this.start(v, { name: "reversal", state: "special", dur: Math.max(.4, ...then.map((e) => e.t)) + .25, cost: 0, ev: then }, 0);
    this.popup(v.x, v.y - 62, "REVERSAL!", "#aef4ff"); this.ring(v.x, v.y - 26, "#aef4ff", 30); this.sfx("block"); this.sfx("select");
    this.hitstop = Math.max(this.hitstop, 8 / 60); this.flashA = Math.max(this.flashA, .2); this.flashC = "150,235,255"; this.ghost(v);
  }
  private parry(a: Fighter, v: Fighter, px: number, py: number) {
    v.parryT = 0; v.parryCd = .12; v.ki = Math.min(100, v.ki + 12); v.meter = Math.min(100, v.meter + 9); v.glow = .35; v.flash = .1; v.flashCol = "#aef4ff"; v.state = "idle"; v.t = 0;
    const dir = v.x >= a.x ? 1 : -1;
    if (a.move || a.state === "ult") { this.beams = this.beams.filter((b) => b.owner !== a); }
    a.move = null; a.active = []; a.dashT = 0; a.state = "hit"; a.stun = .62; a.t = 0; a.vx = -dir * 85; a.flash = .08; a.flashCol = "#aef4ff";
    this.sfx("block"); this.sfx("select");
    this.fxs.push({ kind: "ring", x: px, y: py, t: 0, max: .35, a: 0, c: "#aef4ff", r: 30 }, { kind: "star", x: px, y: py, t: 0, max: .25, a: 0, c: "#ffffff" }, { kind: "text", x: v.x, y: v.y - 62, t: 0, max: .8, a: 0, c: "#aef4ff", s: "PARRY!" });
    this.burst(px, py, 16, "#aef4ff", 160);
    this.hitstop = Math.max(this.hitstop, 9 / 60); this.flashA = Math.max(this.flashA, .22); this.flashC = "150,235,255";
  }

  /** Before a knockout counts: a death form takes over, or a revive gets them back up. True if they are still in it. */
  private lastStand(v: Fighter, a: Fighter): boolean {
    if (this.phase !== "fight") return false;
    const df = v.tr.deathForm, rv = v.tr.revive;
    const getUp = () => {
      if (a.state === "ult" || a.move) this.endMove(a);
      this.beams = this.beams.filter((b) => b.owner !== a); if (this.domain && this.domain.owner === a) this.domain = null;
      this.cancelMove(v); v.state = "idle"; v.t = 0; v.vx = v.vy = 0; v.y = GROUND; v.falling = false; v.stun = 0;
      v.gotHit = 0; v.juggle = 0; v.otg = 0; v.inv = 1.2; v.ki = 100; v.aura = .8; v.glow = .6; v.layer = v.tr.bars;
      a.combo = 0; a.comboT = 0;
    };
    if (df && !v.deathUsed) {
      v.deathUsed = true; v.setChar(df); v.formTier++; v.formG = 0;
      v.maxHp = Math.round(df.hp * v.tr.hpMul * HP_MUL); v.hp = v.ghost = v.maxHp * .6;
      getUp();
      this.cine = { f: v, t: 0, dur: 1.2, kind: "form" }; this.sfx("ult"); this.slowT = Math.max(this.slowT, .6);
      this.flashA = .8; this.flashC = "255,255,255"; this.shake = Math.max(this.shake, 5);
      this.popup(v.x, v.y - 66, (df.form ?? "").toUpperCase().slice(0, 22) + "!", v.col.l);
      return true;
    }
    if (rv && v.revives > 0) {
      v.revives--; v.hp = v.ghost = v.maxHp * rv[1];
      getUp();
      // return by death rewinds: everyone back where the round began
      if (v.ch.name === "Subaru") { for (const f of this.fs) if (!f.out) { f.x = this.startX(f.pl); f.y = GROUND; f.vx = f.vy = 0; f.face = this.startFace(f.pl); } this.cancelMove(a); a.state = "idle"; a.t = 0; this.flashC = "40,0,60"; this.flashA = 1; }
      else { this.flashC = "255,255,255"; this.flashA = .6; }
      this.slowT = Math.max(this.slowT, .5); this.sfx("charge"); this.ring(v.x, v.y - 26, "#c9b8ff", 34);
      this.popup(v.x, v.y - 66, `${rv[2]}${v.revives ? ` (${v.revives} LEFT)` : ""}`, "#c9b8ff");
      return true;
    }
    return false;
  }

  private knockout(v: Fighter, a: Fighter, dir: number) {
    if (this.o.training) { v.hp = v.ghost = v.maxHp; v.state = "hit"; v.stun = .4; this.popup(v.x, v.y - 66, "RESET", "#9fe8ff"); return; }
    if (this.lastStand(v, a)) return;
    const bn = this.bench[v.pl];
    if (bn && bn.hp > 0) {
      // a tag team round only ends when the whole team is down: the partner jumps in
      v.hp = 0; v.state = "ko"; v.t = 0; v.vy = -240; v.vx = dir * 170; v.y = Math.min(v.y, GROUND - 1); v.move = null; v.active = []; v.aura = 0;
      this.pendingTag[v.pl] = 1.25; this.slowT = Math.max(this.slowT, .45); this.sfx("ko"); this.shake = Math.max(this.shake, 4); this.flashA = Math.max(this.flashA, .5); this.flashC = "255,255,255";
      this.popup(v.x, v.y - 62, "DOWN!", "#ff6f8a"); this.burst(v.x, v.y - 24, 24, "#fff", 220);
      if (a.state === "ult" || a.move) this.endMove(a);
      this.beams = this.beams.filter((b) => b.owner === a); if (this.domain && this.domain.owner !== a) this.domain = null;
      return;
    }
    v.state = "ko"; v.t = 0; v.vy = -240; v.vx = dir * 170; v.y = Math.min(v.y, GROUND - 1); v.move = null;
    if (this.fs.length > 2) {
      // three-way: they are out, and the round goes on until one is left
      v.out = true; v.active = []; v.aura = 0; this.beams = this.beams.filter((b) => b.owner !== v);
      const left = this.fs.filter((f) => !f.out);
      if (this.o.coop) {
        // humans against the boss: the round is over when the boss falls or both humans have
        const humans = left.filter((f) => f.pl !== 2), bossUp = left.some((f) => f.pl === 2);
        if (humans.length && bossUp) { this.popup(v.x, v.y - 62, "DOWN!", "#ff6f8a"); this.slowT = Math.max(this.slowT, .5); this.sfx("ko"); this.shake = Math.max(this.shake, 4); return; }
        a = bossUp ? this.fs[2] : humans[0] ?? a;
      } else if (left.length > 1) {
        this.popup(v.x, v.y - 62, "OUT!", "#ff6f8a"); this.burst(v.x, v.y - 24, 24, "#fff", 220);
        this.slowT = Math.max(this.slowT, .5); this.sfx("ko"); this.shake = Math.max(this.shake, 4); this.flashA = Math.max(this.flashA, .5); this.flashC = "255,255,255";
        return;
      }
      a = left[0] ?? a;
    }
    this.phase = "ko"; this.pt = 0; this.roundWinner = a.pl; this.slowT = 1.15; this.banner = "K.O."; this.bannerT = 0;
    this.sfx("ko"); this.shake = Math.max(this.shake, 5); this.flashA = .9; this.flashC = "255,255,255";
    if (a.state === "ult" || a.move) this.endMove(a);
    this.beams = []; this.domain = null; this.haz = [];
    this.burst(v.x, v.y - 24, 30, "#fff", 240);
  }

  // ---------------------------------------------------------------- clash ------------------------------------------------
  /** Both swung at once and the dice said clash: the world freezes and both players mash. Whoever mashes harder wins a heavy launcher. */
  private startClash(a: Fighter, b: Fighter) {
    a.active = []; b.active = [];
    const mid = clamp((a.x + b.x) / 2, this.minX() + 14, this.maxX() - 14), dir = b.x >= a.x ? 1 : -1;
    a.x = mid - dir * 12; b.x = mid + dir * 12; a.face = dir as 1 | -1; b.face = -dir as 1 | -1; a.vx = b.vx = 0;
    this.clash = { a, b, t: 0, bar: 0, dur: 1.9, seed: rand() * 100 }; this.clashCd = 4;
    this.sfx("boom"); this.sfx("ult"); this.flashA = Math.max(this.flashA, .55); this.flashC = "255,255,255"; this.shake = Math.max(this.shake, 3);
    this.ring(mid, GROUND - 26, "#fff", 46); this.burst(mid, GROUND - 26, 24, "#fff3a0", 200);
  }
  private updateClash(dt: number) {
    const c = this.clash!; c.t += dt;
    const lv = clamp(this.st.difficulty, 0, 5);
    const presses = (f: Fighter) => {
      if (f.ai) { f.ai.mash += [5, 7, 9, 12, 15, 18][lv] * (.65 + rnd(.7)) * dt; let n = 0; while (f.ai.mash >= 1) { f.ai.mash--; n++; } return n; }
      const e = f.inp.edge; return (e.punch ? 1 : 0) + (e.kick ? 1 : 0) + (e.blast ? 1 : 0) + (e.special ? 1 : 0);
    };
    const pa = presses(c.a), pb = presses(c.b);
    c.bar = clamp(c.bar + (pa - pb) * (c.ult ? .02 : .075), -1, 1);
    if (pa + pb > 0) { this.sfx("select"); this.burst((c.a.x + c.b.x) / 2, GROUND - 26, 4, pa >= pb ? c.a.col.l : c.b.col.l, 150); this.shake = Math.max(this.shake, 1.2); }
    if (rand() < .5) this.parts.push({ x: (c.a.x + c.b.x) / 2, y: GROUND - 26, vx: (rnd() - .5) * 220, vy: (rnd() - .5) * 220, life: .25, max: .25, c: "#fff", s: 1, g: 0 });
    if (c.t >= c.dur || Math.abs(c.bar) >= 1) this.endClash();
  }
  /** Someone's ultimate is winding up and the other fighter has a full bar too: they answer with their own and the two collide. */
  private canUltClash(r: Fighter, caster: Fighter) {
    return this.phase === "fight" && !this.clash && caster.state === "ult" && r.meter >= 100 && r.state !== "ult" && r.state !== "ko" && r.state !== "hit" && r.state !== "air" && r.grounded && !r.falling && !caster.falling && r.hp > 0;
  }
  private startUltClash(a: Fighter, b: Fighter) {
    this.cine = null; a.meter = 0; b.meter = 0; a.inv = b.inv = 0;
    this.beams = this.beams.filter((x) => x.owner !== a && x.owner !== b);
    const mid = clamp((a.x + b.x) / 2, this.minX() + 20, this.maxX() - 20), dir = b.x >= a.x ? 1 : -1;
    a.x = mid - dir * 16; b.x = mid + dir * 16; a.face = dir as 1 | -1; b.face = -dir as 1 | -1; a.vx = b.vx = 0; a.y = b.y = GROUND;
    // both are now caught in the middle of an ultimate pose
    b.move = b.mv.ult; b.state = "ult"; b.t = 0; b.evI = b.move.ev.length; b.aura = .9; a.evI = a.move!.ev.length; a.aura = .9;
    this.clash = { a, b, t: 0, bar: 0, dur: 10, seed: rand() * 100, ult: true }; this.clashCd = 6;
    this.sfx("boom"); this.sfx("ult"); this.flashA = Math.max(this.flashA, .8); this.flashC = "255,255,255"; this.shake = Math.max(this.shake, 5);
    this.ring(mid, GROUND - 26, "#fff", 70); this.burst(mid, GROUND - 26, 40, "#fff3a0", 260); this.popup(mid, GROUND - 80, "ULT CLASH!", "#fff3a0");
  }
  private endClash() {
    const c = this.clash!; this.clash = null;
    if (c.ult) {
      const { a, b } = c, w = c.bar > .08 ? a : c.bar < -.08 ? b : null, mid = (a.x + b.x) / 2;
      if (!w) {
        // a dead heat: both ultimates blow up in each other's faces
        for (const f of [a, b]) { this.cancelMove(f); f.inv = 0; f.aura = 0; f.state = "hit"; f.stun = .6; f.t = 0; f.vx = (f.x < mid ? -1 : 1) * 260; f.vy = -140; f.y = GROUND - 1; this.ghost(f); }
        this.popup(mid, GROUND - 74, "STALEMATE", "#fff"); this.ring(mid, GROUND - 26, "#fff", 60); this.sfx("boom"); this.hitstop = Math.max(this.hitstop, 10 / 60); this.shake = Math.max(this.shake, 5);
        return;
      }
      // whoever out-pushed the other lands their ultimate on them
      const l = w === a ? b : a; this.cancelMove(l); l.inv = 0; l.aura = 0; l.state = "idle"; l.t = 0; l.x = clamp(w.x + w.face * 30, this.minX(), this.maxX());
      w.state = "ult"; w.t = .3; w.connected = false; w.inv = 99; w.aura = 0; w.evI = w.move!.ev.length;
      this.popup(w.x, w.y - 70, "ULT CLASH WON!", w.col.l); this.flashA = Math.max(this.flashA, .5); this.flashC = "255,255,255";
      this.ultGo(w, l, "area");
      return;
    }
    const { a, b } = c, w = c.bar > .08 ? a : c.bar < -.08 ? b : null, mid = (a.x + b.x) / 2;
    if (!w) {
      for (const f of [a, b]) { this.cancelMove(f); f.state = "hit"; f.stun = .32; f.t = 0; f.vx = (f.x < mid ? -1 : 1) * 170; this.ghost(f); }
      this.popup(mid, GROUND - 70, "STALEMATE", "#fff"); this.ring(mid, GROUND - 26, "#fff", 40); this.sfx("block"); this.hitstop = Math.max(this.hitstop, 6 / 60);
      return;
    }
    const l = w === a ? b : a;
    this.cancelMove(w); w.state = w.grounded ? "idle" : "jump"; w.t = 0; w.connected = false;
    this.popup(w.x, w.y - 66, "CLASH WON!", w.col.l);
    this.strike(w, l, { dmg: 11 + Math.abs(c.bar) * 6, kb: 280, stun: .6, launch: 205, unb: true, heavy: true, hs: 10, noScale: true, trade: true });
    this.flashA = Math.max(this.flashA, .35); this.flashC = "255,255,255"; w.meter = Math.min(100, w.meter + 15);
  }

  // ---------------------------------------------------------------- ring out, tag, hazards --------------------------------
  private ringOut(f: Fighter) {
    const a = this.other(f), lava = this.fx.edge === "lava", ex = f.x < 160 ? this.edgeL : this.edgeR, dir = f.x < 160 ? 1 : -1;
    f.falling = false; f.vx = 0; f.vy = 0; f.move = null; f.dashT = 0;
    if (this.phase !== "fight") { f.x = f.x < 160 ? this.edgeL + 10 : this.edgeR - 10; f.y = GROUND; f.state = "down"; f.t = 0; return; }
    a.meter = Math.min(100, a.meter + 20); a.combo = 0;
    this.sfx("heavy"); this.sfx(lava ? "boom" : "ko"); this.shake = Math.max(this.shake, 4); this.flashA = Math.max(this.flashA, .25); this.flashC = lava ? "255,140,40" : "255,255,255";
    this.burst(ex, GROUND - 2, 24, lava ? "#ff9a3a" : "#fff", 190); this.ring(ex, GROUND - 6, lava ? "#ff9a3a" : "#aef4ff", 40);
    this.popup(ex + dir * 24, GROUND - 40, lava ? "BURNED!" : "RING OUT!", "#ffb15c");
    f.hp = Math.max(0, f.hp - f.maxHp * (lava ? .22 : .25));
    if (f.hp <= 0) { f.x = ex + dir * 8; f.y = GROUND - 1; this.knockout(f, a, dir); return; }
    f.x = ex + dir * 42; f.y = -34; f.state = "jump"; f.t = 0; f.inv = 1.5; f.stun = 0; f.gotHit = 0; f.juggle = 0; f.slam = false; f.bounced = false; f.wallBounced = false;
    this.hitstop = Math.max(this.hitstop, 8 / 60);
  }
  /** Q on the keyboard: a tap cycles to the next teammate, holding it pops that teammate out for an assist without swapping. The CPU just presses. */
  private tagKey(f: Fighter, o: Fighter): boolean {
    if (f.ai || !f.inp) return f.inp?.buf.tag > 0 && this.tag(f, o);
    const I = f.inp;
    if (I.edge.tag) f.qHold = .001;
    else if (I.held.tag && f.qHold > 0) { f.qHold += 1 / 60; if (f.qHold >= .3) { f.qHold = -1; return this.assist(f); } }
    else if (!I.held.tag) { const tap = f.qHold > 0; f.qHold = 0; if (tap) return this.tag(f, o); }
    return false;
  }
  /** The next teammate dashes in from behind for one hit and leaves again. Never swaps, so it works in a 1v1 too. */
  private assist(f: Fighter): boolean {
    const pl = f.pl, who = this.bench[pl];
    if (!who || who.hp <= 0 || this.assistT[pl] > 0 || this.phase !== "fight" || f.state === "ult" || f.state === "ko" || f.falling || this.cine) return false;
    this.assistT[pl] = 12; const foe = this.other(f);
    this.assists.push({ f: who, pl, t: 0, x0: clamp(f.x - f.face * 70, this.minX() + 8, this.maxX() - 8), x1: clamp(foe.x - f.face * 24, this.minX() + 8, this.maxX() - 8), hit: false, gt: 0 });
    who.face = f.face; this.sfx("select"); this.popup(f.x, 46, "ASSIST " + who.ch.name.toUpperCase().slice(0, 12), who.col.l); this.ring(f.x - f.face * 40, f.y - 24, who.col.l, 24);
    return true;
  }
  private updateAssists(dt: number) {
    for (const a of this.assists) {
      a.t += dt; a.gt += dt; const k = Math.min(1, a.t / .3), x = a.x0 + (a.x1 - a.x0) * k * k * (3 - 2 * k), me = this.fs[a.pl], foe = this.other(me);
      a.f.x = x; a.f.y = GROUND; a.f.face = foe.x >= x ? 1 : -1;
      if (a.gt > .05) { a.gt = 0; this.ghosts.push({ img: this.frameOf(a.f), x, y: GROUND, face: a.f.face, t: 0, max: .22 }); }
      if (!a.hit && a.t >= .3) {
        a.hit = true;
        if (Math.abs(foe.x - x) < 46 && foe.hp > 0 && foe.state !== "ko") { this.strike(a.f, foe, { dmg: 9, kb: 210, stun: .5, hs: 6, heavy: true, launch: 110, chip: .3 }); this.ring(x, GROUND - 24, a.f.col.l, 28); }
      }
    }
    this.assists = this.assists.filter((a) => a.t < .55);
  }
  /** Swap in the next teammate. Costs nothing, has a cooldown, carries your ki, super and combo over, and the partner arrives with a kick. */
  private tag(f: Fighter, o: Fighter, emergency = false): boolean {
    const pl = f.pl, bn = this.bench[pl];
    if (!bn || bn.hp <= 0 || f.tagCd > 0 || this.phase !== "fight" || f.state === "ult" || f.state === "ko" || f.falling || this.pendingTag[pl] > 0) return false;
    if (emergency) f.meter -= 50;
    f.inp.buf.tag = 0; f.qHold = -1;
    this.swapIn(pl, f, false, emergency);
    void o; return true;
  }
  private swapIn(pl: number, out: Fighter, auto: boolean, emergency = false) {
    const inn = this.bench[pl]; if (!inn || inn === out) return;
    this.ghost(out); this.burst(out.x, out.y - 24, 14, out.col.l, 130); this.ring(out.x, out.y - 24, out.col.l, 24);
    out.healCap = out.hp > 0 ? out.hp + (out.maxHp - out.hp) * .5 : 0; out.ghost = out.hp; out.move = null; out.active = []; out.dashT = 0; out.aura = 0; out.vx = 0;
    if (out.hp > 0) { out.state = "idle"; out.t = 0; }
    this.beams = this.beams.filter((b) => b.owner !== out);
    const o = this.other(out), lo = this.minX() + 10, hi = this.maxX() - 10;
    inn.ki = out.ki; inn.meter = out.meter; inn.combo = out.combo; inn.comboT = out.comboT; inn.comboDmg = out.comboDmg; inn.face = out.face; inn.tagCd = out.tagCd = 3.5; inn.assistCd = 0;
    inn.move = null; inn.active = []; inn.vx = 0; inn.vy = 0; inn.falling = false; inn.stun = 0; inn.flash = 0; inn.parryT = 0; inn.jumps = 0; inn.airDash = true; inn.stall = 3; inn.juggle = 0; inn.slam = false;
    inn.state = "idle"; inn.t = 0;
    this.queue[pl] = this.queue[pl].filter((x) => x !== inn); this.queue[pl].push(out); this.fs[pl] = inn; this.bench[pl] = this.queue[pl].find((x) => x.hp > 0) ?? null;
    if (auto || emergency) {
      inn.x = clamp(out.x, lo, hi); inn.y = -30; inn.state = "jump"; inn.inv = auto ? 1.2 : .8; inn.face = o.x >= inn.x ? 1 : -1;
    } else {
      inn.x = clamp(out.x - out.face * 60, lo, hi); inn.y = GROUND - 56; inn.vy = -60; inn.state = "jump"; inn.face = o.x >= inn.x ? 1 : -1; inn.inv = .15;
      this.start(inn, NORMALS.tagin, 0);
    }
    this.sfx("select"); this.sfx("slash"); this.ghost(inn); this.ring(inn.x, inn.y - 24, inn.col.l, 26); this.burst(inn.x, inn.y - 24, 16, inn.col.l, 140);
    this.popup(inn.x, 46, auto ? "TAG IN!" : emergency ? "TAG OUT!" : "TAG!", inn.col.l);
    this.hitstop = Math.max(this.hitstop, 4 / 60);
  }

  /** Runs the stage's events and drifts the fighters with a sliding floor. */
  private updateStage(dt: number) {
    const d = this.dir; if (!d) return;
    d.tick(dt);
    if (this.phase !== "fight" || this.cine) return;
    const ctx: StageCtx = {
      fs: this.fs, ground: GROUND,
      hit: (i, dmg, x, launch, kb) => this.envHit(this.fs[i], dmg, x, launch, kb),
      popup: (x, y, t, c) => this.popup(x, y, t, c), sfx: (n) => this.sfx(n as never), shake: (n) => { this.shake = Math.max(this.shake, n); },
      flash: (rgb, a) => { this.flashA = Math.max(this.flashA, a); this.flashC = rgb; },
      breakProp: (id) => { const p = this.props.find((q) => q.d.id === id && !q.broken); if (p) { p.broken = true; p.hp = 0; this.burst(p.d.x + p.d.width / 2, p.d.y + p.d.height / 2, 16, p.d.debrisColors?.[0] ?? "#ccc", 160); } },
      hop: (i, vy) => { const f = this.fs[i]; if (f.grounded && f.free) { f.vy = -vy; f.y = Math.min(f.y, GROUND - 1); f.state = "air"; } },
    };
    d.update(dt, ctx);
    const v = d.conveyor();
    if (v) for (const f of this.fs) if (f.grounded && f.state !== "ko") f.x = clamp(f.x + v * dt, this.minX(), this.maxX());
  }
  private spawnEnv(dt: number) {
    const k = this.fx.haz; if (!k || this.phase !== "fight") return;
    this.envT -= dt; if (this.envT > 0) return;
    const lo = this.edgeL + 16, hi = this.edgeR - 16, rx = () => lo + rnd(hi - lo);
    const mk = (kind: Haz["kind"], x: number, delay: number, dmg: number, w: number) => this.haz.push({ kind, owner: null, x, t: 0, delay, dmg, w, done: false, sx: rand() < .5 ? -1 : 1 });
    if (k === "bolt") { mk("bolt", rx(), 1.0, 9, 22); this.envT = 5 + rnd(4); }
    else if (k === "geyser") { const t = this.fs[Math.floor(rand() * this.fs.length)]; mk("geyser", clamp(t.x + (rnd() - .5) * 40, lo, hi), 1.1, 6, 26); this.envT = 5 + rnd(3); }
    else if (k === "rock") { const t = this.fs[Math.floor(rand() * this.fs.length)]; mk("rock", clamp(t.x + (rnd() - .5) * 50, lo, hi), .9, 8, 20); this.envT = 6 + rnd(4); }
    else { for (let i = 0; i < 3; i++) mk("meteor", rx(), .9 + i * .35, 7, 24); this.envT = 9 + rnd(4); }
    this.sfx("charge");
  }
  /** Damage from the arena itself (no attacker): launches whoever stands there. */
  private envHit(v: Fighter, dmg: number, x: number, launch: number, kb = 90) {
    if (this.phase !== "fight" || v.inv > 0 || v.state === "ko" || v.state === "down" || v.falling) return;
    const dir: 1 | -1 = v.x >= x ? 1 : -1;
    if (v.move || v.state === "ult") { this.beams = this.beams.filter((b) => b.owner !== v); if (this.domain?.owner === v) this.domain = null; }
    v.move = null; v.active = []; v.dashT = 0; v.parryT = 0; v.aura = 0; v.flash = .1; v.flashCol = "#fff"; v.t = 0; v.slam = false; v.juggle = 0; v.gotHit = 0;
    v.state = "air"; v.vy = -launch; v.vx = dir * kb; v.y = Math.min(v.y, GROUND - 1); v.hp = Math.max(0, v.hp - dmg);
    this.sfx("heavy"); this.shake = Math.max(this.shake, 3); this.hitstop = Math.max(this.hitstop, 5 / 60);
    if (v.hp <= 0) this.knockout(v, this.other(v), dir);
  }

  // ---------------------------------------------------------------- projectiles, beams, hazards ---------------------------
  private updateProjs(dt: number) {
    for (const p of this.projs) {
      if (p.hold) { if (p.owner.holdT > 0) continue; p.hold = false; } // a stopped-time shot waits in the air until time restarts
      p.t += dt; p.life -= dt;
      const t = this.other(p.owner);
      if (p.homing) { const dy = t.y - 26 - p.y; p.vy += clamp(dy * 3.5, -300, 300) * dt; p.vy *= .98; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.shape === "orb" || p.shape === "curse" || p.shape === "bigwave") { if (rand() < .6) this.parts.push({ x: p.x - Math.sign(p.vx) * p.r, y: p.y + (rnd() - .5) * p.r, vx: 0, vy: (rnd() - .5) * 10, life: .25, max: .25, c: p.owner.col.l, s: 1, g: 0 }); }
      if (p.x < -24 || p.x > SW + 24 || p.life <= 0) { p.life = -1; continue; }
      if (p.hit) continue;
      for (const t of this.foes(p.owner)) {
      if (p.hit || p.life < 0) break;
      if (t.state === "ko" || t.state === "down" || t.inv > 0) continue;
      if (p.shape === "ground" && t.y < GROUND - 14) continue;
      if (Math.abs(p.x - t.x) < p.r + 8 && p.y > t.y - 56 - p.r && p.y < t.y + p.r) {
        // reflected by a parry
        if (t.parryT > 0 && t.free && t.grounded && !p.ult) {
          p.owner = t; p.vx *= -1.25; p.vy *= -1; p.dmg *= 1.2; p.life = 2; p.hit = false; t.parryT = 0; t.parryCd = .12; t.glow = .35; t.ki = Math.min(100, t.ki + 8);
          this.sfx("block"); this.sfx("select"); this.fxs.push({ kind: "ring", x: p.x, y: p.y, t: 0, max: .3, a: 0, c: "#aef4ff", r: 24 }, { kind: "text", x: t.x, y: t.y - 62, t: 0, max: .8, a: 0, c: "#aef4ff", s: "REFLECT!" });
          this.hitstop = Math.max(this.hitstop, 5 / 60);
          continue;
        }
        const r = this.strike(p.owner, t, { dmg: p.dmg, kb: p.heavy ? 170 : 60, stun: .3, hs: p.heavy ? 5 : 2, heavy: p.heavy, launch: p.heavy && p.dmg > 12 ? 100 : 0, chip: .25 });
        if (r !== false) { p.hit = true; if (!p.pierce) p.life = -1; else p.hit = true; }
      }
      }
    }
    // opposing shots cancel out
    for (const p of this.projs) for (const q of this.projs) {
      if (p === q || p.owner === q.owner || p.life < 0 || q.life < 0 || p.pierce || q.pierce || p.shape === "ground" || q.shape === "ground") continue;
      if (Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r + 3) { p.life = q.life = -1; this.fxs.push({ kind: "star", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, t: 0, max: .2, a: 0, c: "#fff" }); this.burst((p.x + q.x) / 2, (p.y + q.y) / 2, 8, p.owner.col.l, 90); this.sfx("block"); }
    }
    this.projs = this.projs.filter((p) => p.life > 0);
  }

  private updateBeams(dt: number) {
    for (const b of this.beams) {
      const f = b.owner;
      b.t += dt;
      if (b.t > b.d || !(f.state === "special" || f.state === "ult")) { b.t = 99; continue; }
      b.acc += dt;
      while (b.acc >= b.tick) {
        b.acc -= b.tick;
        const eff = Math.min(b.len, (b.t / .12) * b.len);
        for (const o of this.foes(f)) {
          const dx = (o.x - f.x) * f.face;
          if (dx > 0 && dx < eff + 8 && Math.abs(o.y - 26 - (f.y + b.oy)) < b.h / 2 + 28) this.strike(f, o, { dmg: b.dmg, kb: 40, stun: .22, hs: 1, chip: .35 });
        }
        if (rand() < .5) this.parts.push({ x: f.x + f.face * (14 + rnd(eff)), y: f.y + b.oy + (rnd() - .5) * b.h, vx: (rnd() - .5) * 60, vy: (rnd() - .5) * 60, life: .3, max: .3, c: f.col.l, s: 1, g: 0 });
        const by = f.y + b.oy, bx0 = f.face > 0 ? f.x : f.x - eff, bx1 = f.face > 0 ? f.x + eff : f.x;
        for (const p of this.props) if (!p.broken && !p.d.collapse && by + b.h / 2 > p.d.y && by - b.h / 2 < p.d.y + p.d.height && bx1 > p.d.x && bx0 < p.d.x + p.d.width) this.damageProp(p, b.dmg, f, false);
      }
    }
    this.beams = this.beams.filter((b) => b.t < 90);
  }

  private updateHaz(dt: number) {
    for (const h of this.haz) {
      h.t += dt;
      if (h.kind === "trap" || h.kind === "summon") { this.updateSetup(h, dt); continue; }
      if (h.done || h.t < h.delay) continue;
      h.done = true;
      const own = h.owner, tint = this.fx.tint, c = own ? own.col.l : tint;
      if (h.kind === "meteor") { this.fxs.push({ kind: "ring", x: h.x, y: GROUND - 6, t: 0, max: .45, a: 0, c, r: 30 }); this.burst(h.x, GROUND - 6, 16, c, 160); this.sfx("boom"); this.shake = Math.max(this.shake, 3); }
      else if (h.kind === "bolt") { this.sfx("boom"); this.shake = Math.max(this.shake, 3); this.flashA = Math.max(this.flashA, .35); this.flashC = "200,235,255"; this.burst(h.x, GROUND - 6, 26, "#e8f6ff", 220); }
      else if (h.kind === "geyser") { this.sfx("boom"); this.burst(h.x, GROUND - 4, 30, tint, 200); this.shake = Math.max(this.shake, 2.5); }
      else if (h.kind === "rock") { this.sfx("boom"); this.burst(h.x, GROUND - 4, 22, "#cfe9f5", 170); this.shake = Math.max(this.shake, 3.5); this.dust(h.x, GROUND, 10); }
      else { this.sfx("heavy"); this.burst(h.x, GROUND - 20, 20, c, 140); this.shake = Math.max(this.shake, 2); }
      if (own) {
        const o = this.other(own);
        if (Math.abs(o.x - h.x) < h.w / 2 + 8 && (h.kind === "pillar" || o.y > GROUND - 34))
          this.strike(own, o, { dmg: h.dmg, kb: 130, stun: .4, hs: 4, heavy: true, launch: h.kind === "meteor" ? 80 : 110, chip: .3 });
      } else {
        for (const v of this.fs) {
          const dx = Math.abs(v.x - h.x);
          if (h.kind === "bolt" && dx < h.w / 2 + 8) this.envHit(v, h.dmg, h.x, 190, 60);
          else if (h.kind === "geyser" && dx < h.w / 2 + 8 && v.grounded) this.envHit(v, h.dmg, h.x, 285, 40);
          else if (h.kind === "rock" && dx < h.w / 2 + 6 && v.y > GROUND - 40) this.envHit(v, h.dmg, h.x, 120, 110);
          else if (h.kind === "meteor" && dx < h.w / 2 + 8 && v.y > GROUND - 34) this.envHit(v, h.dmg, h.x, 150, 100);
        }
      }
    }
    this.haz = this.haz.filter((h) => (h.life !== undefined ? h.t < h.life : h.t < h.delay + .5));
  }
  /** Traps wait on the floor for them to step in; summoned spirits drift after them and strike a few times. */
  private updateSetup(h: Haz, dt: number) {
    const own = h.owner!, o = this.other(own);
    if (h.t < h.delay || this.phase !== "fight") return;
    if (h.kind === "trap") {
      if (h.done || Math.abs(o.x - h.x) > h.w / 2 + 6 || o.y < GROUND - 20 || o.inv > 0 || o.falling) return;
      h.done = true; h.life = Math.min(h.life ?? 0, h.t + .35);
      if (this.strike(own, o, { dmg: h.dmg, kb: 60, stun: .6, hs: 8, heavy: true, launch: 190, unb: true })) { this.ring(h.x, GROUND - 6, own.col.l, 34); this.burst(h.x, GROUND - 8, 20, own.col.l, 180); this.popup(h.x, GROUND - 60, "TRAPPED!", own.col.l); }
      return;
    }
    h.acc = (h.acc ?? 0) + dt; h.x += clamp(o.x - h.x, -90 * dt, 90 * dt);
    if (h.acc >= (h.every ?? .3) && (h.hits ?? 0) > 0) {
      h.acc = 0; h.hits = (h.hits ?? 1) - 1; const fin = h.hits === 0;
      if (Math.abs(o.x - h.x) < 30 && o.y > GROUND - 70) this.strike(own, o, { dmg: h.dmg, kb: fin ? 180 : 30, stun: .35, hs: 3, heavy: fin, launch: fin ? 120 : undefined, unb: true });
      this.burst(h.x, GROUND - 30, 8, own.col.l, 100); this.sfx("slash");
    }
  }

  // ---------------------------------------------------------------- effects ----------------------------------------------
  private burst(x: number, y: number, n: number, c: string, sp: number) {
    for (let i = 0; i < n && this.parts.length < 500; i++) { const a = rnd(Math.PI * 2), s = rnd(sp); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: .25 + rnd(.35), max: .6, c, s: rand() < .3 ? 2 : 1, g: 260 }); }
  }
  private dust(x: number, y: number, n: number) { for (let i = 0; i < n; i++) this.parts.push({ x: x + (rnd() - .5) * 10, y: y - 1, vx: (rnd() - .5) * 60, vy: -rnd(30), life: .3, max: .3, c: "rgba(255,255,255,.7)", s: 1, g: 40 }); }
  /** The frame to draw for a fighter right now: from their pixel-art sheet if they have one, otherwise the drawn one. */
  private frameOf(f: Fighter, win = false): HTMLCanvasElement {
    const st = win ? "win" : this.poseState(f), p = this.poseP(f), t = f.state === "run" ? f.t * 1.7 : f.t;
    if (f.ch.slug) {
      // aiming the rifle: the baked frame of her holding it if the sheet has one, else the arms-forward pose
      if (f.aimT > 0) return sheetFrame(f.ch.slug, hasCell(f.ch.slug, CELL.aim) ? CELL.aim : CELL.kiFire) ?? empty();
      // normals play their eight-frame strip when the fighter has one
      const row = f.move && (f.state === "punch" || f.state === "kick") ? ATK_ROW.get(f.move) : undefined;
      if (row !== undefined) { const a = atkFrame(f.ch.slug, row, Math.min(7, Math.floor(f.t / f.move!.dur * 8))); if (a) return a; }
      // sheet-only fighters (no attack strips) vary their normals: every swing picks its own wind-up and strike pose
      if ((f.ch.pack?.v || usingDraft(f.ch.slug)) && f.move && (f.state === "punch" || f.state === "kick")) { const c = this.m1Cell(f); if (c >= 0) return sheetFrame(f.ch.slug, c) ?? empty(); }
      let s = st; const n = f.move?.name;
      if (f.state === "dodge" && f.dashV * f.face > 0) s = "roll";
      else if ((f.state === "punch" || f.state === "kick") && !f.grounded && n !== "dive kick" && n !== "spike") s = f.state === "punch" ? "airpunch" : "airkick";
      else if (f.state === "block" && f.counterT > 0) s = "parry";
      return sheetFrame(f.ch.slug, cellFor(s, t, p, f.vy, f.grounded)) ?? empty();
    }
    return fighterFrame(f.ch, poseFor(st, t, p, f.vy));
  }
  /** Which of the sheet's attack poses a normal shows. Every swing rolls its own pick (serial), so a string of jabs never repeats. */
  private m1Cell(f: Fighter): number {
    const m = f.move!, n = m.name, k = Math.min(.999, f.t / m.dur), r = (f.serial * 2654435761 >>> 0) / 4294967296, pick = <T,>(a: T[]) => a[Math.floor(r * a.length) % a.length];
    const air = !f.grounded;
    if (n === "dive kick" || n === "spike") return CELL.dive;
    if (air) return k < .25 ? (f.state === "punch" ? CELL.punch : CELL.kick) : f.state === "punch" ? CELL.airPunch : CELL.airKick;
    if (n === "sweep") return k < .3 ? CELL.crouch : CELL.sweep;
    if (n === "uppercut" || n === "rising") return k < .25 ? CELL.punch : CELL.uppercut;
    const hit = f.state === "punch" ? [CELL.punch + 1, CELL.punch + 2, CELL.uppercut] : [CELL.kick + 1, CELL.kick + 2, CELL.sweep];
    const wind = f.state === "punch" ? CELL.punch : CELL.kick;
    // a jab is quick (wind-up, strike), a heavy normal holds its strike on a different pose
    const strike = n.includes("smash") || n.includes("lunge") ? CELL.kick + 2 : pick(hit.slice(0, 2));
    return k < .28 ? wind : k < .85 ? strike : wind;
  }
  private ghost(f: Fighter) {
    const img = this.frameOf(f);
    this.ghosts.push({ img, x: f.x, y: f.y, face: f.face, t: 0, max: .28 }); if (this.ghosts.length > 30) this.ghosts.shift();
  }
  private updateParts(dt: number) {
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const x of this.fxs) x.t += dt; this.fxs = this.fxs.filter((x) => x.t < x.max);
    for (const x of this.ghosts) x.t += dt; this.ghosts = this.ghosts.filter((x) => x.t < x.max);
    if (this.crack) { this.crack.t += dt; if (this.crack.t > 1.4) this.crack = null; }
    if (this.domain) this.domain.t += dt;
  }
  /** Training: when nothing has happened for a moment everything refills, and the last combo and the move on screen are remembered. */
  private trainTick(dt: number) {
    const [a, b] = this.fs;
    if (a.combo >= 2 || b.gotHit > 0) { this.trLast = { hits: Math.max(a.combo, b.gotHit), dmg: Math.round(Math.max(a.comboDmg, 0)) }; }
    if (a.move) this.trMove = a.move.name;
    this.trBest = Math.max(this.trBest, this.trLast.dmg);
    if (this.recOn) {
      const h = a.inp.held, fw = a.face === 1 ? h.right : h.left, bk = a.face === 1 ? h.left : h.right;
      this.rec.push({ fw, bk, up: h.up, down: h.down, punch: h.punch, kick: h.kick, blast: h.blast, special: h.special, ult: h.ult, form: h.form, dodge: h.dodge, tag: h.tag });
      if (this.rec.length >= 600) { this.recOn = false; this.dummy = "replay"; this.recI = 0; }
    }
    const busy = this.fs.some((f) => f.state === "hit" || f.state === "air" || f.state === "down" || f.move || f.comboT > 0);
    this.trainIdle = busy ? 0 : this.trainIdle + dt;
    if (this.trainIdle > 1.2) for (const f of this.fs) { f.hp = f.ghost = f.maxHp; f.ki = 100; f.guardM = 0; if (f.meter < 75) f.meter = 75; f.armor = 0; f.dot = null; }
    for (const f of this.fs) if (f.hp < f.maxHp * .1) { f.hp = f.ghost = f.maxHp; } // a long combo never ends the session
  }
  /** How much of every point of super meter a fighter actually keeps. */
  private ultBuild(f: Fighter) { return (f.ch.slug?.startsWith("saitama") ? ULT_BUILD / 4 : ULT_BUILD) * (f.tr.pas === "charge" ? 1.4 : 1); }
  private ambient(dt: number) {
    for (const e of this.embers) { e.x += (e.vx + Math.sin(this.clock + e.y) * 4) * dt; e.y += e.vy * dt; e.life -= dt; if (e.life <= 0 || e.y < -4) { e.x = rnd(SW); e.y = SH + rnd(10); e.life = 3 + rnd(4); } }
    // aura sparks while charging
    for (const f of this.fs) if (f.aura > 0 && rand() < .7) this.parts.push({ x: f.x + (rnd() - .5) * 22, y: f.y - rnd(50), vx: 0, vy: -50 - rnd(60), life: .4, max: .4, c: f.col.l, s: 1, g: 0 });
  }

  // ---------------------------------------------------------------- CPU ---------------------------------------------------
  /** Training keys: V cycles what the dummy does, N shows or hides the hit and hurt boxes. */
  trainKey(k: "v" | "n" | "c" | "x") {
    if (!this.o.training) return;
    if (k === "n") { this.boxes = !this.boxes; return; }
    if (k === "x") { const [a, b] = this.fs; a.x = 100; b.x = 220; a.vx = b.vx = 0; a.face = 1; b.face = -1; for (const f of this.fs) { f.hp = f.ghost = f.maxHp; f.ki = 100; f.state = "idle"; f.t = 0; f.move = null; f.active = []; f.stun = 0; f.y = GROUND; } this.sfx("select"); this.popup(160, 60, "RESET", "#9fe8ff"); return; }
    if (k === "c") {
      // first press records, second stops and sets the dummy to play it back, third turns the dummy off
      if (this.recOn) { this.recOn = false; this.dummy = this.rec.length ? "replay" : "stand"; this.recI = 0; this.sfx("charge"); }
      else if (this.dummy === "replay") { this.dummy = "stand"; this.sfx("select"); }
      else { this.rec = []; this.recOn = true; this.sfx("charge"); }
      return;
    }
    const order = ["stand", "block", "crouch", "jump", "replay", "cpu"] as const; this.dummy = order[(order.indexOf(this.dummy) + 1) % order.length];
    this.sfx("select");
  }
  private think(f: Fighter, o: Fighter, dt: number) {
    const ai = f.ai!, I = f.inp, lv = clamp(this.st.difficulty, 0, 5);
    if (this.o.training && this.dummy !== "cpu") {
      // the practice dummy: stands, blocks, crouch-blocks or hops, and never attacks
      for (const a of Object.keys(I.held) as (keyof Inp["held"])[]) { I.held[a] = false; I.edge[a] = false; I.buf[a] = Math.max(0, I.buf[a] - dt); }
      const away = f.face === 1 ? "left" : "right";
      if (this.dummy === "block" && o.state !== "ko") I.held[away] = true;
      else if (this.dummy === "crouch") I.held.down = true;
      else if (this.dummy === "jump" && f.free && f.grounded && rand() < .03) I.buf.up = BUFFER;
      else if (this.dummy === "replay" && this.rec.length) {
        // the recorded frame, turned to face this fighter's own way
        const fr = this.rec[this.recI++ % this.rec.length], fwd = f.face === 1 ? "right" : "left", back = f.face === 1 ? "left" : "right";
        const now: Record<string, boolean> = { [fwd]: fr.fw, [back]: fr.bk, up: fr.up, down: fr.down, punch: fr.punch, kick: fr.kick, blast: fr.blast, special: fr.special, ult: fr.ult, form: fr.form, dodge: fr.dodge, tag: fr.tag };
        for (const a of Object.keys(now) as (keyof Inp["held"])[]) { const was = I.held[a]; I.held[a] = now[a]; I.edge[a] = now[a] && !was; if (I.edge[a]) I.buf[a] = BUFFER; }
      }
      return;
    }
    const D = [
      { rt: .36, blk: .1, par: .02, agg: .45, sp: .1, chain: .2, dg: 0 }, { rt: .22, blk: .3, par: .08, agg: .7, sp: .2, chain: .45, dg: .05 },
      { rt: .14, blk: .5, par: .22, agg: .95, sp: .3, chain: .75, dg: .15 }, { rt: .07, blk: .7, par: .42, agg: 1.2, sp: .4, chain: .95, dg: .3 },
      // NIGHTMARE and PERFECT: near frame-perfect reactions, parries most of what it sees, never drops a combo
      { rt: .035, blk: .55, par: .7, agg: 1.45, sp: .55, chain: 1, dg: .2 }, { rt: .016, blk: .45, par: .88, agg: 1.7, sp: .7, chain: 1, dg: .12 },
    ][lv];
    for (const a of Object.keys(I.held) as (keyof Inp["held"])[]) { I.held[a] = false; I.edge[a] = false; I.buf[a] = Math.max(0, I.buf[a] - dt); }
    const toward = f.face === 1 ? "right" : "left", away = f.face === 1 ? "left" : "right", dist = Math.abs(o.x - f.x);
    // being comboed: now and then the CPU tries to burst out (it is a guess, so it often whiffs and gets locked out)
    if ((f.state === "hit" || f.state === "air") && f.gotHit >= 3 && lv >= 1 && rand() < (lv >= 4 ? .05 : .006 * lv)) I.edge.down = true;
    // a special press is the second special (DOWN + SPECIAL) four times in ten, when there is ki for it
    const press = (a: keyof Inp["held"]) => { I.buf[a] = BUFFER; if (a === "special" && rand() < .4 && f.ki >= f.mv.special2.cost) I.held.down = true; };
    if (ai.block > 0) { ai.block -= dt; I.held.down = true; }
    // a move just connected: keep the combo going (mix of strings, launchers, jump cancels and specials)
    if (f.move && f.connected && f.state !== "ult" && this.phase === "fight") {
      ai.chain -= dt;
      if (ai.chain <= 0) {
        ai.chain = D.rt * .6;
        if (rand() < D.chain) {
          const r = rand();
          if (o.state === "air" && f.grounded && lv >= 2 && r < .45) I.buf.up = BUFFER;
          else if (!f.grounded && lv >= 2 && r < .3) { I.edge.dodge = true; I.held[toward] = true; }
          else if (r < .4) press("punch"); else if (r < .7) press("kick");
          else if (lv >= 1 && f.grounded && f.ki >= f.mv.special.cost && r < .8) press("special");
          else if (lv >= 2 && f.grounded && r < .9) { ai.block = .2; press("punch"); }
          else if (lv >= 2 && f.ki >= 25 && f.grounded) { I.held.down = true; I.edge.dodge = true; }
          else press("blast");
        }
      }
      return;
    }
    // gimmick fighters use their E when it is ready, now and then
    if (f.tr.gim && f.free && f.eCd <= 0 && f.noE <= 0 && rand() < .012 * (lv + 1)) { press("form"); return; }
    const bn = this.bench[f.pl];
    if (bn && bn.hp > 0 && f.tagCd <= 0 && f.free && f.hp / f.maxHp < .35 && rand() < .02 * (lv + 1)) { press("tag"); return; }
    // a full form gauge: the CPU powers up within a second or two, preferably from a distance
    if (f.free && f.formG >= 100 && f.nx && (dist > 55 || lv >= 1) && rand() < .02 * (lv + 1)) { press("form"); return; }
    const attacking = ["punch", "kick", "blast", "special", "throw"].includes(o.state);
    // react to the start of an attack: parry, block or sidestep
    if (attacking && o.serial !== ai.seen && f.free && f.grounded && dist < 70) {
      ai.seen = o.serial;
      const r = rand();
      if (r < D.par) I.edge.down = true;
      else if (r < D.par + D.dg) I.edge.dodge = true;
      else if (r < D.par + D.dg + D.blk) ai.block = .3 + rnd(.3);
    }
    if (ai.block <= 0) { if (ai.dir === 1) I.held[toward] = true; else if (ai.dir === -1) I.held[away] = true; }
    ai.think -= dt;
    if (ai.think > 0 || !f.free) return;
    ai.think = D.rt * (.6 + rnd(.8));
    const r = rand();
    const projNear = this.projs.some((p) => p.owner !== f && Math.abs(p.x - f.x) < 120 && Math.sign(p.vx) === Math.sign(f.x - p.x) && p.shape !== "ground");
    const k = f.ch.ultKind, ultFar = k === "beam" || k === "wave" || k === "barrage";
    ai.dir = 0;
    if (!f.grounded) {
      if (dist < 46 && Math.abs(o.y - f.y) < 44) { if (r < .5) press("punch"); else press("kick"); if (lv >= 1 && rand() < .3) I.held.down = true; }
      else if (lv >= 2 && dist > 70 && r < .2 && f.airDash) { I.edge.dodge = true; I.held[toward] = true; }
      else ai.dir = 1;
      return;
    }
    if (lv >= 4 && f.grounded) {
      // whiff punish: they swung and missed, and are now stuck in the recovery of it. Hit them for it before they can act.
      const rec = o.move && !o.connected && o.t > o.move.dur * .55 && o.state !== "ult" && o.state !== "throw";
      if (rec && dist < 48) { I.held[toward] = true; if (lv >= 5 && f.ki >= f.mv.special.cost && r < .5) press("special"); else if (r < .5) press("kick"); else press("punch"); return; }
      if (rec && dist < 110) { ai.dir = 1; this.startDash(f, 1); return; }
      // anti-air: they are coming down on top of us, so the uppercut
      if (o.state === "air" && !o.grounded && dist < 54 && Math.abs(o.x - f.x) < 40) { ai.block = 0; I.held.down = true; press("punch"); return; }
      // a knocked-down opponent is a setup, not a rest: stand over them and hit as they wake
      if (o.state === "down" && dist < 34) { press("kick"); return; }
    }
    if (f.meter >= 100 && o.state !== "ko" && (ultFar || dist < 120) && r < D.sp * 2) { press("ult"); return; }
    if (projNear && r < .55) { if (r < .2 * (lv + 1) / 2) { I.edge.down = true; } else if (lv > 0) { I.buf.up = BUFFER; I.held[toward] = true; } else ai.block = .3; return; }
    if (o.state === "down" || o.state === "ko") { ai.dir = dist > 36 ? 1 : 0; return; }
    if (o.state === "air" && lv >= 1 && dist < 70 && r < .4) { I.buf.up = BUFFER; I.held[toward] = true; return; }
    if (dist > 140) {
      if (f.ki >= f.mv.blast.cost && r < .3 * D.agg) press("blast");
      else if ((f.ch.arch === "ki" || f.ch.arch === "gun" || f.ch.arch === "mage") && f.ki >= f.mv.special.cost && r < .22) press("special");
      else if (lv >= 2 && r < .3) { this.startDash(f, 1); }
      else { ai.dir = 1; if (r > .92 && lv > 0) I.buf.up = BUFFER; }
    } else if (dist > 52) {
      if (r < .14 * D.agg && f.ki >= f.mv.special.cost && ["sword", "brawler", "speed", "ninja"].includes(f.ch.arch) && dist < 100) press("special");
      else if (r < .2 * D.agg && f.ki >= f.mv.blast.cost) press("blast");
      else if (r < .3 && lv >= 2) this.startDash(f, 1);
      else if (r < .38 && lv >= 1) { I.edge.dodge = true; I.held[toward] = true; } // roll through them
      else ai.dir = r < .9 ? 1 : 0;
    } else {
      const blocking = o.state === "block" || o.state === "back";
      if (blocking && lv >= 2 && f.ki >= 25 && r < .18) { I.held.down = true; I.edge.dodge = true; }  // blink behind a guard
      else if (blocking && r < .3) { press("punch"); press("kick"); }
      else if (r < .5 * D.agg) {
        const q = rand();
        if (lv >= 1 && q < .16) { ai.block = .2; press("punch"); }         // uppercut
        else if (lv >= 1 && q < .28) { ai.block = .2; press("kick"); }     // sweep
        else if (lv >= 1 && q < .4) { I.held[toward] = true; press("punch"); } // overhead
        else if (q < .7) press("punch"); else press("kick");
      }
      else if (r < .6 && f.ki >= f.mv.special.cost) press("special");
      else if (r < .68 && lv >= 1 && dist < 30) { press("punch"); press("kick"); }
      else if (r < .78) ai.block = .3 + rnd(.3);
      else if (r < .88) { ai.dir = -1; if (lv >= 2 && rand() < .3) this.startDash(f, -1); }
      else if (lv > 0) I.buf.up = BUFFER;
    }
  }

  // ---------------------------------------------------------------- drawing ----------------------------------------------
  private poseState(f: Fighter): string {
    const n = f.move?.name;
    switch (f.state) {
      case "blast": return "ki"; case "down": return "ko";
      case "run": return "walk";
      case "dodge": return f.dashV * f.face > 0 ? "block" : "dash";
      case "punch": return n === "uppercut" || n === "rising" ? "uppercut" : n === "spike" ? "dive" : "punch";
      case "kick": return n === "sweep" ? "sweep" : n === "dive kick" ? "dive" : n === "lunge" || n === "tag assault" ? "rush" : "kick";
      case "dash": return f.dashV * f.face > 0 ? "dash" : "back";
      default: return f.parryT > 0 && f.free ? "parry" : f.state;
    }
  }
  private poseP(f: Fighter): number {
    if (f.parryT > 0 && f.free) return 1 - f.parryT / .13;
    if (f.state === "dash") return Math.min(1, f.t / .3);
    const m = f.move;
    if (!m) return Math.min(1, f.t / .3);
    if (m.state === "ult" || m.state === "special") {
      const act = m.ev.find((e) => e.k !== "fx")?.t ?? m.dur * .5;
      if (f.t < act) return .3 * (f.t / act);
      return f.t < act + .35 ? .66 : .92;
    }
    // line the poses up with the hit so the extended frame is on screen when it connects
    const hit = m.ev.find((e) => e.k === "hit")?.t;
    if (hit !== undefined && m.state !== "throw") { if (f.t < hit) return .32 * (f.t / hit); return f.t < hit + .15 ? .5 : .82; }
    return Math.min(.99, f.t / m.dur);
  }

  draw(g: CanvasRenderingContext2D) {
    g.imageSmoothingEnabled = false;
    const sh = this.st.shake && this.shake > 0 ? this.shake : 0, ox = Math.round((rnd(2) - 1) * sh), oy = Math.round((rnd(2) - 1) * sh);
    // the film itself is a video element the page lays over the canvas; under it the canvas just holds black
    if (this.cine?.film) { g.fillStyle = "#000"; g.fillRect(0, 0, SW, SH); return; }
    if (this.cine?.flurry) { this.drawFlurry(g, this.cine); return; }
    if (this.cine?.kind === "anim") { if (!this.cine.draft && hasCell(this.cine.f.ch.slug!, CELL.ultGo)) this.drawUltLive(g, ox, oy); else this.drawUltAnim(g, ox, oy); return; }
    g.save(); g.translate(ox, oy);
    if (this.rule === "mirror") { g.translate(SW, 0); g.scale(-1, 1); }
    // an up or down shift heaves the whole scene; a sideways one scrolls the backdrop under the fighters
    if (this.dir) g.translate(0, Math.round(this.dir.heave()));
    const bg = stageArt(this.o.stage) ?? this.stage.img, sc = this.dir ? Math.round(this.dir.scroll) : 0;
    if (sc) { g.drawImage(bg, -sc, 0); g.drawImage(bg, 320 - sc, 0); } else g.drawImage(bg, 0, 0);
    this.drawProps(g);
    this.dir?.drawBack(g, GROUND);
    for (const e of this.embers) { g.fillStyle = `rgb(${this.stage.ember.join(",")})`; g.globalAlpha = clamp(e.life / 2, 0, .8); g.fillRect(Math.round(e.x), Math.round(e.y), 1, 1); }
    g.globalAlpha = 1;
    this.drawArena(g);
    if (this.clash) { g.fillStyle = "rgba(8,4,20,.45)"; g.fillRect(0, 0, SW, SH); }
    if (this.domain) this.drawDomain(g);
    for (const f of this.fs) this.drawShadow(g, f);
    for (const gh of this.ghosts) this.drawGhost(g, gh);
    this.drawHaz(g);
    // the one who is behind in depth draws first so the ult caster is on top
    const order = this.fs.slice().sort((a, b) => (a.state === "ult" ? 1 : 0) - (b.state === "ult" ? 1 : 0));
    for (const f of order) this.drawFighter(g, f);
    this.dir?.drawFront(g, GROUND, this.fs);
    for (const f of this.fs) if (f.aimT > 0 && f.aimAt) this.drawLaser(g, f, f.aimAt);
    for (const b of this.beams) this.drawBeam(g, b);
    for (const p of this.projs) this.drawProj(g, p);
    this.drawFx(g);
    if (this.o.training && this.boxes) this.drawBoxes(g);
    for (const p of this.parts) { g.globalAlpha = clamp(p.life / (p.max * .6), 0, 1); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
    g.globalAlpha = 1;
    if (this.crack) this.drawCrack(g);
    g.restore();
    if (this.flashA > 0) { g.fillStyle = `rgba(${this.flashC},${Math.min(1, this.flashA)})`; g.fillRect(0, 0, SW, SH); }
    // Mai's ultimate: the arena goes dark with a small light around each fighter
    if (this.dark > 0) { g.save(); g.fillStyle = `rgba(4,2,12,${Math.min(.88, this.dark)})`; g.beginPath(); g.rect(0, 0, SW, SH); for (const f of this.fs) { g.moveTo(f.x + 22, f.y - 26); g.arc(f.x, f.y - 26, 22, 0, Math.PI * 2, true); } g.fill("evenodd"); g.restore(); }
    if (this.rule) { const nm = { float: "GRAVITY OFF", heavy: "GRAVITY x2", mirror: "SCREEN FLIPPED", timer: "TIME RUNS BACK" }[this.rule]; textC(g, `${nm} ${Math.ceil(this.ruleT)}`, 160, 30, "#6fe08a", 1, "#120a22"); }
    for (const f of this.fs) if (f.tr.gim === "bocchi" && f.anx > 5) { const x = f.pl === 1 ? 182 : 34; g.fillStyle = "#120a22"; g.fillRect(x, 33, 104, 3); g.fillStyle = f.anx > 70 ? "#ff6f8a" : "#ffc2e8"; g.fillRect(x, 34, Math.round(104 * f.anx / 100), 1); }
    if (this.fs.some((f) => f.tr.gim === "miku")) { const P = 60 / 128, k = (this.clock % P) / P, on = Math.min(k, 1 - k) * P < .07; g.fillStyle = on ? "#7fe8ff" : "#2b4a5a"; g.fillRect(158, 27, 4, 2); }
    this.drawHud(g);
    if (this.o.training) this.drawTraining(g);
    if (this.clash) this.drawClash(g);
    if (this.cine) this.drawCine(g);
  }

  private drawProps(g: CanvasRenderingContext2D) {
    for (const p of this.props) {
      const im = propArt(this.o.stage, p.broken ? p.d.broken : p.d.intact);
      if (im) g.drawImage(im, p.d.x + (p.shake > 0 ? Math.round(rnd(2) - 1) : 0), p.d.y);
    }
  }

  /** The ultimate, staged live at 60 fps with the two fighters actually in the match instead of the pack's fixed 30 fps scene: the camera
   *  pushes in on the caster, a cut-in slashes across, the caster dashes through afterimages, then every impact lands as its own
   *  attack frame, a freeze, a camera punch and sparks, and the last one throws the victim across the stage. */
  private drawUltLive(g: CanvasRenderingContext2D, ox: number, oy: number) {
    const c = this.cine!, f = c.f, v = c.v!, slug = f.ch.slug!, imps = c.imp!, T = c.t, D = c.dur, dir = (c.vx! >= c.fx! ? 1 : -1) as 1 | -1;
    const i0 = imps[0], lastT = imps[imps.length - 1], wind = Math.min(i0 * .55, D * .25), ease = (k: number) => k * k * (3 - 2 * k), cl = (k: number) => Math.max(0, Math.min(1, k));
    // how many blows have landed, and how long ago the latest did
    let n = 0; for (const t of imps) if (T >= t) n++;
    const since = n ? T - imps[n - 1] : 9, flung = T >= lastT;
    // the caster: winds up in place, dashes in, then stays at striking distance
    const reach = c.vx! - dir * 24, dashK = ease(cl((T - wind) / Math.max(.05, i0 - wind - .08)));
    const fx = c.fx! + (reach - c.fx!) * dashK, dashing = T > wind && dashK < 1;
    // the victim: shoved back a little with each blow, then thrown on the last
    const push = n * 3 + (since < .12 ? (1 - since / .12) * 5 : 0), fl = flung ? T - lastT : 0;
    const vx = c.vx! + dir * (push + fl * 210), vy = v.y - (flung ? Math.sin(Math.min(1, fl * 1.1) * Math.PI) * 46 : 0);
    // camera: wide on the opening, tight on the exchange, punching in on every blow
    const mid = (fx + vx) / 2, zoom = 1.15 + .45 * ease(cl(T / Math.max(.2, wind))) * (1 - ease(cl((T - lastT) / .9))) + (since < .14 ? .3 * (1 - since / .14) : 0);
    const cx = T < wind ? fx : mid, cy = GROUND - 30;
    g.save(); g.translate(ox, oy);
    g.translate(SW / 2, 112); g.scale(zoom, zoom); g.translate(-cx, -cy);
    g.drawImage(stageArt(this.o.stage) ?? this.stage.img, 0, 0); this.drawProps(g);
    g.fillStyle = "rgba(10,4,26,.4)"; g.fillRect(-200, -100, SW + 400, SH + 300);
    const put = (img: HTMLCanvasElement | null, x: number, y: number, face: number, a = 1, rot = 0, tint?: string) => {
      if (!img) return; g.save(); g.globalAlpha = a; g.translate(Math.round(x), Math.round(y - (rot ? 26 : 0))); g.scale(face, 1); if (rot) g.rotate(rot * face);
      g.drawImage(img, -OX, -OY + (rot ? 26 : 0)); if (tint) { g.globalAlpha = a * .8; g.drawImage(silhouette(img, tint), -OX, -OY + (rot ? 26 : 0)); } g.restore();
    };
    // what the caster is doing: wind-up pose, dash pose, then a strip frame for the blow that is about to land or just did
    const blow = Math.min(imps.length - 1, n), toNext = imps[blow] - T, row = blow % 5, swinging = n > 0 && since < .2 ? true : toNext < .2 && T > wind;
    const phase = swinging ? cl(since < .2 && n > 0 ? .5 + since / .4 : 1 - toNext / .2) : 0;
    const cast = T < wind ? sheetFrame(slug, ULT_POSED.has(slug) ? CELL.ultGo : CELL.ultWind) : dashing ? sheetFrame(slug, CELL.dash) ?? sheetFrame(slug, CELL.ultGo) : swinging ? (atkFrame(slug, row, Math.min(7, Math.floor(phase * 8))) ?? sheetFrame(slug, CELL.punch + (blow % 3))) : sheetFrame(slug, CELL.ultGo);
    // afterimages while dashing, and a charge aura during the wind-up
    if (dashing) for (let i = 4; i >= 1; i--) put(sheetFrame(slug, CELL.dash) ?? cast, fx - dir * i * 9, f.y, dir, .4 - i * .07, 0, f.col.l);
    if (T < wind) { g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) { g.globalAlpha = .18 + .06 * Math.sin(T * 30 + i); g.fillStyle = f.col.b; this.ell(g, fx, f.y - 26, 12 + i * 5 + (T / wind) * 8, 28 + i * 8); } g.restore(); }
    const hitImg = flung ? sheetFrame(slug === v.ch.slug ? slug : v.ch.slug, CELL.koFall) : sheetFrame(v.ch.slug, since < .1 ? CELL.airHit : CELL.hit);
    put(hitImg, vx + (since < .1 ? (rand() - .5) * 3 : 0), vy, -dir, 1, flung ? Math.min(1.4, fl * 3) * -1 : 0, since < .06 ? "#ffffff" : undefined);
    put(cast, fx, f.y, dir);
    // sparks and a burst of lines where each blow lands
    if (n > 0 && since < .35) {
      const k = since / .35, px = vx - dir * 4, py = vy - 30;
      g.save(); g.globalAlpha = 1 - k; g.strokeStyle = "#fff"; g.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + n * .7, r0 = 6 + k * 10, r1 = 16 + k * 34 + (i % 3) * 6; g.beginPath(); g.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); g.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); g.stroke(); }
      g.fillStyle = f.col.l; g.beginPath(); g.arc(px, py, 10 * (1 - k) + 2, 0, 7); g.fill(); g.restore();
    }
    // each fighter's own flavour of blow, picked from their slug so it is stable: slash, beam, nova, rain, barrage or shadow
    {
      let h = 7; for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const sty = h % 6, k = since / .5, px = vx - dir * 4, py = vy - 30;
      g.save(); g.globalCompositeOperation = "lighter";
      if (sty === 2 && T < wind) { g.globalAlpha = .5; g.strokeStyle = f.col.l; for (let r = 0; r < 3; r++) { g.beginPath(); g.arc(fx, f.y - 26, 40 - ((T * 60 + r * 13) % 40), 0, 7); g.stroke(); } }
      if (n > 0 && k < 1) {
        g.globalAlpha = 1 - k; g.strokeStyle = f.col.l; g.fillStyle = f.col.b; g.lineWidth = 2;
        if (sty === 0) { for (let i = 0; i < 3; i++) { const o = (i - 1) * 7; g.beginPath(); g.moveTo(px - dir * 26 + o, py - 26 - k * 6); g.lineTo(px + dir * 26 + o, py + 26 + k * 6); g.stroke(); } }
        else if (sty === 1) { g.fillRect(Math.min(fx, px), py - 3 + k * 2, Math.abs(px - fx), 6 * (1 - k)); g.fillStyle = "#fff"; g.fillRect(Math.min(fx, px), py - 1, Math.abs(px - fx), 2); }
        else if (sty === 2) { g.beginPath(); g.arc(px, py, 6 + k * 44, 0, 7); g.stroke(); g.beginPath(); g.arc(px, py, 3 + k * 26, 0, 7); g.stroke(); }
        else if (sty === 3) { for (let i = 0; i < 9; i++) { const x = px - 28 + i * 7, y = py - 60 + ((k * 3 + i * .37) % 1) * 70; g.fillRect(x, y, 2, 9); } }
        else if (sty === 4) { for (let i = 0; i < 7; i++) { const a = n * 2.1 + i * 2.4, r = 6 + (i % 4) * 7; g.beginPath(); g.arc(px + Math.cos(a) * r, py + Math.sin(a) * r * .8, 5 * (1 - k) + 1, 0, 7); g.fill(); } }
        else { g.globalCompositeOperation = "source-over"; g.fillStyle = "rgba(10,0,24,.5)"; g.beginPath(); g.arc(px, py, 18 + k * 30, 0, 7); g.fill(); g.strokeStyle = f.col.b; g.beginPath(); g.arc(px, py, 18 + k * 30, 0, 7); g.stroke(); }
      }
      g.restore();
    }
    g.restore();
    // speed lines on the screen itself while dashing and while blows are landing
    if (dashing || (n > 0 && since < .3)) {
      g.save(); g.strokeStyle = dashing ? "rgba(255,255,255,.55)" : `rgba(255,255,255,${.6 * (1 - since / .3)})`; g.lineWidth = 1; const seed = Math.floor(T * 30);
      for (let i = 0; i < 26; i++) { const y = ((Math.sin(seed * 7.7 + i * 12.9) * 43758) % 1 + 1) % 1 * SH, x0 = ((Math.sin(seed * 3.1 + i * 5.3) * 12345) % 1 + 1) % 1 * SW, len = 40 + (i % 5) * 26; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + dir * -len, y); g.stroke(); }
      g.restore();
    }
    // letterbox bars close in for the exchange, and the cut-in slashes across at the start
    const bar = Math.round(ease(cl(T / .25)) * 16 * (1 - ease(cl((T - (D - .3)) / .3))));
    g.fillStyle = "#06020f"; g.fillRect(0, 0, SW, bar); g.fillRect(0, SH - bar, SW, bar);
    const art = cutinArt(slug);
    if (art && T < .85) {
      const k = cl(T / .85), sl = ease(cl(T / .18)) * (1 - ease(cl((k - .75) / .25)));
      g.save(); g.beginPath(); g.moveTo(0, 52); g.lineTo(SW * sl, 40); g.lineTo(SW * sl, 128); g.lineTo(0, 140); g.closePath(); g.clip();
      g.drawImage(art, 0, 0, 160, 90, -10 - (1 - k) * 18, 28, 340, 130); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, 0, SW, SH); g.restore();
    }
    if (this.flashA > 0) { g.fillStyle = `rgba(${this.flashC},${Math.min(1, this.flashA) * .7})`; g.fillRect(0, 0, SW, SH); }
    if (T < 1.8) {
      const nm = this.ultName(f).toUpperCase().slice(0, 30), w = textW(nm), x = f.pl === 0 ? 6 : SW - 6 - w, a = Math.min(1, T / .15, (1.8 - T) / .3);
      g.globalAlpha = a; g.fillStyle = "rgba(18,10,34,.8)"; g.fillRect(x - 4, bar + 6, w + 8, 12); g.fillStyle = f.col.b; g.fillRect(x - 4, bar + 17, w + 8, 1);
      text(g, nm, x, bar + 8, "#fff3a0", 1, "#120a22"); g.globalAlpha = 1;
    }
    const dealt = Math.round(f.comboDmg);
    if (n > 0 && dealt > 0) { const s2 = `${dealt} DMG`; text(g, s2, f.pl === 0 ? SW - 8 - textW(s2) : 8, SH - bar - 14, "#fff", 1, "#120a22"); }
  }
  /** The animated ultimate, full screen at 2x over the frozen arena. The art faces right, so a fighter facing left gets it mirrored. */
  /** The fast punch flurry: the attacker throws punch cells back to back over a dark screen, the target is a dark silhouette, every impact flashes. */
  private drawFlurry(g: CanvasRenderingContext2D, c: NonNullable<Match["cine"]>) {
    const f = c.f, o = c.v!, t = c.t;
    g.fillStyle = "rgba(8,4,20,.78)"; g.fillRect(0, 0, SW, SH);
    // speed lines behind the attacker
    g.fillStyle = "rgba(255,255,255,.12)"; for (let i = 0; i < 9; i++) g.fillRect(0, 10 + i * 18, SW, 1);
    const fr = (slug: string | undefined, cell: number) => sheetFrame(slug, cell);
    // the target: its own idle frame, blacked out
    const oi = fr(o.ch.slug, CELL.idle), ox = SW * .66;
    if (oi) { g.save(); g.filter = "brightness(0)"; g.drawImage(oi, 0, 0, oi.width, oi.height, ox - oi.width * 1.1, GROUND - oi.height * 1.1 + 16, oi.width * 2.2, oi.height * 2.2); g.restore(); }
    // the attacker: punch cells 16 to 18, cycling fast
    const cell = CELL.punch + (Math.floor(t * 22) % 3), af = fr(f.ch.slug, cell), ax = SW * .3;
    if (af) { g.save(); if (f.face < 0) { g.translate(ax, 0); g.scale(-1, 1); g.drawImage(af, 0, 0, af.width, af.height, -af.width * 1.1, GROUND - af.height * 1.1 + 16, af.width * 2.2, af.height * 2.2); } else g.drawImage(af, 0, 0, af.width, af.height, ax - af.width * 1.1, GROUND - af.height * 1.1 + 16, af.width * 2.2, af.height * 2.2); g.restore(); }
    // impacts: a white flash and sparks on the target, a little push-in
    for (const it of c.imp ?? []) if (t >= it && t < it + .07) {
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, 0, SW, SH);
      g.fillStyle = "#fff3a0"; for (let k = 0; k < 4; k++) g.fillRect(ox + ((k * 37 + it * 90) % 40) - 20, 50 + ((k * 23) % 60), 3, 3);
    }
    if (c.dmg !== undefined) { const n = Math.min(c.next ?? 0, c.imp?.length ?? 0); textC(g, `${f.ch.name.toUpperCase().slice(0, 16)}`, 160, 8, "#fff", 1, "#120a22"); textC(g, `x${n}`, 160, 18, "#ffd86b", 1, "#120a22"); }
  }
  private drawUltAnim(g: CanvasRenderingContext2D, ox: number, oy: number) {
    const c = this.cine!, f = c.f, pk = f.ch.pack!;
    g.save(); g.translate(ox, oy);
    g.drawImage(stageArt(this.o.stage) ?? this.stage.img, 0, 0); this.drawProps(g);
    g.fillStyle = "rgba(8,4,20,.35)"; g.fillRect(0, 0, SW, SH);
    const keys = c.draft ? draftUlt(f.ch.slug) : null;
    if (keys) {
      // the keyframes are the draft's own pictures, so they are only held and blended into each other (no invented in-between drawings),
      // with a small push-in on every blow. The target in them is already a featureless dark silhouette.
      const u = Math.min(DRAFT_KEYS - 1e-6, c.t / DRAFT_STEP), i = Math.floor(u), k = u - i, blend = Math.max(0, (k - .7) / .3), j = Math.min(DRAFT_KEYS - 1, i + 1);
      const zoom = 1 + (c.last !== undefined && c.t - c.last < .12 ? .03 * (1 - (c.t - c.last) / .12) : 0);
      g.translate(160, 90); g.scale(zoom, zoom); g.translate(-160, -90);
      if (f.face < 0) { g.translate(320, 0); g.scale(-1, 1); } // the keyframes face right
      g.drawImage(keys, (i % 4) * 320, Math.floor(i / 4) * 180, 320, 180, 0, 0, 320, 180);
      if (blend > 0 && j !== i) { g.globalAlpha = blend; g.drawImage(keys, (j % 4) * 320, Math.floor(j / 4) * 180, 320, 180, 0, 0, 320, 180); g.globalAlpha = 1; }
    } else if (!drawAnim(g, f.ch.slug!, "ult", frameAt(pk.u.ms, c.t * 1000 * ULT_SPEED), pk.u.c, 160, 90, 0, 0, 2, f.face < 0)) {
      const art = cutinArt(f.ch.slug); if (art) g.drawImage(art, 0, 0, 160, 90, 0, 0, 320, 180);
    }
    g.restore();
    if (this.flashA > 0) { g.fillStyle = `rgba(${this.flashC},${Math.min(1, this.flashA) * .7})`; g.fillRect(0, 0, SW, SH); }
    // the move's name, briefly, in the corner of the caster's side
    if (c.t < 1.8) {
      const nm = this.ultName(f).toUpperCase().slice(0, 30), w = textW(nm), x = f.pl === 0 ? 6 : SW - 6 - w, a = Math.min(1, c.t / .15, (1.8 - c.t) / .3);
      g.globalAlpha = a; g.fillStyle = "rgba(18,10,34,.8)"; g.fillRect(x - 4, 6, w + 8, 12); g.fillStyle = f.col.b; g.fillRect(x - 4, 17, w + 8, 1);
      text(g, nm, x, 8, "#fff3a0", 1, "#120a22"); g.globalAlpha = 1;
    }
    const dealt = Math.round(f.comboDmg);
    if (c.next! > 0 && dealt > 0) { const s = `${dealt} DMG`; text(g, s, f.pl === 0 ? SW - 8 - textW(s) : 8, SH - 14, "#fff", 1, "#120a22"); }
  }
  private drawClash(g: CanvasRenderingContext2D) {
    const c = this.clash!, cx = Math.round((c.a.x + c.b.x) / 2), cy = GROUND - 26, T = c.t;
    // radial shock lines and a white-hot core where the blows meet
    g.fillStyle = "#fff";
    for (let i = 0; i < 18; i++) { const a = i * .35 + T * 4 + Math.sin(c.seed + i) * .2, r0 = 8 + ((T * 140 + i * 13) % 40), r1 = r0 + 14 + (i % 3) * 6; for (let r = r0; r < r1; r += 2) g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .7), 1, 1); }
    const pulse = 5 + Math.round(Math.abs(Math.sin(T * 30)) * 4);
    this.disc(g, cx, cy, pulse + 3, c.a.col.b); this.disc(g, cx, cy, pulse + 1, c.b.col.b); this.disc(g, cx, cy, pulse - 1, "#fff");
    // tug of war
    const bw = 150, bx = 85, by = 50;
    g.fillStyle = "#120a22"; g.fillRect(bx - 2, by - 2, bw + 4, 12); g.fillStyle = c.b.col.b; g.fillRect(bx, by, bw, 8);
    const mid = Math.round(bw * (.5 + c.bar * .5)); g.fillStyle = c.a.col.b; g.fillRect(bx, by, mid, 8); g.fillStyle = "#fff"; g.fillRect(bx + mid - 1, by - 2, 2, 12);
    g.fillStyle = c.a.col.l; g.fillRect(bx, by, mid, 2); g.fillStyle = c.b.col.l; g.fillRect(bx + mid, by, bw - mid, 2);
    text(g, c.a.ch.name.slice(0, 10), bx, by + 12, "#fff", 1, "#120a22"); const nb = c.b.ch.name.slice(0, 10); text(g, nb, bx + bw - textW(nb), by + 12, "#fff", 1, "#120a22");
    const mashing = Math.floor(T * 8) % 2 === 0;
    textC(g, c.ult ? "ULTIMATE CLASH!" : "CLASH!", 160, 34, "#fff3a0", c.ult ? 1 : 2, "#7a2230");
    textC(g, "MASH PUNCH KICK BLAST!", 160, 76, mashing ? "#fff" : "#ffd86b", 1, "#120a22");
    // the time left
    const k = 1 - T / c.dur; g.fillStyle = "#120a22"; g.fillRect(100, 88, 120, 4); g.fillStyle = "#ffd86b"; g.fillRect(101, 89, Math.round(118 * clamp(k, 0, 1)), 2);
  }

  private drawShadow(g: CanvasRenderingContext2D, f: Fighter) {
    if (f.falling || (this.fx.edge !== "wall" && (f.x < this.edgeL || f.x > this.edgeR))) return;
    const w = Math.max(6, 20 - (GROUND - f.y) * .12), x = Math.round(f.x);
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x - w / 2, GROUND, w, 2); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x - w / 2 - 2, GROUND + 1, w + 4, 1);
  }
  private drawGhost(g: CanvasRenderingContext2D, gh: Ghost) {
    g.save(); g.globalAlpha = (1 - gh.t / gh.max) * .55; g.translate(Math.round(gh.x), Math.round(gh.y)); g.scale(gh.face, 1);
    g.drawImage(silhouette(gh.img, "#9fd8ff"), -OX, -OY); g.restore(); g.globalAlpha = 1;
  }
  private drawFighter(g: CanvasRenderingContext2D, f: Fighter) {
    // round one opens with each fighter's own entrance
    const pk = f.ch.pack;
    if (pk && this.phase === "intro" && this.pt < this.entrLen) {
      const e = pk.e, ms = this.pt * 1000, flip = f.face < 0;
      if (ms < animLen(e.ms) && drawAnim(g, f.ch.slug!, "entr", frameAt(e.ms, ms), e.c, e.w, e.h, Math.round(f.x) - (flip ? e.w - e.a[0] : e.a[0]), Math.round(f.y) - e.a[1], 1, flip)) return;
    }
    const win = f.state === "win";
    const real = !!f.ch.slug, frame = this.frameOf(f, win);
    const x = Math.round(f.x), y = Math.round(f.y);
    let rot = 0, spin = 0;
    if (f.state === "dodge" && f.dashV * f.face > 0) spin = Math.min(1, f.t / f.dodgeDur) * Math.PI * 2;
    else if (f.state === "punch" || f.state === "kick") { const n = f.move?.name; if (!f.grounded && (n === "dive kick" || n === "spike")) rot = .5; }
    if (real) { rot = 0; spin = 0; } // a hand-drawn sheet has its own frames for lying down, rolling and diving
    else if (f.state === "ko") rot = f.grounded ? 1 : Math.min(1, f.t * 3.5);
    else if (f.state === "down") rot = f.t < .42 ? 1 : 1 - (f.t - .42) / .13;
    else if (f.state === "air") rot = .4 + Math.min(.3, f.t * .5);
    const strong = f.state === "ult" || f.aura > 0;
    if (strong) { // charge aura: a few translucent rings in the element colour
      const k = f.state === "ult" ? 1 : .7;
      g.save(); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) { g.globalAlpha = (.16 + .05 * Math.sin(this.clock * 20 + i)) * k; g.fillStyle = f.col.b; const rx = 11 + i * 4 + Math.round(Math.sin(this.clock * 14 + i) * 1.5), ry = 26 + i * 7; this.ell(g, x, y - 26, rx, ry); }
      g.restore(); g.globalAlpha = 1;
    }
    if (f.parryT > 0) { g.save(); g.globalAlpha = .6; g.fillStyle = "#aef4ff"; for (let i = 0; i < 9; i++) g.fillRect(x + f.face * 12 + (i < 5 ? 0 : f.face), y - 44 + i * 5, 1, 4); g.restore(); }
    g.save();
    if (f.tr.gim === "mai" && f.invisT > 0) g.globalAlpha = f.pl === 1 ? .3 : .06; // she is half there for herself and nearly gone for everyone else
    if (f.state === "dodge" || f.inv > .4 && f.state !== "ult" && f.state !== "down" && f.state !== "ko") g.globalAlpha = f.state === "dodge" ? .6 : .5 + .5 * (Math.floor(this.clock * 20) % 2);
    if (spin) { g.translate(x, y - 24); g.scale(f.face, 1); g.rotate(spin); g.translate(0, 24); }
    else if (rot) { g.translate(x, y - 4); g.scale(f.face, 1); g.rotate(-rot * Math.PI / 2); g.translate(0, 4); }
    else {
      const sc = f.mechT > 0 ? 1.35 : 1, sh = f.tr.gim === "bocchi" && f.anx > 60 ? (rand() - .5) * (f.anx - 55) / 20 : 0;
      g.translate(x + sh, y); g.scale(f.face * sc, sc);
    }
    if (f.boxT > 0) { g.globalAlpha = 1; g.fillStyle = "#b98a5a"; g.fillRect(-9, -24, 18, 24); g.fillStyle = "#8a6238"; g.fillRect(-9, -24, 18, 3); g.fillStyle = "#e0b680"; g.fillRect(-3, -17, 6, 2); g.fillStyle = "#222"; g.fillRect(-5, -14, 2, 2); g.fillRect(3, -14, 2, 2); g.restore(); g.globalAlpha = 1; return; }
    g.drawImage(frame, -OX, -OY);
    if (f.tr.gim === "twob" && f.state !== "ko") { g.fillStyle = "#cfd8e0"; g.fillRect(-16, -58, 5, 6); g.fillStyle = "#7fe8ff"; g.fillRect(-14, -57, 1, 1); }
    if (f.gunT > 0 && f.aimT <= 0 && f.tr.gun && !spin && !rot && f.state !== "ko") this.drawGun(g, f.tr.gun, f.state === "block" ? 4 : 0, Math.floor(this.clock * 30) % 2);
    if (f.flash > 0) { g.globalAlpha = .85; g.drawImage(silhouette(frame, f.flashCol), -OX, -OY); }
    else if (f.stopT > 0) { g.globalAlpha = .55; g.drawImage(silhouette(frame, "#8a8ab0"), -OX, -OY); }
    else if (f.glow > 0) { g.globalAlpha = f.glow * 1.6; g.drawImage(silhouette(frame, "#aef4ff"), -OX, -OY); }
    else if (f.armorT > 0 && f.armor > 0) { g.globalAlpha = .25 + .2 * Math.sin(this.clock * 30); g.drawImage(silhouette(frame, "#ffd86b"), -OX, -OY); }
    else if (f.counterT > 0) { g.globalAlpha = .3 + .25 * Math.sin(this.clock * 40); g.drawImage(silhouette(frame, "#aef4ff"), -OX, -OY); }
    else if (f.dot) { g.globalAlpha = f.dot.eff === "freeze" ? .4 : .18 + .12 * Math.sin(this.clock * 20); g.drawImage(silhouette(frame, DOT_COL[f.dot.eff] ?? "#fff"), -OX, -OY); }
    g.restore(); g.globalAlpha = 1;
  }

  /** Training: blue hurtboxes on both fighters and a red box wherever a hit is live or about to land. */
  private drawBoxes(g: CanvasRenderingContext2D) {
    g.save(); g.lineWidth = 1;
    for (const f of this.fs) {
      g.strokeStyle = "#4aa8ff"; g.strokeRect(Math.round(f.x) - 9.5, Math.round(f.y) - 60.5, 19, 60);
      const evs: HitEv[] = f.active.map((a) => a.ev); const m = f.move;
      if (m) for (let i = f.evI; i < m.ev.length; i++) { const e = m.ev[i]; if (e.k === "hit" && e.t - f.t < .08) evs.push(e); }
      g.strokeStyle = "#ff3b5c"; g.fillStyle = "rgba(255,59,92,.18)";
      for (const e of evs) { const x0 = f.face === 1 ? f.x - 9 : f.x - e.range - 10; g.fillRect(Math.round(x0), Math.round(f.y) - 52, e.range + 19, 44); g.strokeRect(Math.round(x0) + .5, Math.round(f.y) - 52 + .5, e.range + 19, 44); }
    }
    g.restore();
  }
  /** Training: the dummy setting, the last combo, the move on screen with its frame data, and P1's held buttons. */
  private drawTraining(g: CanvasRenderingContext2D) {
    const a = this.fs[0], y0 = 60, I = a.inp.held;
    g.fillStyle = "rgba(10,4,26,.7)"; g.fillRect(4, y0 - 2, 200, 44);
    text(g, `TRAIN  V:${this.dummy.toUpperCase()}  N:BOXES ${this.boxes ? "ON" : "OFF"}  X:RESET`, 8, y0 + 30, "#c9b8ff", 1, "#120a22");
    text(g, `C:${this.recOn ? `RECORDING ${(this.rec.length / 60).toFixed(1)}S` : this.dummy === "replay" ? "PLAYING  C STOPS" : "RECORD DUMMY"}  BEST ${this.trBest}`, 8, y0 + 20 + 20, this.recOn ? "#ff6f8a" : "#9fe8ff", 1, "#120a22");
    text(g, "TRAIN", 8, y0, "#ffd86b", 1, "#120a22");
    const hits = a.move ? a.move.ev.filter((e) => e.k === "hit") : [], first = hits[0], last = hits[hits.length - 1];
    const fd = a.move && first ? `${a.move.name.toUpperCase().slice(0, 10)} ${Math.round(first.t * 60)}/${Math.round((a.move.dur - last.t) * 60)}/${Math.round(a.move.dur * 60)}F` : "STARTUP/RECOVERY/TOTAL";
    text(g, fd, 8, y0 + 10, "#9fe8ff", 1, "#120a22");
    const adv = this.trAdv === null ? "" : `  BLOCK ${this.trAdv > 0 ? "+" : ""}${this.trAdv}`;
    text(g, `COMBO ${this.trLast.hits}H ${this.trLast.dmg}${adv}`, 8, y0 + 20, this.trAdv !== null && this.trAdv < -3 ? "#ff6f8a" : "#fff", 1, "#120a22");
    text(g, `${I.left ? "<" : "-"}${I.down ? "v" : "-"}${I.up ? "^" : "-"}${I.right ? ">" : "-"} ${I.punch ? "P" : "-"}${I.kick ? "K" : "-"}${I.blast ? "B" : "-"}${I.special ? "S" : "-"}${I.ult ? "U" : "-"}`, 100, y0 + 20, "#c9b8ff", 1, "#120a22");
  }
  /** The swapped-in gun, held at the chest, pointing forward (the fighter's own facing is already applied).
   *  Pixel layout of a short AK-pattern carbine: wood handguard and grip, dark receiver, curved magazine, muzzle. */
  private drawGun(g: CanvasRenderingContext2D, gun: Gun, dy: number, kick: number) {
    const x = 6 - kick, y = -31 + dy, L = gun.len, dark = "#1c1a24", metal = "#4a4858", hi = "#8f8aa3", wood = gun.col;
    const px = (cx: number, cy: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x + cx, y + cy, w, h); };
    px(-1, -1, L + 5, 5, dark);                  // outline
    px(0, 0, 7, 3, metal); px(0, 0, 7, 1, hi);   // receiver
    px(7, 0, L - 7, 2, wood); px(7, 0, L - 7, 1, "#ffffff22"); // handguard
    px(L, 0, 4, 1, metal); px(L + 4, 0, 1, 1, dark); // barrel and muzzle
    px(1, 3, 2, 3, wood); px(1, 6, 2, 1, dark);   // pistol grip
    px(4, 3, 3, 2, metal); px(5, 5, 3, 2, metal); px(6, 7, 2, 1, metal); // curved magazine
    px(-3, 0, 3, 2, metal); px(-3, 0, 3, 1, hi);   // folded brace
    if (kick) { g.fillStyle = "#fff3a0"; g.fillRect(x + L + 5, y - 1, 2, 3); g.fillStyle = "#ffffff"; g.fillRect(x + L + 5, y, 1, 1); }
  }

  /** The red laser from the muzzle to the target's chest, a little jitter, a dot that pulses faster as the shot nears. */
  private drawLaser(g: CanvasRenderingContext2D, f: Fighter, v: Fighter) {
    const x0 = Math.round(f.x + f.face * 33), y0 = Math.round(f.y - 34), x1 = Math.round(v.x + Math.sin(this.clock * 9) * 1.2), y1 = Math.round(v.y - 32 + Math.cos(this.clock * 7) * 1.2);
    const n = Math.max(1, Math.abs(x1 - x0)), urgent = f.aimT < .6;
    g.save(); g.globalAlpha = .55 + .25 * Math.sin(this.clock * (urgent ? 40 : 14));
    g.fillStyle = "#ff2a4a";
    for (let i = 0; i <= n; i += 1) { const t = i / n; g.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1); }
    g.globalAlpha = 1; g.fillStyle = "#ff2a4a"; g.fillRect(x1 - 1, y1 - 1, 3, 3); g.fillStyle = "#ffd0d8"; g.fillRect(x1, y1, 1, 1);
    g.restore();
  }

  private envCol() {
    const t = this.fx.tint, m = (k: number) => { const n = parseInt(t.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(v + (255 - v) * k)); return `rgb(${c.join(",")})`; };
    const d = (k: number) => { const n = parseInt(t.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(v * k)); return `rgb(${c.join(",")})`; };
    return { b: t, l: m(.5), d: d(.55), w: "#fff" };
  }
  private drawHaz(g: CanvasRenderingContext2D) {
    for (const h of this.haz) {
      if (h.kind === "trap" && h.owner) {
        const c = h.owner.col, on = h.t >= h.delay;
        g.globalAlpha = on ? .6 + .3 * Math.sin(this.clock * 12) : .3; g.fillStyle = c.b; g.fillRect(h.x - h.w / 2, GROUND - 1, h.w, 2);
        g.fillStyle = c.l; for (let i = 0; i < 5; i++) g.fillRect(Math.round(h.x - h.w / 2 + i * h.w / 4) - 1, GROUND - 3 - (i % 2) * 2, 2, 2);
        g.globalAlpha = 1; continue;
      }
      if (h.kind === "summon" && h.owner) {
        const c = h.owner.col, y = GROUND - 34 + Math.round(Math.sin(this.clock * 6) * 3), x = Math.round(h.x);
        g.globalAlpha = .75; this.disc(g, x, y, 8, c.d); this.disc(g, x, y, 6, c.b); this.disc(g, x, y - 1, 3, c.w);
        g.fillStyle = c.l; g.fillRect(x - 1, y + 8, 2, 6); g.globalAlpha = 1; continue;
      }
      const col = h.owner ? h.owner.col : this.envCol(), blink = Math.floor(h.t * 14) % 2 === 0, hot = h.t >= h.delay, k = hot ? clamp((h.t - h.delay) / .12, 0, 1) : 0, fade = hot ? clamp(1 - (h.t - h.delay - .15) / .35, 0, 1) : 1;
      if (h.kind === "pillar" || h.kind === "geyser") {
        if (!hot) { g.fillStyle = blink ? col.l : col.d; g.fillRect(h.x - h.w / 2, GROUND, h.w, 2); g.fillRect(h.x - h.w / 2 + 3, GROUND + 3, h.w - 6, 1); if (h.kind === "geyser") for (let i = 0; i < 3; i++) g.fillRect(h.x - 6 + i * 6, GROUND - 3 - ((h.t * 30 + i * 4) % 8), 2, 2); continue; }
        const w = Math.round(h.w * (1 - (h.t - h.delay) * .8)), top = h.kind === "geyser" ? 100 : 150;
        g.globalAlpha = fade; g.fillStyle = col.b; g.fillRect(h.x - w / 2, GROUND - top * k, w, top * k); g.fillStyle = col.l; g.fillRect(h.x - w / 3, GROUND - top * k, w * .66, top * k); g.fillStyle = "#fff"; g.fillRect(h.x - w / 6, GROUND - top * k, w / 3, top * k); g.globalAlpha = 1;
      } else if (h.kind === "bolt") {
        if (!hot) { g.fillStyle = blink ? "#fff" : col.l; g.fillRect(h.x - h.w / 2, GROUND, h.w, 2); g.globalAlpha = blink ? .28 : .12; g.fillRect(h.x - h.w / 2, 0, h.w, GROUND); g.globalAlpha = 1; g.fillStyle = blink ? "#fff" : col.l; g.fillRect(h.x - 1, 0, 2, GROUND - 2 - (blink ? 0 : 6)); continue; }
        g.globalAlpha = fade; let x = h.x;
        for (let y = 0; y < GROUND; y += 5) { const nx = h.x + Math.round((Math.sin(y * 1.7 + h.t * 90) + Math.sin(y * .6)) * 5); g.fillStyle = "#bfe8ff"; g.fillRect(Math.min(x, nx) - 2, y, Math.abs(nx - x) + 5, 5); g.fillStyle = "#fff"; g.fillRect(Math.min(x, nx), y, Math.abs(nx - x) + 1, 5); x = nx; }
        g.globalAlpha = 1;
      } else if (h.kind === "rock") {
        if (!hot) {
          g.fillStyle = blink ? col.l : col.d; g.fillRect(h.x - h.w / 2, GROUND, h.w, 2);
          const kk = h.t / h.delay, ry = -20 + (GROUND - 8 + 20) * kk * kk;
          g.fillStyle = "#dff4ff"; g.fillRect(h.x - 8, ry - 8, 16, 14); g.fillStyle = "#9fd4ea"; g.fillRect(h.x - 8, ry + 2, 16, 4); g.fillStyle = "#fff"; g.fillRect(h.x - 5, ry - 6, 3, 3); g.fillStyle = "#7ab4cc"; g.fillRect(h.x - 4, ry + 6, 8, 2);
        }
      } else if (h.kind === "meteor") {
        if (!hot) {
          g.fillStyle = blink ? col.l : col.d; g.fillRect(h.x - 12, GROUND + 1, 24, 2);
          const kk = h.t / h.delay, mx = h.x + h.sx * (1 - kk) * 70, my = -24 + (GROUND + 2 + 24) * kk;
          for (let i = 1; i < 6; i++) { g.globalAlpha = .5 - i * .08; this.disc(g, mx - h.sx * i * 4 * (1 - kk), my - i * 6 * kk, 8 - i, col.b); }
          g.globalAlpha = 1; this.disc(g, mx, my, 9, col.d); this.disc(g, mx, my, 7, col.b); this.disc(g, mx - 1, my - 1, 4, col.w);
        }
      }
    }
  }
  /** The empty space past a cliff or lava edge, drawn over the stage floor, plus electric walls and the shine on ice. */
  private drawArena(g: CanvasRenderingContext2D) {
    const e = this.fx, T = this.clock;
    if (e.edge !== "wall" && !stageArt(this.o.stage)) { // the painted stages already show their drop
      const lava = e.edge === "lava";
      for (const [x0, x1] of [[0, EDGE_L], [EDGE_R, SW]] as const) {
        const w = x1 - x0;
        if (lava) {
          for (let y = GROUND; y < SH; y++) { const k = (y - GROUND) / (SH - GROUND); g.fillStyle = k < .3 ? "#ff8a2a" : k < .65 ? "#e8431a" : "#a8200e"; g.fillRect(x0, y, w, 1); }
          g.fillStyle = "#ffd36b"; for (let i = 0; i < 6; i++) g.fillRect(x0 + ((i * 17 + Math.floor(T * 14 * (i % 2 + 1))) % w), GROUND + 3 + (i * 5) % 22, 6, 1);
          g.fillStyle = "#fff0a0"; for (let i = 0; i < 3; i++) g.fillRect(x0 + ((i * 29 + Math.floor(T * 22)) % w), GROUND + 1 + i * 8, 3, 1);
        } else {
          for (let y = GROUND; y < SH; y++) { const k = (y - GROUND) / (SH - GROUND); g.fillStyle = k < .4 ? "#1a2552" : k < .75 ? "#0f1838" : "#080e26"; g.fillRect(x0, y, w, 1); }
          g.fillStyle = "#b9d4ff"; for (let i = 0; i < 9; i++) if ((Math.floor(T * 3) + i) % 4) g.fillRect(x0 + ((i * 11) % w), GROUND + 3 + (i * 7) % 26, 1, 1);
        }
        // rocky lip with a few hanging stones
        const lipX = x1 === EDGE_L ? EDGE_L - 3 : EDGE_R, hx = x1 === EDGE_L ? EDGE_L - 3 : EDGE_R;
        g.fillStyle = "#2a2036"; g.fillRect(lipX, GROUND, 3, SH - GROUND); g.fillStyle = "#6c5a7e"; g.fillRect(lipX, GROUND, 3, 2); g.fillStyle = "#463552"; g.fillRect(hx + (x1 === EDGE_L ? -1 : 1), GROUND + 6, 3, 10); g.fillRect(hx + (x1 === EDGE_L ? -2 : 2), GROUND + 14, 2, 8);
      }
    }
    if (e.electric) {
      for (const wx of [5, 315]) for (let k = 0; k < 2; k++) {
        const seed = Math.floor(T * 22) + k * 7; g.fillStyle = k ? "#fff" : "#7fe0ff";
        let x = wx; for (let y = 34; y < GROUND; y += 4) { const nx = wx + (((Math.sin(seed * 12.9 + y * 3.1) * 43758) % 1 + 1) % 1 - .5) * 6; g.fillRect(Math.round(Math.min(x, nx)), y, Math.max(1, Math.round(Math.abs(nx - x))), 4); x = nx; }
      }
      g.fillStyle = "rgba(127,224,255,.25)"; g.fillRect(0, 34, 8, GROUND - 34); g.fillRect(312, 34, 8, GROUND - 34);
    }
    if (e.ice) { g.save(); g.globalAlpha = .22; g.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { const x = ((i * 91 + T * 25) % 360) - 20; for (let y = 0; y < 8; y++) g.fillRect(Math.round(x + y * 2), GROUND + 2 + y * 3, 12 - y, 1); } g.restore(); }
  }
  private ell(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
    for (let dy = -ry; dy <= ry; dy++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); }
  }
  private disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: string) {
    g.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy + .5)); g.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
  }
  private drawProj(g: CanvasRenderingContext2D, p: Proj) {
    const c = p.owner.col, dir = Math.sign(p.vx) || 1, x = Math.round(p.x), y = Math.round(p.y), fl = Math.floor(p.t * 20) % 2;
    switch (p.shape) {
      case "orb": g.globalAlpha = .35; this.disc(g, x, y, p.r + 3, c.b); g.globalAlpha = 1; this.disc(g, x, y, p.r + 1, c.b); this.disc(g, x, y, p.r - 1 + fl, c.l); this.disc(g, x, y, Math.max(1, p.r - 3), c.w); break;
      case "curse": g.globalAlpha = .4; this.disc(g, x, y, p.r + 3, c.d); g.globalAlpha = 1; this.disc(g, x, y, p.r + 1, "#1a0b2e"); this.disc(g, x, y, p.r - 1, c.d); g.fillStyle = c.w; g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2); break;
      case "shuriken": { g.fillStyle = "#dfe6f2"; const a = Math.floor(p.t * 25) % 2; if (a) { g.fillRect(x - 3, y - 1, 7, 3); g.fillRect(x - 1, y - 3, 3, 7); } else { for (let i = -3; i <= 3; i++) { g.fillRect(x + i, y + i, 1, 1); g.fillRect(x + i, y - i, 1, 1); } g.fillRect(x - 1, y - 1, 3, 3); } g.fillStyle = "#6a7488"; g.fillRect(x, y, 1, 1); break; }
      case "wave": case "slice": case "bigwave": {
        const hgt = p.shape === "bigwave" ? 26 : p.shape === "wave" ? 14 : 8, th = p.shape === "bigwave" ? 7 : 3;
        for (let i = -hgt; i <= hgt; i++) { const off = Math.round((i * i) / (hgt * .8)), len = Math.max(1, Math.round(th * (1 - Math.abs(i) / (hgt + 1)) + 1)); const xx = x - dir * off; g.fillStyle = c.b; g.fillRect(dir > 0 ? xx - len : xx, y + i, len, 1); g.fillStyle = c.w; g.fillRect(dir > 0 ? xx - 1 : xx, y + i, 1, 1); if (p.shape === "bigwave") { g.fillStyle = c.l; g.fillRect(dir > 0 ? xx - len + 1 : xx + 1, y + i, Math.max(1, len - 2), 1); } }
        break;
      }
      case "bullet": g.fillStyle = "#ffe9a0"; g.fillRect(dir > 0 ? x - 6 : x, y, 7, 1); g.fillStyle = "#fff"; g.fillRect(dir > 0 ? x - 1 : x, y, 2, 1); g.fillStyle = "rgba(255,200,90,.45)"; g.fillRect(dir > 0 ? x - 14 : x + 7, y, 8, 1); break;
      case "arrow": g.fillStyle = c.l; g.fillRect(dir > 0 ? x - 10 : x, y, 10, 1); g.fillStyle = c.w; g.fillRect(dir > 0 ? x - 2 : x, y - 1, 2, 3); g.fillRect(dir > 0 ? x : x - 1, y, 1, 1); g.fillStyle = c.b; g.fillRect(dir > 0 ? x - 11 : x + 10, y - 1, 1, 3); break;
      case "ground": for (let i = 0; i < 3; i++) { const h = 8 - i * 2; g.fillStyle = c.b; for (let k = 0; k < h; k++) g.fillRect(x - dir * i * 5 - Math.floor((h - k) / 2), GROUND - k, Math.max(1, Math.floor((h - k) / 1.2)), 1); g.fillStyle = c.w; g.fillRect(x - dir * i * 5, GROUND - h + 1, 1, 2); } break;
    }
  }
  private drawBeam(g: CanvasRenderingContext2D, b: Beam) {
    const f = b.owner, c = f.col, eff = Math.min(b.len, (b.t / .12) * b.len), x0 = Math.round(f.x + f.face * 12), cy = Math.round(f.y + b.oy);
    const fade = b.t > b.d - .15 ? clamp((b.d - b.t) / .15, 0, 1) : 1, h = Math.max(2, Math.round(b.h * fade * (.9 + .1 * Math.sin(this.clock * 40))));
    const x1 = Math.min(SW + 10, x0 + f.face * eff), xa = Math.min(x0, x1), w = Math.abs(x1 - x0);
    g.fillStyle = c.d; g.globalAlpha = .45; g.fillRect(xa, cy - h / 2 - 3, w, h + 6); g.globalAlpha = 1;
    g.fillStyle = c.b; g.fillRect(xa, cy - Math.round(h / 2), w, h);
    g.fillStyle = c.l; g.fillRect(xa, cy - Math.round(h * .32), w, Math.round(h * .64));
    g.fillStyle = "#fff"; g.fillRect(xa, cy - Math.max(1, Math.round(h * .16)), w, Math.max(2, Math.round(h * .32)));
    const sh = Math.floor(this.clock * 40);
    g.fillStyle = c.w; for (let x = 0; x < w; x += 6) if (((x / 6 + sh) | 0) % 3 === 0) g.fillRect(xa + x, cy - Math.round(h / 2), 3, 1);
    this.disc(g, x0, cy, Math.round(h * .5), c.b); this.disc(g, x0, cy, Math.round(h * .36), c.l); this.disc(g, x0, cy, Math.round(h * .2), "#fff");
    
  }
  private drawDomain(g: CanvasRenderingContext2D) {
    const d = this.domain!, f = d.owner, a = Math.min(.82, d.t * 2.5);
    g.fillStyle = `rgba(10,0,28,${a})`; g.fillRect(0, 0, SW, SH);
    g.strokeStyle = f.col.b; g.lineWidth = 1; g.globalAlpha = Math.min(.8, d.t * 2);
    for (let i = 0; i < 5; i++) { const r = ((d.t * 70 + i * 36) % 180) + 6; g.beginPath(); g.ellipse(160, 100, r * 1.7, r * .8, 0, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = f.col.l; for (let i = 0; i < 30; i++) { const x = (i * 53 + d.t * 40 * (i % 3 + 1)) % SW; g.fillRect(Math.round(x), (i * 37) % GROUND, 1, 6 + (i % 5) * 3); }
    g.globalAlpha = 1;
  }
  private drawFx(g: CanvasRenderingContext2D) {
    for (const x of this.fxs) {
      const k = x.t / x.max, a = 1 - k;
      if (x.kind === "ring") { g.strokeStyle = x.c; g.globalAlpha = a; g.lineWidth = 2; g.beginPath(); g.ellipse(x.x, x.y, (x.r ?? 30) * k, (x.r ?? 30) * k * .75, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
      else if (x.kind === "spr" && drawFxSprite(g, x.row ?? 0, Math.min(3, Math.floor(k * 4)), !!x.big, x.x, x.y, !!x.flip)) { /* drawn */ }
      else if (x.kind === "star" || x.kind === "spr") { const s = Math.round(2 + k * 6); g.fillStyle = x.c; g.globalAlpha = a; const cx = Math.round(x.x), cy = Math.round(x.y); g.fillRect(cx - s, cy, s * 2 + 1, 1); g.fillRect(cx, cy - s, 1, s * 2 + 1); for (let i = 1; i < s * .7; i++) { g.fillRect(cx + i, cy + i, 1, 1); g.fillRect(cx - i, cy - i, 1, 1); g.fillRect(cx + i, cy - i, 1, 1); g.fillRect(cx - i, cy + i, 1, 1); } g.globalAlpha = 1; }
      else if (x.kind === "slash") { g.fillStyle = x.c; g.globalAlpha = a; const L = 16; for (let i = -L; i <= L; i++) { const w = Math.round((1 - Math.abs(i) / L) * 2 + .5); g.fillRect(Math.round(x.x + Math.cos(x.a) * i * (1 + k)), Math.round(x.y + Math.sin(x.a) * i * (1 + k)), w, 1); } g.globalAlpha = 1; }
      else if (x.kind === "text") { const s = x.s ?? ""; textC(g, s, Math.round(x.x), Math.round(x.y - k * 10), x.c, 1, "#102030"); }
    }
  }
  private drawCrack(g: CanvasRenderingContext2D) {
    const c = this.crack!, a = c.t > 1 ? 1 - (c.t - 1) / .4 : 1, grow = Math.min(1, c.t / .15);
    g.globalAlpha = a;
    for (let i = 0; i < 9; i++) { let x = c.x, y = c.y, ang = i * .7 + .3; for (let s = 0; s < 14 * grow; s++) { ang += Math.sin(i * 7 + s * 1.3) * .35; x += Math.cos(ang) * 4; y += Math.sin(ang) * 3; g.fillStyle = s % 2 ? "#000" : "#fff"; g.fillRect(Math.round(x), Math.round(y), 1, 1); g.fillRect(Math.round(x) + 1, Math.round(y), 1, 1); } }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- HUD ---------------------------------------------------
  private bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, ghost: number, mainC: string, hiC: string, right: boolean, under = false) {
    // under: a stacked health bar, so the bar below already shows through the empty part
    if (!under) { g.fillStyle = "#120a22"; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = "#2b2146"; g.fillRect(x, y, w, h); }
    const fw = Math.round(w * clamp(frac, 0, 1)), gw = Math.round(w * clamp(ghost, 0, 1));
    if (gw > fw) { g.fillStyle = "#ffffff"; g.globalAlpha = .75; g.fillRect(right ? x + w - gw : x, y, gw, h); g.globalAlpha = 1; }
    g.fillStyle = mainC; g.fillRect(right ? x + w - fw : x, y, fw, h);
    g.fillStyle = hiC; g.fillRect(right ? x + w - fw : x, y, fw, Math.max(1, Math.floor(h / 3)));
  }
  /** The third fighter's HUD in a three-way: a compact block under the timer. */
  private drawHud3(g: CanvasRenderingContext2D, f: Fighter) {
    const bx = 116, bw = 88, frac = f.hp / f.maxHp, MINT = "#7dffb0";
    g.fillStyle = "#120a22"; g.fillRect(bx - 15, 34, 14, 14); g.fillStyle = MINT; g.fillRect(bx - 14, 35, 12, 12);
    g.drawImage(portrait(f.ch), 1, 2, 26, 24, bx - 14, 35, 12, 12);
    if (f.out) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(bx - 14, 35, 12, 12); }
    const nm = f.ch.name.slice(0, 14); text(g, nm, bx, 34, "#fff", 1, "#120a22");
    const nb = f.tr.bars, per = f.maxHp / nb, li = Math.max(0, Math.ceil(f.hp / per - 1e-6)), cur = Math.max(0, li - 1);
    const lf = li ? (f.hp - cur * per) / per : 0, gl = Math.min(1, Math.max(lf, (f.ghost - cur * per) / per)), [mc, hc] = BAR_COLS[Math.min(5, cur)];
    if (cur > 0) { g.fillStyle = "#120a22"; g.fillRect(bx - 1, 42, bw + 2, 7); g.fillStyle = BAR_COLS[Math.min(5, cur - 1)][0]; g.fillRect(bx, 43, bw, 5); }
    this.bar(g, bx, 43, bw, 5, lf, gl, frac < .25 && Math.floor(this.clock * 6) % 2 === 0 ? "#ff9fb0" : mc, hc, false, cur > 0);
    this.bar(g, bx, 50, bw, 2, f.ki / 100, f.ki / 100, "#4aa8ff", "#9fd6ff", false);
    const full = f.meter >= 100; this.bar(g, bx, 54, bw, 2, f.meter / 100, f.meter / 100, full ? "#ffc83d" : "#ff6fae", full ? "#fff" : "#ffc2dd", false);
    for (let i = 0; i < this.rounds; i++) { const x = bx + bw + 3 + i * 6, won = i < this.wins[f.pl]; g.fillStyle = "#120a22"; g.fillRect(x - 1, 42, 6, 6); g.fillStyle = won ? "#ffd86b" : "#3a2d5a"; g.fillRect(x, 43, 4, 4); }
    if (f.nx) { const w = Math.round(12 * f.formG / 100); g.fillStyle = f.formG >= 100 ? "#fff3a0" : "#c9a23d"; g.fillRect(bx - 14, 48, w, 1); }
    if (f.combo >= 2 && f.comboT > 0 && f.tr.gim !== "komi") { const sTxt = `${f.combo} HITS  ${Math.round(f.comboDmg)} DMG`; textC(g, sTxt, 160, 60, f.comboPop > 0 ? "#fff" : MINT, 1, "#120a22"); }
  }
  private drawHud(g: CanvasRenderingContext2D) {
    for (const f of this.fs) {
      if (f.pl === 2) { this.drawHud3(g, f); continue; }
      const right = f.pl === 1, frac = f.hp / f.maxHp, ghost = f.ghost / f.maxHp;
      const bx = right ? 182 : 34, bw = 104;
      // Perception Blitz cooldown: a short bar that fills over 30s, bright when it is ready
      { const k = 1 - f.blitzCd / (this.o.training ? 4 : 30), bxx = right ? bx + bw - 24 : bx; g.fillStyle = "#120a22"; g.fillRect(bxx, 51, 25, 3); g.fillStyle = k >= 1 ? "#9fe8ff" : "#4a5a7a"; g.fillRect(bxx + 1, 52, Math.round(23 * Math.min(1, k)), 1); }
      // portrait
      const px = right ? 289 : 3;
      g.fillStyle = "#120a22"; g.fillRect(px - 1, 2, 30, 30); g.fillStyle = f.pl === 0 ? "#ff6fae" : "#6fd6ff"; g.fillRect(px, 3, 28, 28);
      g.save(); if (right) { g.translate(px + 28, 3); g.scale(-1, 1); g.drawImage(portrait(f.ch), 0, 0); } else g.drawImage(portrait(f.ch), px, 3); g.restore();
      if (f.hp <= 0) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(px, 3, 28, 28); }
      // the form gauge: a gold strip under the portrait, only for fighters with a next form
      if (f.nx) {
        const ready = f.formG >= 100, w = Math.round(28 * f.formG / 100);
        g.fillStyle = "#120a22"; g.fillRect(px - 1, 32, 30, 3); g.fillStyle = "#3a2d5a"; g.fillRect(px, 33, 28, 1);
        g.fillStyle = ready ? (Math.floor(this.clock * 8) % 2 ? "#fff3a0" : "#ffc83d") : "#c9a23d"; g.fillRect(right ? px + 28 - w : px, 33, w, 1);
      }
      const fullName = f.ch.form && f.ch.form !== "Base" ? `${f.ch.name} ${f.ch.form}` : f.ch.name;
      const nm = (fullName.length <= 17 ? fullName : f.ch.form ?? f.ch.name).slice(0, 17), low = frac < .25 && Math.floor(this.clock * 6) % 2 === 0;
      text(g, nm, right ? bx + bw - textW(nm) : bx, 3, "#fff", 1, "#120a22");
      // stacked health bars: the bar they are on, drawn over the colour of the one under it (the colours say how many are left)
      const nb = f.tr.bars, per = f.maxHp / nb, li = Math.max(0, Math.ceil(f.hp / per - 1e-6)), cur = Math.max(0, li - 1);
      const lf = li ? (f.hp - cur * per) / per : 0, gl = Math.min(1, Math.max(lf, (f.ghost - cur * per) / per));
      const [mc, hc] = BAR_COLS[Math.min(5, cur)];
      if (cur > 0) { const [uc] = BAR_COLS[Math.min(5, cur - 1)]; g.fillStyle = "#120a22"; g.fillRect(bx - 1, 11, bw + 2, 11); g.fillStyle = uc; g.fillRect(bx, 12, bw, 9); }
      this.bar(g, bx, 12, bw, 9, lf, gl, low ? "#ff9fb0" : mc, low ? "#fff" : hc, right, cur > 0);
      if (f.revives > 0) { const tx = `+${f.revives}`; text(g, tx, right ? bx + bw - 73 - textW(tx) : bx + 73, 22, "#c9b8ff", 1, "#120a22"); }
      const sx = right ? bx + bw - 70 : bx;
      this.bar(g, sx, 24, 70, 3, f.ki / 100, f.ki / 100, "#4aa8ff", "#9fd6ff", right);
      const full = f.meter >= 100, pulse = full && Math.floor(this.clock * 8) % 2 === 0;
      this.bar(g, sx, 30, 70, 4, f.meter / 100, f.meter / 100, full ? (pulse ? "#fff3a0" : "#ffc83d") : "#ff6fae", full ? "#fff" : "#ffc2dd", right);
      // a tick at half the super bar (the Roman cancel / EX price), and the guard meter while it is filling
      g.fillStyle = f.meter >= 50 ? "#fff" : "rgba(255,255,255,.35)"; g.fillRect(sx + 35, 29, 1, 6);
      if (f.guardM > 1) this.bar(g, sx, 35, 70, 2, f.guardM / 100, f.guardM / 100, f.guardM > 75 ? "#ff4d6d" : "#ffb15c", "#fff3a0", right);
      // what is ready, under the bars (both ready: they take turns)
      const formReady = !!f.nx && f.formG >= 100, key = f.ai ? "" : keyName(this.st.binds[f.pl].form);
      const hint = full && (!formReady || Math.floor(this.clock) % 2 === 0) ? "ULT READY" : formReady ? (key && key.length <= 6 ? `FORM UP: ${key}` : "FORM UP") : "";
      if (hint) { const hy = this.team[f.pl].length > 2 ? 54 : this.bench[f.pl] ? 49 : 37; text(g, hint, right ? sx + 70 - textW(hint) : sx, hy, hint === "ULT READY" ? (pulse ? "#fff3a0" : "#ffc83d") : "#ffd86b", 1, "#120a22"); }
      // round pips
      for (let i = 0; i < this.rounds; i++) {
        const x = right ? 316 - 5 - i * 8 : 4 + i * 8, won = i < this.wins[f.pl];
        g.fillStyle = "#120a22"; g.fillRect(x - 1, 35, 7, 7); g.fillStyle = won ? "#ffd86b" : "#3a2d5a"; g.fillRect(x, 36, 5, 5); if (won) { g.fillStyle = "#fff"; g.fillRect(x + 1, 37, 2, 1); }
      }
      // tag partner: a small portrait, its life, and whether the tag is ready
      const bn = this.bench[f.pl];
      if (bn) {
        const mx = right ? bx + bw - 11 : bx, my = 35, dead = bn.hp <= 0, bwid = 50, bxx = right ? mx - 3 - bwid : mx + 14;
        g.fillStyle = "#120a22"; g.fillRect(mx - 1, my - 1, 13, 13); g.fillStyle = f.pl === 0 ? "#ff6fae" : "#6fd6ff"; g.fillRect(mx, my, 11, 11);
        g.drawImage(portrait(bn.ch), 1, 2, 26, 24, mx, my, 11, 11);
        if (dead) { g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(mx, my, 11, 11); }
        const pf = bn.hp / bn.maxHp;
        this.bar(g, bxx, my + 3, bwid, 4, pf, bn.ghost / bn.maxHp, pf > .5 ? "#58d68d" : pf > .25 ? "#f4d03f" : "#ff4d6d", "#d8fbe4", right);
        const lab = dead ? "OUT" : f.tagCd > 0 ? f.tagCd.toFixed(1) : "TAG", lc = dead ? "#8a78b8" : f.tagCd > 0 ? "#c9b8ff" : Math.floor(this.clock * 4) % 2 ? "#fff3a0" : "#ffc83d";
        text(g, lab, right ? bxx - 3 - textW(lab) : bxx + bwid + 3, my + 2, lc, 1, "#120a22");
      }
      // a bigger team: one pip per fighter still waiting (green alive, dark out), next in line first
      if (this.team[f.pl].length > 2) {
        const q = this.queue[f.pl], pw = 5 * q.length - 1, px0 = right ? bx + bw - pw : bx;
        q.forEach((m, k) => { g.fillStyle = "#120a22"; g.fillRect(px0 + k * 5 - 1 + (right ? 0 : 0), 47, 5, 5); g.fillStyle = m.hp <= 0 ? "#3a2d5a" : m === bn ? "#fff3a0" : m.hp / m.maxHp > .5 ? "#58d68d" : "#f4d03f"; g.fillRect(px0 + k * 5, 48, 3, 3); });
      }
      // combo
      if (f.combo >= 2 && f.comboT > 0) {
        // small text that flashes white on every hit and kicks sideways on a new rank
        const n = f.combo, s = `${n} HITS`, cy = this.team[f.pl].length > 2 ? 66 : this.bench[f.pl] ? 60 : 50, jig = f.rankPop > 0 ? Math.round(Math.sin(f.rankPop * 60) * 2) : 0;
        const w = textW(s), x = (right ? 312 - w : 8) + jig;
        text(g, s, x, cy, f.comboPop > 0 ? "#fff" : "#ffd86b", 1, "#7a2230");
        let ri = -1; for (let i = 0; i < RANKS.length; i++) if (n >= RANKS[i][0]) ri = i;
        const rank = ri >= 0 ? RANKS[ri][1] : "", rc = ri < 0 ? "#ffe9c0" : f.rankPop > .3 ? "#fff" : RANKS[ri][2] || `hsl(${Math.floor(this.clock * 360) % 360},90%,70%)`;
        const sub = `${rank ? rank + "  " : ""}${Math.round(f.comboDmg)} DMG`, w2 = textW(sub);
        text(g, sub, (right ? 312 - w2 : 8) + jig, cy + 9, rc, 1, "#120a22");
      }
    }
    // timer
    const sec = Math.ceil(this.timer), long = this.st.time > 0 && sec > 99;
    const tm = this.st.time <= 0 ? "--" : long ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : String(sec).padStart(2, "0");
    g.fillStyle = "#120a22"; g.fillRect(143, 3, 34, 20); g.fillStyle = "#2b2146"; g.fillRect(144, 4, 32, 18);
    // past 99 seconds the clock reads in minutes, small enough to fit the box
    textC(g, tm, 160, long ? 10 : 6, this.timer <= 10 && this.st.time > 0 && Math.floor(this.clock * 4) % 2 === 0 ? "#ff6f8a" : "#fff", long ? 1 : 2, "#120a22");
    textC(g, `ROUND ${this.round}`, 160, 26, "#c9b8ff", 1, "#120a22");
    // banners
    if (this.phase === "intro" || this.phase === "ko" || this.phase === "roundend") {
      const showBanner = this.phase === "intro" ? (this.pt < 1.25 || (this.pt > 1.3 && this.pt < 1.95)) : this.phase === "ko" ? true : this.pt > .2;
      if (showBanner && this.banner) {
        const big = this.banner.length > 9 ? 2 : 3, sc = this.bannerT < .1 ? big + 1 : big, y = 66 - Math.round(sc * 3.5);
        g.fillStyle = "rgba(10,5,30,.55)"; g.fillRect(0, y - 6, SW, sc * 7 + 12);
        textC(g, this.banner, 160, y, this.banner === "FIGHT!" ? "#ffd86b" : this.banner === "K.O." ? "#ff6f8a" : "#fff", sc, "#7a2a6a");
      }
    }
    if (this.phase === "fight" && this.round === 1 && this.pt < 5 && this.st.hints && !this.clash) this.drawHints(g);
  }
  private drawHints(g: CanvasRenderingContext2D) {
    const fade = clamp(5 - this.pt, 0, 1);
    g.globalAlpha = fade * .6; g.fillStyle = "#0a0518"; g.fillRect(0, 146, SW, 34); g.globalAlpha = fade;
    for (let p = 0; p < 2; p++) {
      if (this.o.cpu[p]) continue;
      const b = this.st.binds[p], arrows: Record<string, string> = { LEFT: "<", RIGHT: ">", UP: "^", DOWN: "V" }, k = (a: keyof typeof b) => { const n = keyName(b[a]); return arrows[n] ?? n; };
      const lines = [`${k("left")}/${k("right")} MOVE ${k("up")} JUMP ${k("down")} GUARD`, `${k("punch")} PUNCH ${k("kick")} KICK ${k("blast")} BLAST`, `${k("special")} SPECIAL ${k("ult")} ULT ${k("punch")}+${k("kick")} THROW`, this.bench[p] ? `${k("dodge")} DODGE  ${k("tag")} TAG` : `${k("dodge")} DODGE  ${k("down")}+${k("dodge")} BLINK`];
      lines.forEach((s, i) => { const w = textW(s); text(g, s, p === 0 ? 4 : 316 - w, 148 + i * 8, p === 0 ? "#ffc2dd" : "#bfeaff", 1, "#120a22"); });
    }
    textC(g, "TAP GUARD RIGHT AT A HIT = PARRY", 160, 62, "#aef4ff", 1, "#120a22");
    g.globalAlpha = 1;
  }

  private drawCine(g: CanvasRenderingContext2D) {
    const c = this.cine!, f = c.f;
    if (c.kind === "anim") return;
    if (c.kind === "cut" || c.kind === "form") { this.drawCut(g, c); return; }
    const sk = hsl(...SKINS[f.ch.skin]);
    drawCutscene(g, { kind: f.ch.ultKind, k: c.t / c.dur, t: c.t, pl: f.pl === 0 ? 0 : 1, col: f.col, port: portrait(f.ch), name: f.ch.name.toUpperCase(), ult: f.ch.ult, skin: css(sk) });
    // a hand-made cut-in, if this fighter has one, takes over the middle of the sequence as a full-screen hero shot
    const art = cutinArt(f.ch.slug), k = c.t / c.dur;
    if (art && k > .2 && k < .62) {
      const e = Math.min(1, (k - .2) / .06), a = Math.min(e, Math.min(1, (.62 - k) / .05)), dx = Math.round((1 - e) * (f.pl === 0 ? -80 : 80));
      g.save(); g.globalAlpha = a; g.fillStyle = "rgba(8,4,20,.86)"; g.fillRect(0, 0, SW, SH);
      g.fillStyle = f.col.l; for (let i = 0; i < 16; i++) { const y = (i * 37 + 11) % SH, len = 30 + (i * 17) % 70, x = ((c.t * 700 * (1 + (i % 3) * .4) + i * 90) % (SW + 100)) - 50; g.fillRect(f.pl === 0 ? Math.round(x) : Math.round(SW - x - len), y, len, 1); }
      g.drawImage(art, 0, 0, 160, 90, dx, 0, 320, 180);
      g.restore();
    }
  }

  /** The super flash before an ultimate (or a transformation): the fighter's cut-in slides in full screen over the frozen fight. */
  private drawCut(g: CanvasRenderingContext2D, c: NonNullable<Match["cine"]>) {
    const f = c.f, k = c.t / c.dur, art = cutinArt(f.ch.slug), e = Math.min(1, k / .16), a = Math.min(1, (1 - k) / .14), left = f.pl === 0;
    g.save(); g.globalAlpha = Math.min(e, a);
    g.fillStyle = "rgba(8,4,20,.82)"; g.fillRect(0, 0, SW, SH);
    g.fillStyle = f.col.l; for (let i = 0; i < 16; i++) { const y = (i * 37 + 11) % SH, len = 30 + (i * 17) % 70, x = ((c.t * 700 * (1 + (i % 3) * .4) + i * 90) % (SW + 100)) - 50; g.fillRect(left ? Math.round(x) : Math.round(SW - x - len), y, len, 1); }
    if (art) {
      const dx = Math.round((1 - e) * (left ? -90 : 90));
      if (left) g.drawImage(art, 0, 0, 160, 90, dx, 0, 320, 180);
      else { g.translate(SW + dx, 0); g.scale(-1, 1); g.drawImage(art, 0, 0, 160, 90, 0, 0, 320, 180); g.setTransform(1, 0, 0, 1, 0, 0); }
    } else g.drawImage(portrait(f.ch), 0, 0, 28, 28, left ? 40 : 224, 50, 56, 56);
    const nm = (c.kind === "form" ? f.ch.form ?? f.ch.name : f.ch.ult).toUpperCase().slice(0, 30), w = textW(nm), x = left ? 10 : SW - 10 - w;
    g.fillStyle = "rgba(18,10,34,.85)"; g.fillRect(x - 5, 154, w + 10, 13); g.fillStyle = f.col.b; g.fillRect(x - 5, 166, w + 10, 1);
    text(g, nm, x, 157, c.kind === "form" ? f.col.w : "#fff3a0", 1, "#120a22");
    g.restore(); g.globalAlpha = 1;
  }
}
