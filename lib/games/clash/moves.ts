// Move scripts: each move is a list of timed events the engine runs while the fighter is in the move's state.
import type { Arch, Char, UltKind } from "./roster";

export type Shape = "orb" | "shuriken" | "wave" | "bullet" | "ground" | "arrow" | "curse" | "slice" | "bigwave";
export type Ev =
  | { t: number; k: "hit"; range: number; dmg: number; kb: number; stun: number; hs: number; heavy?: boolean; launch?: number; drain?: number; unb?: boolean }
  | { t: number; k: "proj"; sp: number; dmg: number; r: number; shape: Shape; oy: number; life: number; vy?: number; pierce?: boolean; homing?: boolean; heavy?: boolean }
  | { t: number; k: "dash"; v: number; d: number }
  | { t: number; k: "warp"; side: "behind" | "front"; dist: number }
  | { t: number; k: "beam"; len: number; h: number; d: number; dmg: number; tick: number; oy: number }
  | { t: number; k: "pillar"; delay: number; dmg: number; w: number }
  | { t: number; k: "meteor"; delay: number; dmg: number; dx: number }
  | { t: number; k: "strike"; dmg: number; kb: number; stun: number; heavy?: boolean; launch?: number; fx?: "slash" | "punch" | "spark" }
  | { t: number; k: "nova"; r: number; dmg: number; kb: number; heal: number }
  | { t: number; k: "heal"; hp: number }
  | { t: number; k: "fx"; what: "charge" | "shake" | "flash" | "crack" | "domain" | "dimoff"; a?: number };
export interface Move { name: string; state: "punch" | "kick" | "blast" | "special" | "ult" | "throw"; dur: number; cost: number; ev: Ev[] }

export const punchMove: Move = { name: "punch", state: "punch", dur: .32, cost: 0, ev: [{ t: .1, k: "hit", range: 24, dmg: 5, kb: 70, stun: .26, hs: 3 }] };
export const kickMove: Move = { name: "kick", state: "kick", dur: .44, cost: 0, ev: [{ t: .17, k: "hit", range: 32, dmg: 8, kb: 150, stun: .36, hs: 4, heavy: true }] };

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
