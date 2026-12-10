// Move scripts: each move is a list of timed events the engine runs while the fighter is in the move's state.
import type { Arch, Char, UltKind, PackEv, PackSlot } from "./roster";

export type Shape = "orb" | "shuriken" | "wave" | "bullet" | "ground" | "arrow" | "curse" | "slice" | "bigwave";
export type Ev =
  | { t: number; k: "hit"; range: number; dmg: number; kb: number; stun: number; hs: number; heavy?: boolean; launch?: number; drain?: number; unb?: boolean; ht?: "high" | "mid" | "low"; slam?: boolean; kd?: boolean }
  | { t: number; k: "proj"; sp: number; dmg: number; r: number; shape: Shape; oy: number; life: number; vy?: number; pierce?: boolean; homing?: boolean; heavy?: boolean }
  | { t: number; k: "dash"; v: number; d: number }
  | { t: number; k: "warp"; side: "behind" | "front"; dist: number }
  | { t: number; k: "beam"; len: number; h: number; d: number; dmg: number; tick: number; oy: number }
  | { t: number; k: "pillar"; delay: number; dmg: number; w: number }
  | { t: number; k: "meteor"; delay: number; dmg: number; dx: number }
  | { t: number; k: "strike"; dmg: number; kb: number; stun: number; heavy?: boolean; launch?: number; fx?: "slash" | "punch" | "spark" }
  | { t: number; k: "nova"; r: number; dmg: number; kb: number; heal: number }
  | { t: number; k: "heal"; hp: number }
  | { t: number; k: "fx"; what: "charge" | "shake" | "flash" | "crack" | "domain" | "dimoff"; a?: number }
  // from the roster pack: stances, armour, status effects and set-ups
  | { t: number; k: "counter"; w: number; then: Ev[] }
  | { t: number; k: "armor"; hits: number; s: number }
  | { t: number; k: "buff"; stat: string; amt: number; s: number }
  | { t: number; k: "debuff"; eff: string; amt: number; s: number }
  | { t: number; k: "trap"; dmg: number; s: number; seal: boolean }
  | { t: number; k: "summon"; dmg: number; hits: number; s: number }
  | { t: number; k: "float"; s: number }
  | { t: number; k: "tstop"; s: number }
  /** a fighter's own mechanic (fight.ts gimFire): delete, tstop_hold, box, invis, hack ... */
  | { t: number; k: "gim"; what: string; a?: number }
  | { t: number; k: "inv"; s: number }
  /** an ultimate's opening: if it reaches them (and they are not guarding or invulnerable) the full animated ultimate plays */
  | { t: number; k: "ultgo"; reach: "line" | "rush" | "area" | "all" };
export interface Move { name: string; state: "punch" | "kick" | "blast" | "special" | "ult" | "throw"; dur: number; cost: number; ev: Ev[]; air?: boolean }

export const punchMove: Move = { name: "punch", state: "punch", dur: .32, cost: 0, ev: [{ t: .1, k: "hit", range: 24, dmg: 5, kb: 70, stun: .26, hs: 3 }] };
export const kickMove: Move = { name: "kick", state: "kick", dur: .44, cost: 0, ev: [{ t: .17, k: "hit", range: 32, dmg: 8, kb: 150, stun: .36, hs: 4, heavy: true }] };

/**
 * The normal moves. Mash punch or kick for a string that cancels on hit (jab, jab, hook, launcher / kick, kick, spin kick); hold DOWN for
 * the uppercut launcher or the low sweep; hold FORWARD for the overhead smash or the lunging kick; in the air a jab, a kick, or hold DOWN
 * for the dive kick / spike that bounces them off the floor. Every one of them cancels into every other on hit, which is where combos come from.
 */
const H = (o: Partial<Extract<Ev, { k: "hit" }>> & { t: number; range: number; dmg: number; kb: number; stun: number }): Ev => ({ k: "hit", hs: 3, ...o });
export const NORMALS: Record<string, Move> = {
  p1: { name: "jab", state: "punch", dur: .26, cost: 0, ev: [H({ t: .07, range: 25, dmg: 3.2, kb: 35, stun: .24, hs: 2 })] },
  p2: { name: "cross", state: "punch", dur: .28, cost: 0, ev: [H({ t: .08, range: 26, dmg: 3.6, kb: 45, stun: .26, hs: 2 })] },
  p3: { name: "hook", state: "punch", dur: .34, cost: 0, ev: [H({ t: .1, range: 27, dmg: 4.6, kb: 95, stun: .3, hs: 3 })] },
  p4: { name: "rising", state: "punch", dur: .5, cost: 0, ev: [H({ t: .15, range: 28, dmg: 7, kb: 70, stun: .5, hs: 5, heavy: true, launch: 215 })] },
  k1: { name: "low kick", state: "kick", dur: .34, cost: 0, ev: [H({ t: .11, range: 30, dmg: 4.6, kb: 70, stun: .28, hs: 3 })] },
  k2: { name: "mid kick", state: "kick", dur: .4, cost: 0, ev: [H({ t: .13, range: 33, dmg: 6, kb: 120, stun: .32, hs: 3 })] },
  k3: { name: "spin kick", state: "kick", dur: .5, cost: 0, ev: [H({ t: .17, range: 36, dmg: 8.5, kb: 220, stun: .45, hs: 5, heavy: true, launch: 120 })] },
  up: { name: "uppercut", state: "punch", dur: .46, cost: 0, ev: [H({ t: .13, range: 26, dmg: 6.5, kb: 25, stun: .5, hs: 5, heavy: true, launch: 285 })] },
  sweep: { name: "sweep", state: "kick", dur: .52, cost: 0, ev: [H({ t: .15, range: 38, dmg: 6, kb: 170, stun: .5, hs: 4, heavy: true, launch: 60, ht: "low", kd: true })] },
  smash: { name: "overhead", state: "punch", dur: .62, cost: 0, ev: [H({ t: .26, range: 30, dmg: 10, kb: 130, stun: .55, hs: 6, heavy: true, launch: 70, ht: "high" })] },
  lunge: { name: "lunge", state: "kick", dur: .5, cost: 0, ev: [{ t: .06, k: "dash", v: 250, d: .2 }, H({ t: .15, range: 34, dmg: 8, kb: 160, stun: .42, hs: 4, heavy: true })] },
  airp: { name: "air jab", state: "punch", dur: .3, cost: 0, ev: [H({ t: .07, range: 26, dmg: 3.4, kb: 30, stun: .34, hs: 2 })] },
  airk: { name: "air kick", state: "kick", dur: .36, cost: 0, ev: [H({ t: .1, range: 32, dmg: 5.2, kb: 45, stun: .36, hs: 3 })] },
  dive: { name: "dive kick", state: "kick", dur: .7, cost: 0, ev: [H({ t: .06, range: 26, dmg: 7, kb: 40, stun: .5, hs: 5, heavy: true, slam: true })] },
  spike: { name: "spike", state: "punch", dur: .7, cost: 0, ev: [H({ t: .05, range: 24, dmg: 6.5, kb: 30, stun: .5, hs: 5, heavy: true, slam: true })] },
  /** Perception Blitz: kick the instant a dash starts. Every normal hits for a few points; this one hits for a third of a health bar. */
  blitz: { name: "perception blitz", state: "kick", dur: .55, cost: 0, ev: [{ t: .0, k: "dash", v: 520, d: .12 }, H({ t: .09, range: 38, dmg: 24, kb: 330, stun: .8, hs: 12, heavy: true, launch: 235, noScale: true } as never)] },
  tagin: { name: "tag assault", state: "kick", dur: .5, cost: 0, ev: [{ t: .02, k: "dash", v: 300, d: .22 }, H({ t: .06, range: 34, dmg: 7, kb: 120, stun: .4, hs: 5, heavy: true, launch: 150 })] },
};

/** Punch and kick together up close: a grab that ignores blocking (but not a dodge, a jump, or a parry... a throw cannot be parried). */
export const throwMove: Move = { name: "throw", state: "throw", dur: .62, cost: 0, ev: [{ t: .14, k: "hit", range: 24, dmg: 13, kb: 250, stun: .5, hs: 8, heavy: true, launch: 130, unb: true }] };

export function blastMove(ch: Char): Move {
  const a: Arch = ch.arch;
  const P = (t: number, o: Partial<Extract<Ev, { k: "proj" }>> & { sp: number; dmg: number; r: number; shape: Shape }): Ev => ({ t, k: "proj", oy: -26, life: 2, ...o });
  switch (a) {
    case "ninja": return { name: "blast", state: "blast", dur: .42, cost: 10, ev: [P(.1, { sp: 300, dmg: 5, r: 3, shape: "shuriken" }), P(.2, { sp: 300, dmg: 5, r: 3, shape: "shuriken", oy: -22 })] };
    case "sword": return { name: "blast", state: "blast", dur: .46, cost: 12, ev: [P(.16, { sp: 220, dmg: 9, r: 5, shape: "wave", life: 1.3 })] };
    case "mage": return { name: "blast", state: "blast", dur: .52, cost: 14, ev: [P(.2, { sp: 170, dmg: 11, r: 5, shape: "orb", life: 2.4 })] };
    case "brawler": return { name: "blast", state: "blast", dur: .5, cost: 12, ev: [P(.2, { sp: 150, dmg: 10, r: 5, shape: "ground", oy: -4, life: 1.6, heavy: true })] };
    case "speed": return { name: "blast", state: "blast", dur: .4, cost: 10, ev: [P(.06, { sp: 360, dmg: 4, r: 3, shape: "slice" }), P(.14, { sp: 360, dmg: 4, r: 3, shape: "slice", oy: -30 }), P(.22, { sp: 360, dmg: 4, r: 3, shape: "slice", oy: -20 })] };
    case "dark": return { name: "blast", state: "blast", dur: .5, cost: 12, ev: [P(.2, { sp: 130, dmg: 9, r: 5, shape: "curse", homing: true, life: 2.6 })] };
    case "light": return { name: "blast", state: "blast", dur: .38, cost: 10, ev: [P(.12, { sp: 380, dmg: 8, r: 3, shape: "arrow" })] };
    case "gun": return { name: "blast", state: "blast", dur: .42, cost: 8, ev: [P(.05, { sp: 440, dmg: 4, r: 2, shape: "bullet", life: 1.2 }), P(.12, { sp: 440, dmg: 4, r: 2, shape: "bullet", life: 1.2, oy: -28 }), P(.19, { sp: 440, dmg: 4, r: 2, shape: "bullet", life: 1.2, oy: -24 })] };
    default: return { name: "blast", state: "blast", dur: .4, cost: 10, ev: [P(.14, { sp: 240, dmg: 8, r: 4, shape: "orb" })] };
  }
}

export function specialMove(ch: Char): Move {
  switch (ch.arch) {
    case "ki": return { name: ch.special, state: "special", dur: 1.0, cost: 40, ev: [{ t: .2, k: "fx", what: "charge" }, { t: .42, k: "beam", len: 170, h: 10, d: .42, dmg: 4.5, tick: .1, oy: -27 }] };
    case "ninja": return { name: ch.special, state: "special", dur: .62, cost: 35, ev: [{ t: .1, k: "warp", side: "behind", dist: 26 }, { t: .22, k: "hit", range: 40, dmg: 15, kb: 150, stun: .4, hs: 5, heavy: true }] };
    case "sword": return { name: ch.special, state: "special", dur: .68, cost: 35, ev: [{ t: .1, k: "dash", v: 330, d: .22 }, { t: .24, k: "hit", range: 46, dmg: 17, kb: 190, stun: .4, hs: 5, heavy: true }] };
    case "mage": return { name: ch.special, state: "special", dur: .75, cost: 40, ev: [{ t: .15, k: "pillar", delay: .5, dmg: 19, w: 30 }] };
    case "brawler": return { name: ch.special, state: "special", dur: .85, cost: 40, ev: [{ t: .2, k: "dash", v: 290, d: .25 }, { t: .36, k: "hit", range: 42, dmg: 21, kb: 270, stun: .5, hs: 7, heavy: true, launch: 90 }] };
    case "speed": return { name: ch.special, state: "special", dur: .8, cost: 40, ev: [{ t: .08, k: "dash", v: 320, d: .22 }, { t: .18, k: "hit", range: 34, dmg: 5, kb: 20, stun: .3, hs: 2 }, { t: .26, k: "hit", range: 34, dmg: 5, kb: 20, stun: .3, hs: 2 }, { t: .34, k: "hit", range: 34, dmg: 5, kb: 20, stun: .3, hs: 2 }, { t: .43, k: "hit", range: 38, dmg: 8, kb: 200, stun: .4, hs: 5, heavy: true }] };
    case "dark": return { name: ch.special, state: "special", dur: .75, cost: 40, ev: [{ t: .22, k: "hit", range: 38, dmg: 12, kb: 15, stun: .6, hs: 6, drain: 9 }] };
    case "light": return { name: ch.special, state: "special", dur: .9, cost: 40, ev: [{ t: .3, k: "heal", hp: 16 }, { t: .3, k: "fx", what: "flash", a: .25 }] };
    case "gun": return { name: ch.special, state: "special", dur: .9, cost: 40, ev: [{ t: .38, k: "proj", sp: 760, dmg: 19, r: 3, shape: "bullet", oy: -27, life: 1.2, pierce: true, heavy: true }, { t: .38, k: "fx", what: "shake", a: 2 }] };
  }
}

/** The ultimates. Whatever the kind, they cost the full super meter and play a cut-in first. */
export function ultMove(ch: Char): Move {
  const k: UltKind = ch.ultKind, name = ch.ult;
  const ev: Ev[] = [];
  let dur = 2.2;
  switch (k) {
    case "beam": ev.push({ t: .1, k: "fx", what: "charge" }, { t: .85, k: "beam", len: 400, h: 34, d: 1.15, dmg: 4.6, tick: .12, oy: -27 }, { t: .85, k: "fx", what: "shake", a: 3 }); dur = 2.3; break;
    case "flurry": {
      const n = ch.name === "Kirito" ? 16 : ch.name === "Luffy" ? 18 : ch.name === "Jotaro" ? 20 : 11;
      ev.push({ t: .12, k: "warp", side: "front", dist: 26 });
      for (let i = 0; i < n; i++) ev.push({ t: .35 + i * (1.2 / n), k: "strike", dmg: 38 / n, kb: 0, stun: .35, fx: ch.arch === "brawler" ? "punch" : "slash" });
      ev.push({ t: 1.7, k: "strike", dmg: 10, kb: 320, stun: .6, heavy: true, launch: 140, fx: "spark" }, { t: 1.7, k: "fx", what: "flash", a: .5 });
      dur = 2.3; break;
    }
    case "barrage": {
      ev.push({ t: .25, k: "fx", what: "charge" });
      for (let i = 0; i < 22; i++) ev.push({ t: .5 + i * .055, k: "proj", sp: 520, dmg: 2.1, r: 2, shape: "bullet", oy: -30 + (i % 5) * 4, life: 1.4, vy: (i % 5 - 2) * 8 });
      ev.push({ t: 1.8, k: "proj", sp: 640, dmg: 14, r: 5, shape: "bullet", oy: -27, life: 1.4, pierce: true, heavy: true }, { t: 1.8, k: "fx", what: "shake", a: 3 });
      dur = 2.4; break;
    }
    case "meteors": {
      ev.push({ t: .15, k: "fx", what: "charge" });
      for (let i = 0; i < 9; i++) ev.push({ t: .7 + i * .17, k: "meteor", delay: .5, dmg: 6.2, dx: (i % 2 ? 1 : -1) * (6 + i * 8) });
      dur = 2.7; break;
    }
    case "domain": {
      ev.push({ t: .5, k: "fx", what: "domain", a: 1 });
      for (let i = 0; i < 11; i++) ev.push({ t: 1.0 + i * .13, k: "strike", dmg: 3.2, kb: 0, stun: .3, fx: "slash" });
      ev.push({ t: 2.55, k: "strike", dmg: 12, kb: 330, stun: .6, heavy: true, launch: 150, fx: "spark" }, { t: 2.55, k: "fx", what: "dimoff" }, { t: 2.55, k: "fx", what: "flash", a: .6 });
      dur = 3.1; break;
    }
    case "nova": ev.push({ t: .1, k: "fx", what: "charge" }, { t: 1.0, k: "nova", r: 150, dmg: 38, kb: 340, heal: 12 }, { t: 1.0, k: "fx", what: "flash", a: .8 }, { t: 1.0, k: "fx", what: "shake", a: 4 }); dur = 1.9; break;
    case "fist": ev.push({ t: .1, k: "fx", what: "charge" }, { t: .8, k: "dash", v: 520, d: .3 }, { t: 1.12, k: "hit", range: 56, dmg: 46, kb: 440, stun: .9, hs: 14, heavy: true, launch: 190 }, { t: 1.12, k: "fx", what: "crack" }, { t: 1.12, k: "fx", what: "flash", a: .9 }, { t: 1.12, k: "fx", what: "shake", a: 5 }); dur = 2.0; break;
    case "wave": ev.push({ t: .1, k: "fx", what: "charge" }, { t: .7, k: "proj", sp: 270, dmg: 38, r: 14, shape: "bigwave", oy: -26, life: 2.2, pierce: true, heavy: true }, { t: .7, k: "fx", what: "shake", a: 3 }); dur = 1.6; break;
  }
  return { name, state: "ult", dur, cost: 100, ev };
}

// ---- the roster pack's moves ---------------------------------------------------------------------------------------------------
// Each pack fighter has its own blast, two specials and an ultimate, written as event lists in nearly this engine's own format.
// Two units differ: the pack's knockback is a distance in pixels (ours is a speed) and its hitstop is in seconds (ours in frames).
const KB = 7;
const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
const SHAPES: Shape[] = ["orb", "curse", "shuriken", "wave", "slice", "bigwave", "bullet", "arrow", "ground"];
const FXS = ["charge", "shake", "flash", "crack", "domain", "dimoff"] as const;
function mapEvs(evs: PackEv[], base = 0): Ev[] {
  const out: Ev[] = [];
  for (const e of evs) {
    const t = Math.max(0, num(e.t) + base), kb = num(e.kb) * KB;
    switch (e.type) {
      case "hit": out.push({ t, k: "hit", range: num(e.range, 30), dmg: num(e.dmg, 5), kb, stun: num(e.stun, .25), hs: Math.round(num(e.hitstop, .05) * 60) + 1, heavy: !!e.heavy, launch: e.launch ? 200 : undefined, drain: num(e.drain) || undefined, unb: !!e.unblockable || undefined }); break;
      case "damage": case "decay_contact": out.push({ t, k: "hit", range: Math.min(140, num(e.range, 40)), dmg: num(e.dmg, 8), kb, stun: num(e.stun, .3), hs: 5, heavy: true, launch: kb > 150 ? 170 : undefined, unb: !!e.unblockable || undefined }); break;
      case "grab": out.push({ t, k: "hit", range: num(e.range, 26), dmg: num(e.dmg, 14), kb: 210, stun: .5, hs: 8, heavy: true, launch: 140, unb: true }); break;
      case "proj": { const sh = String(e.shape) as Shape; out.push({ t, k: "proj", sp: num(e.speed, 240), dmg: num(e.dmg, 6), r: num(e.radius, 4), shape: SHAPES.includes(sh) ? sh : "orb", oy: num(e.y_offset, -26), life: num(e.life, 1.2), vy: num(e.vy) || undefined, pierce: !!e.pierce, homing: !!e.homing, heavy: num(e.dmg) >= 10 }); break; }
      case "shoot": { const lane = e.lane === "high" ? -34 : e.lane === "low" ? -14 : -26; out.push({ t, k: "proj", sp: num(e.speed, 420), dmg: num(e.dmg, 6), r: 2, shape: "bullet", oy: lane, life: num(e.life, .9), vy: num(e.drift) * 20 || undefined, pierce: false, heavy: num(e.dmg) >= 10 }); break; }
      case "dash": out.push({ t, k: "dash", v: Math.max(160, Math.min(480, num(e.speed, 168) * 1.6)), d: num(e.duration, .15) }); break;
      case "warp": out.push({ t, k: "warp", side: e.side === "front" ? "front" : "behind", dist: num(e.dist, 20) }); break;
      case "warp_close": out.push({ t, k: "warp", side: e.side === "behind" ? "behind" : "front", dist: num(e.distance, 22) }); break;
      case "teleport_chain": {
        const n = Math.max(1, Math.min(8, num(e.hops, 3)));
        for (let i = 0; i < n; i++) out.push({ t: t + i * .14, k: "warp", side: i % 2 ? "front" : "behind", dist: 20 }, { t: t + i * .14 + .05, k: "strike", dmg: num(e.dmg_each, 6), kb: i === n - 1 ? 260 : 20, stun: .4, heavy: i === n - 1, launch: i === n - 1 ? 160 : undefined, fx: "slash" });
        break;
      }
      case "beam": out.push({ t, k: "beam", len: num(e.length, 220), h: num(e.height, 12), d: num(e.duration, .5), dmg: num(e.dmg_per_tick, 4), tick: Math.max(.05, num(e.tick, .1)), oy: num(e.y_offset, -27) }); break;
      case "pillar": out.push({ t, k: "pillar", delay: num(e.delay, .5), dmg: num(e.dmg, 15), w: num(e.width, 28) }); break;
      case "meteor": out.push({ t, k: "meteor", delay: num(e.delay, .5), dmg: num(e.dmg, 6), dx: num(e.x_offset) }); break;
      case "nova": out.push({ t, k: "nova", r: num(e.radius, 60), dmg: num(e.dmg, 12), kb: Math.max(120, kb), heal: num(e.heal) }); break;
      case "heal": out.push({ t, k: "heal", hp: num(e.hp, 10) }); break;
      case "fx": { const w = String(e.what) as (typeof FXS)[number]; if (FXS.includes(w)) out.push({ t, k: "fx", what: w, a: w === "shake" ? 2 : w === "flash" ? .4 : undefined }); break; }
      case "counter_stance": out.push({ t, k: "counter", w: Math.max(.2, num(e.window, .25)), then: mapEvs((e.then as PackEv[]) ?? []) }); break;
      case "armor": out.push({ t, k: "armor", hits: Math.max(1, num(e.hits, 1)), s: Math.max(.25, num(e.seconds, .3)) }); break;
      case "buff": out.push({ t, k: "buff", stat: String(e.stat), amt: num(e.amount, .1), s: num(e.seconds, 1) }); break;
      case "debuff_on_hit": out.push({ t, k: "debuff", eff: String(e.effect), amt: num(e.amount, 3), s: num(e.seconds, .8) }); break;
      case "trap": out.push({ t, k: "trap", dmg: num(e.dmg, 12), s: Math.max(1.4, num(e.seconds, 1)), seal: e.kind === "seal" }); break;
      case "summon": out.push({ t, k: "summon", dmg: num(e.dmg, 6), hits: Math.max(1, Math.min(6, num(e.hits, 3))), s: Math.max(.6, num(e.seconds, 1)) }); break;
      case "reverse_gravity": out.push({ t, k: "float", s: num(e.seconds, .5) }); break;
      case "gimmick": out.push({ t, k: "gim", what: String(e.what), a: num(e.a) || undefined }); break;
      case "time_stop": out.push({ t, k: "tstop", s: Math.min(1.4, num(e.seconds, 1)) }); break;
      case "invulnerable": out.push({ t, k: "inv", s: num(e.seconds, .5) }); break;
      // aiming, cues and the rewind bookkeeping are animation and story beats, not hits: nothing to do here
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
function packMove(slot: PackSlot, state: Move["state"], cost: number, min: number): Move {
  const ev = mapEvs(slot.events), last = ev.reduce((m, e) => Math.max(m, e.t), 0);
  return { name: slot.name, state, dur: Math.max(min, num(slot.duration), last + .28), cost: num(slot.cost_ki, cost), ev, air: !!slot.air };
}
/** How much an ultimate's whole animation deals once it connects: the sum of its hits, kept in the range the old ultimates used. */
export function ultDamage(slot: PackSlot): number {
  let s = 0;
  for (const e of slot.events) {
    const d = num(e.dmg);
    if (e.type === "beam") s += num(e.dmg_per_tick) * num(e.duration) / Math.max(.05, num(e.tick, .1));
    else if (e.type === "summon") s += d * num(e.hits, 1);
    else if (e.type === "teleport_chain") s += num(e.dmg_each) * num(e.hops);
    else if (["hit", "damage", "decay_contact", "grab", "nova", "pillar", "meteor", "proj", "shoot", "trap"].includes(e.type)) s += d;
  }
  return s > 0 ? Math.max(30, Math.min(52, s)) : 34;
}
/** Where an ultimate's opening reaches, from its cutscene kind. */
const REACH: Record<UltKind, Extract<Ev, { k: "ultgo" }>["reach"]> = { beam: "line", wave: "line", barrage: "line", flurry: "rush", fist: "rush", nova: "area", meteors: "all", domain: "all" };
export function packMoves(ch: Char): { blast: Move; special: Move; special2: Move; ult: Move } | null {
  const g = ch.pack?.g;
  if (!g) return null;
  const reach = REACH[ch.ultKind] ?? "line", rush = reach === "rush";
  const ult: Move = { name: g.ult.name, state: "ult", dur: rush ? .62 : .55, cost: 100, ev: rush
    ? [{ t: .02, k: "fx", what: "charge" }, { t: .08, k: "dash", v: 460, d: .2 }, { t: .26, k: "ultgo", reach }]
    : [{ t: .02, k: "fx", what: "charge" }, { t: .2, k: "ultgo", reach }, { t: .2, k: "fx", what: "flash", a: .5 }] };
  return { blast: packMove(g.blast, "blast", 10, .36), special: packMove(g.special_1, "special", 30, .5), special2: packMove(g.special_2, "special", 30, .5), ult };
}
