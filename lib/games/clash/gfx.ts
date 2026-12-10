// Everything on screen is generated: fighters are assembled from shaded shapes each time a new pose is needed (then cached), and stages are painted from seeds.
import { Mask, Pix, Sprite, hsl, ramp, mulberry, mix, type FillOpt, type Ramp, type RGB } from "./gfx-core";
import { SKINS, type Char } from "./roster";
import { stageMeta } from "./stagemeta";
import { portraitArt, sheetFrame, cellFor } from "./assets";

export const FW = 64, FH = 72, OX = 32, OY = 66; // fighter frame size and the feet origin inside it

export interface Pose {
  key: string; bob: number; lean: number; crouch: number;
  hf: [number, number]; hb: [number, number]; // hands, relative to the shoulder (x forward, y down)
  ff: [number, number]; fb: [number, number]; // feet, relative to the ground point under the hip (y up is negative)
  head: [number, number]; face: "n" | "open" | "hurt" | "ko" | "smile"; wa: number; // weapon angle in degrees (0 = forward, -90 = up)
  /** open palms (ki, blocks, grabs) instead of fists */ open?: boolean;
  /** weapon angle for a second weapon in the back hand (dual wielders); defaults to wa + 20 */ wb?: number;
}
const P = (key: string, o: Partial<Pose>): Pose => ({ key, bob: 0, lean: 1, crouch: 0, hf: [8, 7], hb: [5, 9], ff: [5, 0], fb: [-5, 0], head: [0, 0], face: "n", wa: -70, ...o });

/**
 * state + progress -> a pose. `t` is seconds in the state, `p` is 0..1 progress through it.
 * States: idle walk back jump punch kick ki|blast special rush ult block hit air ko win, plus parry, throw and dash.
 */
export function poseFor(state: string, t: number, p: number, vy = 0): Pose {
  switch (state) {
    case "walk": { const f = Math.floor(t * 11) % 4; const fx = [8, 3, -5, 2][f], bx = [-5, 3, 8, 2][f];
      return P("walk" + f, { bob: f % 2, lean: 2, ff: [fx, f === 1 ? -3 : 0], fb: [bx, f === 3 ? -3 : 0], hf: [8 - (f === 2 ? 2 : 0), (f % 2)], hb: [5 + (f === 0 ? -1 : f === 2 ? 2 : 0), 3], wa: -60 }); }
    case "back": { const f = Math.floor(t * 11) % 4; return P("back" + f, { lean: -1, bob: f % 2, ff: [3 - (f % 2) * 3, f === 1 ? -3 : 0], fb: [-8 + (f % 2) * 4, f === 3 ? -2 : 0], hf: [9, 4], hb: [7, 6], open: true, wa: -50 }); }
    case "jump": return vy < 0 ? P("jumpu", { lean: 1, bob: -1, ff: [6, -10], fb: [-3, -5], hf: [9, -5], hb: [-4, -7], head: [0, -1], wa: -95 }) : P("fall", { lean: 0, bob: 1, ff: [7, -6], fb: [-5, -2], hf: [10, -1], hb: [-7, -2], wa: -40 });
    case "punch": return p < .34 ? P("p0", { lean: -1, hf: [2, 5], hb: [10, 4], ff: [5, 0], fb: [-8, 0], wa: -100 }) : p < .67 ? P("p1", { lean: 4, hf: [20, 3], hb: [-1, 7], ff: [9, 0], fb: [-7, 0], face: "open", wa: -5 }) : P("p2", { lean: 2, hf: [12, 5], hb: [4, 7], ff: [7, 0], fb: [-7, 0], wa: -30 });
    case "kick": return p < .35 ? P("k0", { lean: -2, hf: [6, 4], hb: [-3, 7], ff: [3, -10], fb: [-5, 0] }) : p < .7 ? P("k1", { lean: -4, hf: [5, 6], hb: [-6, 6], ff: [24, -20], fb: [-6, 0], face: "open", head: [-1, 0] }) : P("k2", { lean: -1, hf: [7, 6], hb: [-2, 8], ff: [9, -6], fb: [-6, 0] });
    case "blast": case "ki": return p < .45 ? P("e0", { lean: -2, crouch: 1, hf: [-2, 8], hb: [-4, 9], ff: [6, 0], fb: [-7, 0], open: true, wa: -110 }) : p < .75 ? P("e1", { lean: 3, hf: [20, 2], hb: [18, 4], ff: [8, 0], fb: [-7, 0], face: "open", open: true, wa: -10 }) : P("e2", { lean: 2, hf: [14, 4], hb: [12, 6], ff: [7, 0], fb: [-7, 0], open: true, wa: -30 });
    case "special": return p < .5 ? P("s0", { lean: -3, crouch: 3, hf: [-5, 1], hb: [-3, 3], ff: [7, 0], fb: [-9, 0], face: "open", open: true, wa: -150 }) : p < .85 ? P("s1", { lean: 5, crouch: 1, hf: [21, 1], hb: [19, 3], ff: [11, 0], fb: [-9, 0], face: "open", open: true, wa: 5 }) : P("s2", { lean: 2, hf: [12, 5], hb: [8, 7], open: true, wa: -30 });
    case "uppercut": return p < .34 ? P("up0", { lean: -2, crouch: 4, hf: [5, 9], hb: [-1, 8], ff: [7, 0], fb: [-8, 0], wa: -100 }) : P("up1", { lean: 3, crouch: 0, hf: [9, -24], hb: [2, 6], ff: [6, -7], fb: [-5, -11], face: "open", wa: -95, head: [1, -1] });
    case "sweep": return p < .34 ? P("sw0", { lean: -1, crouch: 4, hf: [3, 8], hb: [-4, 9], ff: [8, 0], fb: [-9, 0], wa: -60 }) : P("sw1", { lean: -3, crouch: 6, hf: [4, 9], hb: [-8, 9], ff: [28, 3], fb: [-9, 0], face: "open", wa: -40 });
    case "dive": return P("dive", { lean: -3, crouch: 0, hf: [-2, 5], hb: [-5, 3], ff: [16, 5], fb: [11, 3], face: "open", head: [-1, 0], wa: -130 });
    case "rush": return P("rush", { lean: 7, crouch: 3, hf: [20, 4], hb: [-7, 3], ff: [11, -2], fb: [-10, -2], face: "open", wa: 0, head: [1, 1] });
    case "ult": return p < .6 ? P("u0", { lean: -1, hf: [4, -17], hb: [0, -17], ff: [7, 0], fb: [-7, 0], face: "open", wa: -95, open: true }) : P("u1", { lean: 6, crouch: 1, hf: [22, 0], hb: [20, 2], ff: [11, 0], fb: [-9, 0], face: "open", wa: 0, open: true });
    case "block": return P("block", { crouch: 3, lean: -1, bob: 1, hf: [8, -4], hb: [9, -1], ff: [6, 0], fb: [-7, 0], head: [-1, 1], wa: -85 });
    case "parry": return p < .5 ? P("parry0", { crouch: 1, lean: 1, hf: [13, -6], hb: [4, 6], ff: [7, 0], fb: [-7, 0], open: true, face: "open", wa: -60 }) : P("parry1", { lean: 3, hf: [16, -2], hb: [-2, 7], ff: [8, 0], fb: [-7, 0], open: true, wa: -20 });
    case "throw": return p < .35 ? P("throw0", { lean: 4, crouch: 1, hf: [19, 2], hb: [17, 4], ff: [9, 0], fb: [-7, 0], open: true, face: "open", wa: -20 }) : p < .7 ? P("throw1", { lean: -2, crouch: 2, hf: [2, -10], hb: [-2, -8], ff: [6, 0], fb: [-8, 0], open: true, face: "open", wa: -120 }) : P("throw2", { lean: -5, hf: [-9, 2], hb: [-6, 4], ff: [8, 0], fb: [-8, -1], open: true, face: "smile", wa: -170 });
    case "dash": return p < .8 ? P("dash0", { lean: 8, crouch: 4, hf: [5, 10], hb: [-9, 6], ff: [12, -2], fb: [-11, -3], head: [1, 1], wa: 20 }) : P("dash1", { lean: 4, crouch: 3, hf: [8, 8], hb: [-4, 8], ff: [9, 0], fb: [-8, 0], wa: -20 });
    case "hit": return P("hit", { lean: -5, bob: 1, hf: [-1, 11], hb: [-4, 9], ff: [5, 0], fb: [-8, 0], head: [-2, 0], face: "hurt", wa: -130 });
    case "air": return P("air", { lean: -6, hf: [-5, 8], hb: [-7, 6], ff: [-1, -9], fb: [-7, -5], head: [-2, 0], face: "hurt", wa: -150 });
    case "ko": return P("ko", { lean: -8, crouch: 2, face: "ko", hf: [-5, 9], hb: [-7, 10], ff: [1, -3], fb: [-8, 0], head: [-2, 1], wa: 160 });
    case "win": { const f = Math.floor(t * 4) % 2; return P("win" + f, { hf: [9, -22 - f], hb: [4, 8], face: "smile", bob: f, ff: [5, 0], fb: [-6, 0], wa: -90 }); }
    default: { const f = Math.floor(t * 5) % 4, b = [0, 1, 1, 0][f]; return P("idle" + f, { bob: b, crouch: 1, hf: [8, -1 + b], hb: [6, 2 + b], ff: [7, 0], fb: [-7, 0], face: "n", wa: -60 }); }
  }
}

function ik(ax: number, ay: number, tx: number, ty: number, l1: number, l2: number, bend: number): [number, number, number, number] {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || .01;
  const max = l1 + l2 - .05; if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const min = Math.abs(l1 - l2) + .05; if (d < min) d = min;
  const a = Math.atan2(dy, dx), c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), e = a + bend * Math.acos(c);
  return [ax + Math.cos(e) * l1, ay + Math.sin(e) * l1, ax + dx, ay + dy];
}

// ---- costumes ---------------------------------------------------------------------------------------------------------------------
// A costume is a flat description of what the body wears. Featured characters get a hand-written one (keyed by Char.look); the
// generated cast builds one from its outfit number plus its own seed, so the roster stays identical on every load.
export type Prop = "none" | "katana" | "blackKatana" | "cleaver" | "rapier" | "staff" | "orbStaff" | "witchStaff" | "scythe" | "rifle" | "sniper" | "pistol" | "photon" | "blade" | "broad" | "spear" | "kunai" | "wand";
export type HatKind = "none" | "straw" | "cap" | "witch" | "band" | "protector" | "blindfold" | "crown" | "goggles";
export interface Costume {
  top: Ramp; sleeves: 0 | 1 | 2; sleeve: Ramp; // 0 bare arms, 1 short, 2 long
  neck: "none" | "v" | "collar" | "high" | "round" | "hood" | "cravat"; under?: Ramp; open?: boolean; bare?: boolean;
  yoke?: Ramp; // contrasting shoulders/upper chest (Naruto's black top half)
  belt?: Ramp; beltTail?: boolean; buckle?: Ramp; band?: Ramp; // band = wide waist wrap (haramaki, obi, sash)
  legs: Ramp; legStyle: "pants" | "shorts" | "hakama" | "skirt" | "tights" | "capri"; legUnder?: Ramp; cuff?: Ramp;
  boots: Ramp; bootH: number; sole?: Ramp; wraps?: Ramp; toe?: Ramp;
  gloves?: Ramp; gloveLong?: boolean; wrist?: Ramp; cuffs?: Ramp;
  coat?: { r: Ramp; len: number; lining?: Ramp; check?: Ramp; trim?: Ramp; sleeves?: boolean };
  cape?: { r: Ramp; lining?: Ramp; len: number; clasp?: Ramp; collar?: boolean; emblem?: boolean };
  armor?: { r: Ramp; trim: Ramp }; pads?: Ramp; scarf?: Ramp;
  metalArms?: 0 | 1 | 2; gauntlets?: [Ramp, Ramp];
  chest?: "kanji" | "x" | "cross" | "zip" | "chain" | "strap" | "harness" | "buttons" | "trim"; chestR?: Ramp;
  hat: HatKind; hatR?: Ramp; hatR2?: Ramp;
  marks: string[]; // whiskers scar fscar earring earrings3 freckles sclera dot glow geass
  prop: Prop; prop2?: Prop; propR?: Ramp; sheaths?: number; gear?: boolean;
  aura?: RGB; eye?: RGB; ears?: boolean; tail?: Ramp;
}

export interface Look { skin: Ramp; hair: Ramp; c1: Ramp; c2: Ramp; c1d: Ramp; eye: RGB; eyeD: RGB; acc: Ramp; elem: Ramp; steel: Ramp; dark: RGB; cos: Costume }
const looks = new Map<number, Look>();
const rp = (h: number, s: number, l: number) => ramp(h, s, l);
const WHITE = rp(220, .12, .92), BLACK = rp(240, .14, .17), STEEL = rp(215, .12, .7), GOLD = rp(44, .85, .56), BROWN = rp(25, .45, .32), RED = rp(355, .78, .48);

function featuredCostume(look: string, L: Omit<Look, "cos">): Costume | null {
  const base: Costume = { top: L.c1, sleeves: 2, sleeve: L.c1, neck: "none", legs: L.c2, legStyle: "pants", boots: BLACK, bootH: 3, hat: "none", marks: [], prop: "none" };
  const c = (o: Partial<Costume>): Costume => ({ ...base, ...o });
  const gi = rp(26, .95, .55), giBlue = rp(222, .75, .38);
  switch (look) {
    case "goku": return c({ top: gi, sleeves: 0, sleeve: gi, neck: "v", under: giBlue, belt: giBlue, beltTail: true, legs: gi, boots: giBlue, bootH: 6, toe: rp(48, .9, .55), wrist: giBlue, chest: "kanji", chestR: WHITE, marks: [] });
    case "supersaiyangoku": return c({ top: gi, sleeves: 0, sleeve: gi, neck: "v", under: giBlue, belt: giBlue, beltTail: true, legs: gi, boots: giBlue, bootH: 6, toe: rp(48, .9, .55), wrist: giBlue, chest: "kanji", chestR: WHITE, aura: [255, 236, 120], eye: [70, 200, 190], marks: ["fierce"] });
    case "vegeta": { const suit = rp(228, .7, .36); return c({ top: suit, sleeve: suit, legs: suit, neck: "round", armor: { r: rp(48, .25, .9), trim: rp(42, .8, .55) }, pads: rp(42, .8, .55), gloves: WHITE, gloveLong: true, boots: WHITE, bootH: 7, toe: rp(42, .8, .55), marks: ["fierce"] }); }
    case "naruto": { const or = rp(24, .95, .55); return c({ top: or, sleeve: or, yoke: BLACK, neck: "high", legs: or, boots: rp(222, .45, .3), bootH: 2, wraps: WHITE, hat: "protector", hatR: rp(225, .55, .3), marks: ["whiskers"], chest: "zip", chestR: WHITE }); }
    case "sasuke": { const sh = rp(222, .45, .38); return c({ top: sh, sleeves: 1, sleeve: sh, neck: "high", legs: rp(40, .1, .9), legStyle: "shorts", legUnder: L.skin, belt: rp(275, .4, .45), beltTail: true, boots: rp(222, .45, .26), bootH: 2, wraps: WHITE, cuffs: rp(222, .45, .26), hat: "protector", hatR: rp(225, .45, .25), marks: [] }); }
    case "saitama": { const y = rp(50, .95, .58); return c({ top: y, sleeve: y, legs: y, neck: "round", chest: "zip", chestR: rp(50, .9, .42), belt: BLACK, buckle: rp(48, .2, .2), gloves: RED, gloveLong: true, boots: RED, bootH: 7, cape: { r: WHITE, len: 30, clasp: rp(48, .2, .2) }, marks: ["dot"] }); }
    case "genos": return c({ top: rp(225, .15, .2), sleeves: 0, sleeve: STEEL, neck: "round", legs: rp(218, .35, .32), boots: rp(218, .2, .2), metalArms: 2, marks: ["sclera"], eye: [255, 210, 60] });
    case "luffy": { const v = rp(355, .8, .48); return c({ top: v, sleeves: 0, sleeve: v, open: true, under: L.skin, bare: true, neck: "v", band: rp(48, .9, .55), legs: rp(215, .65, .45), legStyle: "capri", cuff: WHITE, legUnder: L.skin, boots: rp(30, .5, .4), bootH: 0, toe: L.skin, hat: "straw", marks: ["scar"] }); }
    case "zoro": return c({ top: rp(60, .12, .9), sleeves: 1, sleeve: rp(60, .12, .9), neck: "round", band: rp(130, .55, .38), legs: rp(160, .3, .2), boots: BLACK, bootH: 6, prop: "katana", sheaths: 2, propR: WHITE, marks: ["earrings3"] });
    case "ichigo": return c({ top: BLACK, sleeve: BLACK, neck: "v", under: WHITE, legs: BLACK, legStyle: "hakama", band: WHITE, boots: WHITE, bootH: 2, sole: rp(40, .4, .5), chest: "strap", chestR: rp(355, .75, .42), prop: "cleaver", marks: ["fierce"] });
    case "gojo": { const u = rp(232, .35, .2); return c({ top: u, sleeve: u, neck: "high", legs: u, boots: BLACK, bootH: 2, chest: "buttons", chestR: rp(232, .3, .32), hat: "blindfold", hatR: rp(240, .1, .1), marks: [] }); }
    case "itadori": { const u = rp(228, .35, .2); return c({ top: u, sleeve: u, neck: "hood", under: rp(355, .7, .45), legs: u, boots: rp(355, .7, .45), bootH: 1, sole: WHITE, chest: "buttons", chestR: GOLD, marks: ["scarlines"] }); }
    case "deku": { const g = rp(165, .55, .32); return c({ top: g, sleeve: g, neck: "high", legs: g, belt: rp(210, .1, .55), buckle: rp(210, .1, .72), gloves: WHITE, gloveLong: true, boots: rp(355, .8, .5), bootH: 6, sole: WHITE, chest: "trim", chestR: rp(160, .3, .15), marks: ["freckles"] }); }
    case "bakugo": return c({ top: rp(225, .1, .16), sleeves: 0, sleeve: L.skin, neck: "v", under: L.skin, chest: "x", chestR: rp(28, .95, .52), legs: rp(225, .1, .16), belt: rp(28, .9, .5), boots: rp(225, .1, .16), bootH: 6, toe: rp(28, .9, .5), gauntlets: [rp(105, .3, .38), rp(28, .9, .52)], marks: ["fierce"] });
    case "tanjiro": return c({ top: rp(225, .2, .16), sleeve: rp(225, .2, .16), neck: "collar", legs: rp(225, .2, .16), legStyle: "hakama", band: WHITE, boots: rp(40, .3, .6), bootH: 0, wraps: WHITE, coat: { r: rp(160, .55, .34), len: 10, check: rp(230, .2, .12), sleeves: true }, prop: "blackKatana", sheaths: 1, propR: rp(355, .6, .3), marks: ["fscar", "earring"] });
    case "levi": return c({ top: WHITE, sleeve: rp(30, .35, .45), neck: "cravat", under: WHITE, coat: { r: rp(30, .35, .45), len: 0, sleeves: true }, legs: rp(40, .15, .88), boots: rp(22, .5, .28), bootH: 8, chest: "harness", chestR: rp(25, .3, .25), cape: { r: rp(140, .4, .3), len: 26, collar: true, emblem: true }, gear: true, prop: "blade", prop2: "blade", marks: [] });
    case "kirito": return c({ top: BLACK, sleeve: BLACK, neck: "collar", legs: BLACK, boots: BLACK, bootH: 7, coat: { r: rp(235, .12, .14), len: 20, trim: rp(220, .1, .4), sleeves: true }, belt: rp(220, .1, .3), prop: "blackKatana", propR: rp(235, .1, .2), marks: [] });
    case "kiritoggo": return c({ top: rp(230, .15, .17), sleeve: rp(230, .15, .17), neck: "high", legs: rp(230, .15, .17), boots: BLACK, bootH: 7, belt: rp(220, .1, .32), chest: "harness", chestR: rp(220, .1, .32), coat: { r: rp(230, .15, .13), len: 16, sleeves: true }, prop: "photon", prop2: "pistol", marks: [] });
    case "asuna": return c({ top: WHITE, sleeve: WHITE, neck: "collar", chest: "cross", chestR: rp(355, .75, .48), legs: WHITE, legStyle: "skirt", cuff: rp(355, .75, .48), legUnder: L.skin, boots: WHITE, bootH: 8, toe: rp(355, .75, .48), belt: rp(355, .75, .48), prop: "rapier", marks: [] });
    case "sinon": return c({ top: rp(185, .25, .3), sleeve: rp(185, .25, .3), neck: "round", scarf: rp(40, .25, .78), legs: rp(185, .2, .2), legStyle: "shorts", legUnder: rp(230, .15, .14), boots: rp(30, .2, .3), bootH: 6, gloves: rp(30, .2, .25), belt: rp(30, .3, .35), prop: "sniper", ears: true, marks: [] });
    case "anosvoldigoad": return c({ top: rp(262, .3, .16), sleeve: rp(262, .3, .16), neck: "high", legs: rp(262, .3, .16), boots: BLACK, bootH: 7, coat: { r: rp(262, .32, .17), len: 26, lining: rp(355, .7, .38), trim: GOLD, sleeves: true }, chest: "trim", chestR: GOLD, marks: ["glow"], eye: [235, 40, 60] });
    case "jotaro": return c({ top: rp(228, .25, .17), sleeve: rp(228, .25, .17), neck: "high", under: rp(150, .25, .25), legs: rp(228, .25, .17), boots: rp(20, .4, .25), bootH: 1, belt: GOLD, coat: { r: rp(228, .25, .18), len: 24, sleeves: true }, chest: "chain", chestR: GOLD, hat: "cap", hatR: rp(228, .25, .17), hatR2: GOLD, marks: [] });
    case "edward": return c({ top: BLACK, sleeve: rp(355, .7, .42), neck: "collar", legs: BLACK, boots: BLACK, bootH: 6, gloves: WHITE, coat: { r: rp(355, .72, .44), len: 18, lining: BLACK, sleeves: true }, belt: rp(240, .1, .3), marks: [] });
    case "killua": return c({ top: rp(40, .15, .92), sleeve: rp(265, .3, .42), neck: "round", legs: rp(215, .25, .45), legStyle: "shorts", legUnder: L.skin, boots: rp(265, .3, .42), bootH: 2, sole: WHITE, marks: [] });
    case "megumin": return c({ top: rp(355, .7, .42), sleeve: rp(355, .7, .42), neck: "round", under: BLACK, legs: rp(355, .7, .4), legStyle: "skirt", legUnder: rp(240, .1, .14), boots: rp(25, .5, .3), bootH: 7, belt: rp(30, .5, .3), cape: { r: rp(240, .15, .14), lining: rp(355, .6, .35), len: 24, clasp: GOLD }, hat: "witch", hatR: rp(240, .15, .16), hatR2: rp(28, .8, .52), prop: "witchStaff", marks: [] });
    case "rimuru": return c({ top: rp(40, .15, .9), sleeve: rp(240, .12, .17), neck: "collar", legs: rp(240, .12, .18), boots: BLACK, bootH: 6, coat: { r: rp(240, .14, .16), len: 22, lining: rp(200, .5, .55), trim: rp(200, .55, .6), sleeves: true }, belt: rp(240, .1, .3), prop: "katana", propR: rp(240, .1, .2), marks: [] });
    case "lelouch": return c({ top: rp(260, .15, .15), sleeve: rp(260, .15, .15), neck: "high", legs: rp(260, .15, .15), boots: BLACK, bootH: 7, chest: "trim", chestR: GOLD, cape: { r: rp(275, .5, .3), lining: rp(48, .7, .55), len: 30, collar: true }, marks: ["geass"] });
    case "eren": return c({ top: WHITE, sleeve: rp(32, .4, .48), neck: "collar", coat: { r: rp(32, .4, .48), len: 0, sleeves: true }, legs: rp(40, .15, .88), boots: rp(22, .5, .28), bootH: 8, chest: "harness", chestR: rp(25, .3, .25), cape: { r: rp(140, .4, .32), len: 24, collar: true, emblem: true }, gear: true, marks: ["fierce"] });
    case "yusuke": { const g = rp(140, .55, .32); return c({ top: g, sleeve: g, neck: "high", legs: g, boots: rp(25, .45, .25), bootH: 1, chest: "buttons", chestR: GOLD, marks: [] }); }
  }
  return null;
}

/** Generated fighters: the outfit number picks the base silhouette, the seed picks the variations. */
function genericCostume(ch: Char, L: Omit<Look, "cos">): Costume {
  const r = mulberry(ch.seed ^ 0x5bd1e995), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)], chance = (p: number) => r() < p;
  const c1 = L.c1, c2 = L.c2, acc = L.acc, dk = ramp(ch.c2[0], ch.c2[1] * .5, .16), lt = ramp(ch.c1[0], ch.c1[1] * .25, .88);
  const byArch: Record<string, number[]> = { ki: [0, 6, 5], ninja: [1, 1, 8], sword: [7, 4, 3], mage: [9, 4, 10], brawler: [5, 0, 8], speed: [8, 10, 2], dark: [4, 9, 6], light: [3, 6, 10], gun: [11, 8, 4] };
  const kind = chance(.55) ? pick(byArch[ch.arch]) : ch.outfit;
  const boots = pick([dk, c2, L.c1d, BROWN, BLACK]);
  const cos: Costume = { top: c1, sleeves: pick([0, 1, 2, 2]) as 0 | 1 | 2, sleeve: c1, neck: pick(["round", "collar", "v"]), legs: c2, legStyle: "pants", boots, bootH: pick([1, 3, 6, 7]), hat: "none", marks: [], prop: "none" };
  switch (kind) {
    case 0: Object.assign(cos, { neck: "v", under: pick([c2, dk, L.skin]), belt: c2, beltTail: true, legs: c1, wrist: chance(.6) ? c2 : undefined, sleeves: pick([0, 1]), chest: chance(.4) ? "kanji" : undefined, chestR: lt }); break;
    case 1: Object.assign(cos, { top: dk, sleeve: c2, sleeves: 2, neck: "high", scarf: c1, legs: dk, wraps: chance(.6) ? lt : undefined, bootH: 2, band: c1, gloves: chance(.5) ? c2 : undefined }); break;
    case 2: Object.assign(cos, { neck: "collar", chest: "buttons", chestR: acc, legs: dk, sleeves: 2, belt: chance(.5) ? BLACK : undefined, cuffs: chance(.5) ? lt : undefined }); break;
    case 3: Object.assign(cos, { top: c2, sleeve: c2, armor: { r: STEEL, trim: c1 }, pads: STEEL, gloves: STEEL, boots: STEEL, bootH: 7, legs: dk, cape: chance(.5) ? { r: c1, len: 26, lining: dk } : undefined, neck: "round" }); break;
    case 4: Object.assign(cos, { top: dk, sleeve: c1, neck: "high", coat: { r: c1, len: 14 + Math.floor(r() * 12), lining: c2, trim: chance(.5) ? acc : undefined, sleeves: true }, legs: dk, belt: c2, bootH: 7 }); break;
    case 5: Object.assign(cos, { top: c1, sleeves: 0, sleeve: L.skin, neck: pick(["round", "v"]), under: L.skin, legs: c2, legStyle: chance(.5) ? "shorts" : "pants", legUnder: L.skin, wrist: lt, gloves: chance(.4) ? c2 : undefined, belt: chance(.5) ? acc : undefined, bootH: 3 }); break;
    case 6: Object.assign(cos, { top: c1, sleeve: c1, sleeves: 2, neck: "round", legs: c1, gloves: c2, gloveLong: true, boots: c2, bootH: 7, belt: acc, cape: { r: c2, len: 28, lining: dk, clasp: acc }, chest: chance(.6) ? "x" : "trim", chestR: c2 }); break;
    case 7: Object.assign(cos, { top: lt, sleeve: lt, neck: "v", under: dk, legs: c2, legStyle: "hakama", band: c1, boots: lt, bootH: 0, wraps: chance(.5) ? lt : undefined, coat: chance(.5) ? { r: c1, len: 8, sleeves: true, check: chance(.3) ? dk : undefined } : undefined }); break;
    case 8: Object.assign(cos, { top: c1, sleeve: c1, sleeves: pick([1, 2]), neck: "hood", under: c2, legs: pick([dk, c2]), legStyle: pick(["pants", "shorts", "capri"]), legUnder: L.skin, boots: pick([lt, c2]), bootH: 1, sole: WHITE, chest: chance(.5) ? "zip" : undefined, chestR: lt }); break;
    case 9: Object.assign(cos, { top: c1, sleeve: c1, neck: "high", coat: { r: c1, len: 26, lining: c2, trim: acc, sleeves: true }, legs: dk, belt: acc, chest: "trim", chestR: acc, bootH: 3 }); break;
    case 10: Object.assign(cos, { top: c1, sleeve: chance(.5) ? lt : c1, neck: "collar", legs: c2, legStyle: "skirt", cuff: lt, legUnder: pick([L.skin, dk]), belt: acc, bootH: 7, chest: "cross", chestR: c2 }); break;
    default: Object.assign(cos, { top: dk, sleeve: c1, neck: "collar", chest: "harness", chestR: BROWN, legs: c2, gloves: dk, belt: BROWN, bootH: 7, scarf: chance(.4) ? c1 : undefined }); break;
  }
  if (cos.legStyle === "shorts" || cos.legStyle === "skirt" || cos.legStyle === "capri") cos.legUnder = cos.legUnder || L.skin;
  if (!cos.cape && !cos.coat && chance(.12)) cos.cape = { r: c2, len: 22 + Math.floor(r() * 8), lining: dk };
  if (!cos.scarf && chance(.12)) cos.scarf = acc;
  if (chance(.15)) cos.marks.push(pick(["scar", "fscar", "whiskers", "freckles", "earring"]));
  if (chance(.25)) cos.marks.push("fierce");
  const props: Record<string, Prop[]> = { sword: ["katana", "katana", "broad", "blackKatana", "rapier"], mage: ["orbStaff", "staff", "wand"], dark: ["scythe", "scythe", "spear"], gun: ["pistol", "pistol", "rifle"], ninja: ["kunai", "none"], light: ["none", "spear", "none"], ki: ["none"], brawler: ["none"], speed: ["none", "kunai", "none"] };
  cos.prop = pick(props[ch.arch] || ["none"]);
  if (cos.prop === "katana" && chance(.4)) cos.sheaths = 1;
  cos.propR = pick([c2, dk, BROWN]);
  // the old accessory numbers still mean what they meant
  if (ch.acc === 1) { cos.hat = "band"; cos.hatR = acc; }
  if (ch.acc === 6) cos.marks.push("scar");
  return cos;
}

export function lookOf(ch: Char): Look {
  let l = looks.get(ch.id);
  if (l) return l;
  const sk = SKINS[ch.skin];
  const base = {
    skin: ramp(sk[0], sk[1], sk[2]), hair: ramp(ch.hairHue, ch.hairSat, ch.hairL), c1: ramp(...ch.c1), c2: ramp(...ch.c2), c1d: ramp(ch.c1[0], ch.c1[1] * .8, ch.c1[2] * .55),
    eye: hsl(ch.eyeHue, .75, .55), eyeD: hsl(ch.eyeHue, .8, .3), acc: ramp((ch.c2[0] + 40) % 360, .7, .55), elem: ramp(ch.elem.hue, ch.elem.sat, .55), steel: STEEL, dark: [26, 20, 38] as RGB,
  };
  const cos = (ch.look && featuredCostume(ch.look, base)) || genericCostume(ch, base);
  if (cos.eye) { base.eye = cos.eye; base.eyeD = mix(cos.eye, [20, 10, 40], .55); }
  l = { ...base, cos };
  looks.set(ch.id, l);
  return l;
}

// ---- hair -----------------------------------------------------------------------------------------------------------------------
// Coordinates are around the skull centre (u, v). F is drawn over the head, B behind the whole body (long hair, tails, braids),
// U is an undercut shaved region painted in a darkened hair tone.
// 0-11 are the generic shapes the generated cast picks from (11 is a hood, 12 bald); 13+ are signature shapes for featured fighters.
export const HAIR_STYLES = 32;
const HK = 1.12; // hair and hats were laid out for a smaller skull; everything around the head scales by this
/** A Mask whose primitives are scaled by k around (u, v), so head-relative shapes can be authored once. */
class HeadMask {
  constructor(public m: Mask, private u: number, private v: number, private k: number) {}
  private X = (x: number) => this.u + (x - this.u) * this.k;
  private Y = (y: number) => this.v + (y - this.v) * this.k;
  ellipse(x: number, y: number, rx: number, ry: number) { this.m.ellipse(this.X(x), this.Y(y), rx * this.k, ry * this.k); return this; }
  rect(x0: number, y0: number, x1: number, y1: number) { this.m.rect(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1)); return this; }
  tri(a: number, b: number, c: number, d: number, e: number, f: number) { this.m.tri(this.X(a), this.Y(b), this.X(c), this.Y(d), this.X(e), this.Y(f)); return this; }
  spike(bx: number, by: number, tx: number, ty: number, w: number) { this.m.spike(this.X(bx), this.Y(by), this.X(tx), this.Y(ty), w * this.k); return this; }
  cap(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) { this.m.cap(this.X(x0), this.Y(y0), r0 * this.k, this.X(x1), this.Y(y1), r1 * this.k); return this; }
  line(x0: number, y0: number, x1: number, y1: number, r: number) { this.m.line(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), r * this.k); return this; }
  poly(p: number[]) { this.m.poly(p.map((n, i) => (i & 1 ? this.Y(n) : this.X(n)))); return this; }
  clipBelow(y: number) { this.m.clipBelow(this.Y(y)); return this; }
}
function buildHair(style: number, u: number, v: number, w: number, h: number) {
  const Fm = new Mask(w, h), Bm = new Mask(w, h), Um = new Mask(w, h);
  const F = new HeadMask(Fm, u, v, HK), B = new HeadMask(Bm, u, v, HK), U = new HeadMask(Um, u, v, HK), strands: Mask[] = [];
  const top = v - 5.5; // skull top
  const cap = (rx = 6.4, ry = 6.2) => { F.ellipse(u - .3, v - 1.1, rx, ry).clipBelow(v - 2.6); F.ellipse(u - 3.1, v + .2, 3.4, 5.3); };
  const bangs = (k = 0) => { F.spike(u + .6, v - 4.2, u + 1, v - 1.4 + k, 1.7); F.spike(u + 3.6, v - 4.2, u + 5, v - 1.2 + k, 1.8); F.spike(u - 1.8, v - 4.2, u - 2, v - .8 + k, 1.6); };
  // every spike is also kept on its own so the head can draw a seam where it overlaps its neighbours (strand definition)
  const S = (bx: number, by: number, tx: number, ty: number, wd: number) => { F.spike(u + bx, v + by, u + tx, v + ty, wd); const s = new HeadMask(new Mask(w, h), u, v, HK); s.spike(u + bx, v + by, u + tx, v + ty, wd); strands.push(s.m); };
  switch (style) {
    case 0: cap(); bangs(); S(-1, -5, -3, -15, 2.7); S(2, -5, 4.5, -13, 2.4); S(-4, -3, -11, -10, 2.7); S(-4.5, 0, -12.5, -1, 2.5); S(-4, 3, -9.5, 6.5, 2.1); S(4.5, -4, 9, -6.5, 1.8); break;
    case 1: cap(); bangs(); B.poly([u - 6.4, v - 3, u - 1, v - 2, u + .5, v + 8, u - .5, v + 17, u - 8, v + 17, u - 7.4, v + 4]); F.poly([u - 1.8, v - 2.5, u + .2, v - 2.5, u + .5, v + 7, u - 1.4, v + 8]); break;
    case 2: cap(); bangs(); B.cap(u - 5, v - 4, 2.4, u - 12, v + 6, 1.5); B.cap(u - 12, v + 6, 1.6, u - 12.5, v + 12, .6); F.ellipse(u - 5.2, v - 4.2, 1.8, 1.8); break;
    case 3: cap(); bangs(.6); F.ellipse(u - 3, v + 2, 3.8, 5.6); F.poly([u - 1.8, v - 3, u + .4, v - 3, u + .4, v + 5, u - 1.6, v + 5.6]); break;
    case 4: F.ellipse(u - .6, v - 1.6, 6, 4.8).clipBelow(v - 2.4); F.ellipse(u - 3.3, v - .4, 3, 4); S(0, -5, -1, -9, 2); S(3, -4.8, 4, -8, 1.6); S(-3, -4.5, -6, -8, 1.8); break;
    case 5: cap(); bangs(); B.cap(u - 4.8, v - 4, 2.2, u - 10, v + 11, 2.5); B.cap(u + 2.5, v - 5.6, 1.6, u - 4, v + 13, 1.8); F.ellipse(u - 4.8, v - 4.4, 1.6, 1.6); break;
    case 6: F.ellipse(u - 1, v - 2.6, 8.4, 7.4).clipBelow(v + .6); F.ellipse(u - 4.5, v + 1.5, 4.2, 5); F.spike(u + 3, v - 3, u + 5, v - .6, 1.6); break;
    case 7: cap(); S(1, -5, 6.5, .2, 2.4); S(-2, -4.5, 1.6, .6, 2); S(3.5, -5, 7.5, -3.5, 1.8); S(-4, -3, -11, -5, 2.4); S(-4, 1, -10, 3.5, 2.2); S(-3, -5.5, -7, -10, 2.1); break;
    case 8: cap(); bangs(); S(-4, -4, -15, -8, 3); S(-4.5, 0, -16, 1, 3); S(-4, 3, -13, 9, 2.6); S(-1, -5.5, -3, -13, 2.4); S(2.5, -5, 5, -11, 2); break;
    case 9: cap(); bangs(); F.ellipse(u - 3.6, v - 7.6, 2.9, 2.7); F.ellipse(u + 2.4, v - 8, 2.6, 2.4); break;
    case 10: cap(); bangs(); S(-1, -5, -2, -11.5, 2.3); S(2, -5, 4.6, -10.5, 2.1); S(-4, -3.5, -9.5, -8.5, 2.3); S(-5, 0, -10.5, .5, 2.1); S(-4, 3, -8, 6, 1.8); S(4.6, -4, 8.6, -5.4, 1.6); break;
    case 11: B.ellipse(u - .6, v + .4, 7.6, 7.6); F.ellipse(u - .3, v - 1.3, 7, 6.6).clipBelow(v - 2.6); F.ellipse(u - 3.6, v + 1, 4.2, 6.2); break; // hood (drawn in costume colour)
    case 12: break; // bald
    case 13: // goku: palm-frond spikes, three bangs over the forehead
      cap(); S(1, -4.5, 3.4, -.6, 1.9); S(3.6, -4.5, 6.8, -1.6, 1.7); S(-1.2, -4.5, -.6, -.8, 1.7);
      S(0, -5, 1.5, -15, 2.8); S(3, -4.5, 9, -11, 2.4); S(-3, -4.5, -8.5, -14, 3); S(-4.5, -2, -14.5, -7, 3.1); S(-4.5, 1.5, -13.5, 2.5, 2.7); S(-3.5, 4, -9.5, 9, 2.2); break;
    case 14: // super saiyan: everything up
      cap(); S(2, -4.5, 3.6, -.4, 1.5); S(-.6, -4.5, -.8, -1.2, 1.5);
      S(-1, -5, -1.5, -18, 3.1); S(2.5, -4.5, 6.5, -16, 2.7); S(-3.5, -4, -9.5, -16, 2.9); S(-4.6, -1, -13.5, -11, 2.7); S(-4.6, 2.2, -12.5, 1, 2.3); S(4.6, -3.5, 10, -9.5, 1.9); break;
    case 15: // vegeta: deep widow's peak, hair standing straight up in a fanned flame
      F.ellipse(u - .8, v - 2.2, 6.2, 5.2).clipBelow(v - 2.4); F.ellipse(u - 3.8, v - .5, 2.8, 4.2);
      F.poly([u + 6.2, v - 4, u + 4.2, v - 4.6, u + 2.4, v - 1.4, u + .8, v - 4.6, u - 4, v - 4.8, u - 3, v - 8, u + 5, v - 8]);
      S(-5.5, -2, -11.5, -11, 2.6); S(-3.5, -5, -7, -17, 2.6); S(-1, -5.5, -1.5, -19.5, 2.6); S(1.6, -5.5, 4, -17.5, 2.5); S(4, -4.5, 8.6, -13.5, 2.3); S(5, -4, 9.6, -8, 1.8); break;
    case 16: // sasuke: long face-framing bangs, spikes flaring back
      cap(); S(3.5, -4.5, 5.4, 1.2, 1.7); S(1, -4.5, 1.6, -.6, 1.5); F.poly([u - 1.8, v - 3, u + .4, v - 3, u + .6, v + 6, u - 1, v + 7.4]);
      S(-4, -4, -12.5, -10.5, 3); S(-5, -1, -13.5, -4, 2.7); S(-4, 1.5, -11, 1.5, 2.3); break;
    case 17: // levi: centre-parted curtain on top, shaved sides
      F.ellipse(u - .2, v - 1.6, 6.3, 5.6).clipBelow(v - 2.4); S(2.2, -4, 4.8, .4, 1.9); S(-.4, -4, -.8, -.4, 1.5); S(4.6, -3.8, 6.2, -1, 1.3);
      U.ellipse(u - 3.2, v + 1.2, 2.8, 3.8); break;
    case 18: // edward: parted bangs, antenna, long braid
      cap(); S(1.6, -4.5, 4.3, 1.6, 1.7); S(-1.4, -4.5, -1.8, 1.6, 1.5); S(4, -4, 6, -1, 1.2);
      F.cap(u + .6, v - 6, .9, u + 2.2, v - 10, .6); F.cap(u + 2.2, v - 10, .6, u + 3.6, v - 9.5, .5);
      B.cap(u - 5.2, v + 1.5, 2, u - 8.5, v + 13, 1.3); B.ellipse(u - 8.6, v + 14, 1.2, 1.4); break;
    case 19: // yusuke: pompadour, slicked back
      F.ellipse(u - .6, v - 2.6, 6.4, 5).clipBelow(v - 2.4); F.ellipse(u + 3.6, v - 5.6, 4.4, 3.2); F.ellipse(u + 6.4, v - 5, 2.2, 2); F.ellipse(u - 3.2, v - .2, 3.3, 4.4); F.spike(u - 4, v + 2, u - 7.5, v + 4.5, 1.6); break;
    case 20: // deku: round curly tufts
      cap(6.2, 6); for (const [x, y, r] of [[-4, -6.4, 2.5], [-1, -7.6, 2.6], [2.4, -7.2, 2.5], [5, -4.8, 2.2], [-6.2, -3, 2.3], [-6.6, 1, 2.2], [-5, 4.2, 2], [3.4, -2.6, 1.8], [1, -2.8, 1.6], [-1.4, -2.6, 1.6], [6, -2, 1.5]] as const) F.ellipse(u + x, v + y, r, r * 1.05); break;
    case 21: // sinon: short with two front side-tails
      cap(); bangs(.4); F.ellipse(u - 3, v + 1.5, 3.6, 5); F.cap(u - 1, v - 1.5, 1.4, u - .8, v + 7.5, 1.1); F.cap(u + 5.1, v - 1.5, 1, u + 5.5, v + 6.5, .9); break;
    case 22: // bakugo: explosive spikes all round
      cap(6.6, 6.2); for (let k = 0; k < 11; k++) { const a = -Math.PI * (.08 + k * .1), r0 = 4.6, r1 = 9 + (k % 2) * 2.4; S(Math.cos(a) * r0 - .4, Math.sin(a) * r0 - 1, Math.cos(a) * r1 - .8, Math.sin(a) * r1 - 1.4, 1.9); }
      S(-4.5, 2, -10, 4.5, 2); S(1.4, -4.5, 2.2, -.6, 1.5); S(3.8, -4.5, 5.6, -1, 1.5); break;
    case 23: // killua: big soft white spikes
      cap(7, 6.6); S(1, -4.6, 2, -.6, 1.7); S(3.6, -4.6, 5.6, -1, 1.7); S(-1.6, -4.6, -1.8, -.4, 1.6);
      S(-1, -6, -2.5, -13, 3); S(2.5, -5.5, 6, -11.5, 2.7); S(-4.5, -4, -11, -9.5, 3); S(-5.5, 0, -12, .5, 2.8); S(-4.5, 3.5, -9.5, 7, 2.3); S(5, -3.5, 9.5, -5, 2); break;
    case 24: // gojo: tall messy white, bangs over the blindfold
      cap(); S(2, -4, 3.2, .6, 1.5); S(-.4, -4, -.8, .2, 1.4); S(4, -4, 5.6, -.4, 1.3);
      S(-1, -5, -1, -13, 2.5); S(2, -5, 4.5, -12, 2.3); S(-4, -4, -7.5, -11, 2.5); S(-5, -1, -10.5, -4.5, 2.3); S(4.5, -4, 8, -8.5, 1.9); break;
    case 25: // naruto: lots of medium spikes, spiky fringe
      cap(); S(1, -4, 1.6, .4, 1.7); S(3.6, -4, 5.8, -.4, 1.7); S(-1.5, -4, -2.6, .6, 1.6);
      S(-1, -5, -2, -12.5, 2.4); S(2.5, -5, 5.5, -11.5, 2.3); S(-4, -4, -10.5, -9.5, 2.5); S(-5, -1, -12.5, -2, 2.4); S(-4, 2.5, -10.5, 5.5, 2.1); S(4.6, -3.5, 9.4, -6.4, 1.9); break;
    case 26: // long flowing with full bangs and a front lock
      cap(6.6, 6.3); bangs(.4); B.poly([u - 6.6, v - 3, u - 1, v - 2.5, u + .8, v + 8, u, v + 21, u - 9.5, v + 20, u - 8.4, v + 5]); F.poly([u - 2, v - 2.5, u + .2, v - 2.5, u + 1, v + 9, u - 1, v + 11]); break;
    case 27: // eren: medium shaggy, nape length
      cap(); bangs(.4); F.ellipse(u - 3.4, v + 1.6, 3.8, 5.6); S(-4.6, -1, -10, 2, 2.4); S(-4, 2.5, -8.5, 7.5, 2.2); S(4.6, -3.2, 6.4, 1.4, 1.2); break;
    case 28: // itadori: short fringe swept up and forward, dark undercut
      F.ellipse(u - .3, v - 1.6, 6.2, 5.6).clipBelow(v - 2.8); S(1, -5, 5, -9.5, 2.2); S(3.5, -4.5, 8, -7, 1.8); S(-1.5, -5.5, 1, -10, 2.2); S(-4, -4.5, -4.5, -8.5, 2); S(-5, -2, -8.5, -4, 1.6); U.ellipse(u - 3.2, v + 1, 2.8, 3.8); break;
    case 29: // jotaro: merges with the cap, spikes out the back
      cap(); bangs(); S(-4, -1, -11.5, 1, 2.7); S(-4, 2.5, -10, 6.5, 2.2); S(-3, -4.5, -10, -3, 2.4); break;
    case 30: // ichigo: wild orange spikes in every direction
      cap(); S(1.2, -4.5, 2.4, .4, 1.6); S(3.8, -4.4, 6.4, -.2, 1.6); S(-1.4, -4.5, -1.8, .6, 1.5);
      S(0, -5, 1, -12, 2.5); S(3, -4.5, 8.4, -8.4, 2.1); S(-3.4, -4.5, -8, -12, 2.6); S(-5, -1.5, -13.5, -4.5, 2.6); S(-4, 2, -11.5, 5.5, 2.3); break;
    case 31: // tanjiro: messy, slightly longer at the nape
      cap(); bangs(.5); S(-1, -5, -2.4, -10, 2.2); S(2.4, -5, 5, -9, 2); S(-4, -3.5, -9.5, -7, 2.3); S(-5, 0, -10.5, 1.5, 2.2); S(-4, 3, -8.5, 7.4, 2); S(4.6, -4, 7.8, -4.8, 1.5); break;
    default: cap(); bangs(); break;
  }
  return { F: Fm, B: Bm, U: Um, strands };
}

// ---- head -----------------------------------------------------------------------------------------------------------------------
const solids = new Map<string, Ramp>();
/** A ramp where every tone is the same colour, for single-pixel details that must not be shaded. */
function solid(c: RGB): Ramp { const k = c.join(","); let r = solids.get(k); if (!r) { r = { o: c, s: c, d: c, b: c, l: c, h: c }; solids.set(k, r); } return r; }
const INK: RGB = [28, 18, 40], SCLERA: RGB = [250, 246, 242], HI: RGB = [255, 255, 255], MOUTH: RGB = [120, 34, 52], TONGUE: RGB = [214, 92, 104];

function hairOf(ch: Char, L: Look) { return ch.hairStyle === 11 ? (L.cos.top === L.c1 ? L.c2 : L.c1) : L.hair; }

function drawHead(sp: Sprite, ch: Char, L: Look, cxf: number, cyf: number, face: Pose["face"]) {
  const W = sp.w, H = sp.h, cx = Math.round(cxf), cy = Math.round(cyf), u = cx + .5, v = cy + .5, C = L.cos;
  const { F, U, strands } = buildHair(ch.hairStyle, u, v, W, H), hr = hairOf(ch, L), sk = L.skin;
  // skull plus a 3/4 jaw: the chin sits forward (right) of centre and the cheek line runs back to the ear
  const head = new Mask(W, H).ellipse(u, v - .2, 6.3, 6.1).poly([u - 5.2, v + .6, u + 6.5, v, u + 6.1, v + 3.6, u + 3.8, v + 7.2, u + 1.2, v + 7.4, u - 3, v + 5]);
  sp.fill(head, sk);
  if (U.any()) sp.fill(U.and(head), ramp(ch.hairHue, ch.hairSat * .5, ch.hairL * .55), { decal: true });
  const ear = ch.hairStyle !== 11;
  const K = solid(INK), d = (x: number, y: number, c: RGB | Ramp, t = 2) => sp.dot(cx + x, cy + y, Array.isArray(c) ? solid(c as RGB) : (c as Ramp), t);
  const onSkin = (x: number, y: number) => sp.rampAt(cx + x, cy + y) === sk;
  const skinDot = (x: number, y: number, c: RGB | Ramp, t = 2) => { if (onSkin(x, y)) d(x, y, c, t); };
  // eyes: the near eye is 3 wide with sclera on its outer side and a tall iris; the far eye is 2 wide against the cheek
  const marks = C.marks, e = L.eye, eD = L.eyeD, eL = mix(e, [255, 255, 255], .35), black = marks.includes("sclera"), sc = black ? INK : SCLERA;
  const fierce = marks.includes("fierce") || face === "open";
  if (face === "hurt") { d(0, -1, K); d(1, 0, K); d(2, 1, K); d(1, 1, K); d(0, 2, K); d(5, -1, K); d(4, 0, K); d(4, 1, K); d(5, 2, K); }
  else if (face === "ko") { d(0, -1, K); d(2, -1, K); d(1, 0, K); d(0, 1, K); d(2, 1, K); d(4, -1, K); d(5, 0, K); d(4, 1, K); }
  else if (face === "smile") { d(0, 1, K); d(1, 0, K); d(2, 0, K); d(3, 1, K); d(4, 1, K); d(5, 0, K); }
  else if (marks.includes("dot")) { d(1, 1, K); d(5, 1, K); d(1, 0, sk, 1); d(5, 0, sk, 1); }
  else {
    for (let x = -1; x <= 2; x++) d(x, -1, K); d(4, -1, K); d(5, -1, K);
    d(0, 0, sc); d(0, 1, sc); d(0, 2, black ? INK : sk, black ? 2 : 1);
    d(1, 0, eD); d(2, 0, eD); d(1, 1, e); d(2, 1, e); d(1, 2, eL); d(2, 2, e); d(1, 0, HI);
    d(4, 0, eD); d(5, 0, eD); d(4, 1, e); d(5, 1, eL); d(4, 0, HI);
    if (marks.includes("glow")) { d(2, 1, eL); d(5, 1, mix(eL, [255, 255, 255], .5)); }
    if (marks.includes("geass")) { d(1, 1, [230, 40, 90]); d(2, 1, [255, 90, 140]); d(1, 2, [255, 140, 170]); }
  }
  // brows (only where skin shows; bangs often cover them)
  const bc = solid(mix(hr.d, INK, .5));
  if (face === "hurt") { skinDot(0, -2, bc); skinDot(1, -3, bc); skinDot(2, -3, bc); skinDot(5, -3, bc); skinDot(4, -3, bc); }
  else if (marks.includes("dot")) { skinDot(0, -2, bc); skinDot(1, -2, bc); skinDot(5, -2, bc); }
  else if (face !== "ko") { skinDot(-1, -3, bc); skinDot(0, -3, bc); skinDot(1, -3, bc); skinDot(2, fierce ? -2 : -3, bc); skinDot(4, fierce ? -2 : -3, bc); skinDot(5, -3, bc); }
  // nose, mouth, a blush of shadow under the cheekbone
  d(5, 3, sk, 0); d(6, 3, sk, 1);
  if (face === "open" || face === "hurt") { d(3, 5, MOUTH); d(4, 5, MOUTH); d(3, 6, TONGUE); d(4, 6, MOUTH); if (face === "hurt") { d(3, 5, HI); d(4, 5, HI); } }
  else if (face === "ko") { d(3, 5, MOUTH); d(4, 6, MOUTH); }
  else if (face === "smile") { d(2, 5, MOUTH); d(3, 6, MOUTH); d(4, 6, MOUTH); d(5, 5, MOUTH); d(3, 5, HI); d(4, 5, HI); }
  else { d(3, 5, sk, 0); d(4, 5, MOUTH); }
  if (ear) { sp.fill(new Mask(W, H).ellipse(u - 2.6, v + 1.6, 1.4, 2.1), sk); d(-3, 2, sk, 0); }
  // face marks
  if (marks.includes("whiskers")) { for (const [x, y] of [[-1, 3], [0, 3], [-1, 4], [0, 5], [5, 4]]) skinDot(x, y, sk, 0); }
  if (marks.includes("scar")) { skinDot(1, 3, [170, 60, 60]); skinDot(2, 3, [170, 60, 60]); skinDot(1, 4, [210, 120, 110]); }
  if (marks.includes("scarlines")) { skinDot(3, 3, sk, 0); skinDot(3, 4, sk, 0); }
  if (marks.includes("freckles")) { skinDot(0, 4, [196, 118, 90]); skinDot(2, 4, [196, 118, 90]); skinDot(5, 4, [196, 118, 90]); }
  // hair over the head
  if (ch.hairStyle === 11) sp.fill(F, hr, { cast: true });
  else if (ch.hairStyle !== 12) {
    sp.fill(F, hr, { cast: true });
    const core = new Mask(W, H).ellipse(u, v - .2, 6.3, 6.1);
    for (const st of strands) { st.clear(core); if (st.any()) sp.fill(st, hr, { soft: true }); }
    // the anime "angel ring": a broken arc of light across the crown, brightest toward the front
    for (let x = cx - 4; x <= cx + 5; x++) { const y = cy - 6 + (x < cx - 1 ? 1 : 0) + (x > cx + 3 ? 1 : 0), i = y * W + x; if (F.get(x, y) && F.get(x, y - 1) && F.get(x, y + 1) && sp.tone[i] >= 2 && x % 3 !== 0) sp.dot(x, y, hr, x > cx ? 4 : 3); }
  } else { // bald: a bright skull highlight
    d(1, -5, sk, 4); d(2, -5, sk, 4); d(3, -4, sk, 4); d(0, -5, sk, 3); d(2, -4, sk, 3);
  }
  if (marks.includes("fscar")) { for (const [x, y] of [[0, -3], [1, -3], [1, -2], [2, -2]]) skinDot(x, y, [150, 40, 50]); }
  if (marks.includes("earring")) { const ex = cx - 3, ey = cy + 4; sp.fill(new Mask(W, H).rect(ex - .5, ey, ex + 1.4, ey + 2.9), solid([244, 236, 220]), { flat: true }); sp.dot(ex, ey + 1, solid([220, 50, 50])); sp.dot(ex + 1, ey + 2, solid([220, 50, 50])); }
  if (marks.includes("earrings3")) { sp.dot(cx - 4, cy + 3, GOLD, 3); sp.dot(cx - 4, cy + 4, GOLD, 2); }
  if (C.ears) { const m = new HeadMask(new Mask(W, H), u, v, HK); m.tri(u - 5, v - 4.5, u - 1.8, v - 6.2, u - 4.6, v - 10); m.tri(u + .8, v - 6.4, u + 4.2, v - 4.8, u + 3.4, v - 9.6); sp.fill(m.m, hr);
    sp.fill(new HeadMask(new Mask(W, H), u, v, HK).tri(u + 1.8, v - 6, u + 3.4, v - 5.2, u + 3.2, v - 8.2).m, solid(mix(hr.b, [255, 200, 210], .5)), { decal: true }); }
  drawHat(sp, ch, L, u, v);
}

function drawHat(sp: Sprite, ch: Char, L: Look, u: number, v: number) {
  const W = sp.w, H = sp.h, C = L.cos, m = () => new HeadMask(new Mask(W, H), u, v, HK);
  const fill = (h: HeadMask, r: Ramp, o?: FillOpt) => sp.fill(h.m, r, o);
  switch (C.hat) {
    case "straw": { const straw = ramp(46, .7, .66); fill(m().ellipse(u - .5, v - 5.4, 6.2, 4).clipBelow(v - 3.4), straw, { cast: true }); fill(m().rect(u - 6.6, v - 5.4, u + 5.6, v - 4), RED, { decal: true });
      fill(m().ellipse(u - .2, v - 3.6, 11, 1.9), straw, { cast: true }); break; }
    case "cap": { const r = C.hatR || BLACK; fill(m().ellipse(u - 1, v - 4.2, 6.8, 4.4).clipBelow(v - 2.6), r, { cast: true }); fill(m().poly([u + 1, v - 4.6, u + 9.4, v - 3.4, u + 9, v - 2.2, u + 1, v - 2.4]), r, { cast: true });
      fill(m().rect(u + 1.4, v - 6.4, u + 3.6, v - 4.6), C.hatR2 || GOLD, { flat: true }); fill(m().poly([u - 6.8, v - 4, u - 12, v + 1, u - 6, v + 1]), r); break; }
    case "witch": { const r = C.hatR || BLACK; fill(m().poly([u - 6, v - 5, u + 5, v - 5, u + 1, v - 12, u - 4, v - 19, u - 9, v - 17, u - 3, v - 13]), r, { cast: true });
      fill(m().rect(u - 6, v - 7.2, u + 5, v - 5), C.hatR2 || RED, { decal: true }); fill(m().ellipse(u - .6, v - 4.4, 12, 2.1), r, { cast: true }); break; }
    case "band": case "protector": { const r = C.hatR || L.acc; fill(m().poly([u - 6.4, v - 4.6, u + 6.3, v - 4, u + 6.2, v - 2.4, u - 6.4, v - 2.8]), r);
      fill(m().poly([u - 6, v - 4.2, u - 11.5 - 0, v - 2.6, u - 11, v + .6, u - 6, v - 2.6]), r, { dim: 1 });
      if (C.hat === "protector") { fill(m().rect(u + .2, v - 5, u + 5.8, v - 2.2), STEEL, { shine: true }); sp.dot(u + 2.4, v - 3.8, solid(STEEL.s)); sp.dot(u + 3.4, v - 3.4, solid(STEEL.s)); sp.dot(u + 2.4, v - 3, solid(STEEL.s)); } break; }
    case "blindfold": fill(m().rect(u - 6.6, v - 2.2, u + 6.2, v + 1.2), C.hatR || BLACK); fill(m().poly([u - 6, v - 2, u - 9.5, v - 3.6, u - 9, v + 1.2, u - 6, v + .6]), C.hatR || BLACK); break;
    case "crown": fill(m().poly([u - 4, v - 5, u + 4, v - 5, u + 4.5, v - 9, u + 2, v - 7, u, v - 10, u - 2, v - 7, u - 4.5, v - 9]), GOLD, { shine: true }); break;
    case "goggles": { fill(m().rect(u - 6.4, v - 5, u + 6, v - 3.6), BLACK); fill(m().ellipse(u + 1, v - 5.2, 1.8, 1.6).ellipse(u + 4.2, v - 5.2, 1.6, 1.6), solid([130, 220, 240]), { glow: true }); break; }
  }
  void ch;
}

/** The old numbered accessories for the generated cast (featured fighters dress through their costume instead). */
function drawAcc(sp: Sprite, ch: Char, L: Look, u: number, v: number) {
  const W = sp.w, H = sp.h, m = () => new HeadMask(new Mask(W, H), u, v, HK);
  const fill = (h: HeadMask, r: Ramp, o?: FillOpt) => sp.fill(h.m, r, o);
  switch (ch.acc) {
    case 2: { const f = solid(INK); for (let x = -1; x <= 4; x++) sp.dot(u - .5 + x, v - 1.5, f); sp.dot(u - 1.5, v - .5, f); sp.dot(u + 2.5, v - .5, f); sp.dot(u - 1.5, v + .5, f); sp.dot(u + 2.5, v + .5, f); sp.dot(u - .5, v + 1.5, f); sp.dot(u + .5, v + 1.5, f); sp.dot(u + 1.5, v + 1.5, f); sp.dot(u + 3.5, v + 1.5, f); break; }
    case 3: fill(m().spike(u - 3, v - 5, u - 5.5, v - 12, 1.6).spike(u + 2, v - 5.5, u + 4.5, v - 12, 1.5), rp(30, .2, .82), { shine: true }); break;
    case 4: { const r = L.hair; fill(m().tri(u - 5.6, v - 3.5, u - 1.6, v - 6, u - 5, v - 11).tri(u + .6, v - 6.4, u + 4.6, v - 4.4, u + 3.6, v - 11), r); break; }
    case 5: { const o = m().ellipse(u - .5, v - 11.5, 5.5, 1.9), i = m().ellipse(u - .5, v - 11.5, 3.2, .7); o.m.clear(i.m); fill(o, GOLD, { glow: true }); break; }
    case 7: fill(m().tri(u - 5, v - 5, u - 11, v - 9, u - 11, v - 2).tri(u - 5, v - 5, u - 1, v - 10, u, v - 5), L.acc); fill(m().ellipse(u - 5, v - 5, 1.6, 1.6), L.acc); break;
    case 8: fill(m().poly([u - 1.6, v + 2, u + 6, v + 1.6, u + 5.6, v + 4, u + 3, v + 6.8, u - 1, v + 6]), L.c2); break;
  }
}

// ---- body -----------------------------------------------------------------------------------------------------------------------
const K = 1.15; // pose offsets were authored for a smaller body; scale them up to the current proportions

interface Rig {
  hipX: number; hipY: number; sx: number; sy: number; hx: number; hy: number;
  fS: [number, number]; bS: [number, number]; fH: [number, number]; bH: [number, number];
}
function rigFor(pose: Pose): Rig {
  const hipX = OX + pose.lean * .35, hipY = OY - 22 + pose.crouch;
  const sx = hipX + pose.lean * 1.05, sy = hipY - 15 + pose.bob;
  return { hipX, hipY, sx, sy, hx: sx + 1 + pose.head[0], hy: sy - 10.6 + pose.head[1], fS: [sx + 2.8, sy + 1.5], bS: [sx - 3.4, sy + 1.3], fH: [hipX + 1.8, hipY], bH: [hipX - 1.8, hipY] };
}

function drawFighter(sp: Sprite, ch: Char, pose: Pose, bust = false) {
  const L = lookOf(ch), C = L.cos, W = sp.w, H = sp.h, m = () => new Mask(W, H);
  const R = rigFor(pose), { hipX, hipY, sx, sy } = R;
  const g = ch.build === 2 ? 1.14 : ch.build === 0 ? .92 : 1;
  const sw = 6.4 * g, ww = 4.2 * g, hw = 4.6 * g; // half widths: shoulders, waist, hips
  const hx = Math.round(R.hx), hy = Math.round(R.hy), hu = hx + .5, hv = hy + .5;
  const wave = Math.sin((pose.bob + 1) * 2.1 + pose.lean * .7) * 1.4, drag = -pose.lean * .9;
  const hair = buildHair(ch.hairStyle, hu, hv, W, H), hr = hairOf(ch, L);

  // arms and legs resolved up front so costume pieces can follow them
  const armOf = (S: [number, number], hand: [number, number]) => { const [ex, ey, px, py] = ik(S[0], S[1], S[0] + hand[0] * K, S[1] + hand[1] * K, 7.4, 7, 1); return { S, ex, ey, px, py }; };
  const legOf = (Hp: [number, number], foot: [number, number]) => { const [kx, ky, fx, fy] = ik(Hp[0], Hp[1], hipX + foot[0] * K, OY - 2.6 + foot[1] * K, 10.4, 10.2, -1); return { Hp, kx, ky, fx, fy }; };
  const aF = armOf(R.fS, pose.hf), aB = armOf(R.bS, pose.hb), lF = legOf(R.fH, pose.ff), lB = legOf(R.bH, pose.fb);

  // 1. things behind everything: long hair, cape, coat tail
  if (ch.hairStyle !== 11) sp.fill(hair.B, hr, { dim: 1 }); else sp.fill(hair.B, hr, { dim: 1 });
  if (C.cape) {
    const cp = C.cape, len = bust ? 14 : cp.len, tipY = Math.min(OY - 2, sy + len), backX = sx - sw - 3 + drag * 1.4 - len * .18;
    const shape = m().poly([sx - sw + .5, sy - 1.5, sx + 2.4, sy - 1.6, hipX - 1 + drag * .4, tipY - 2 + wave * .5, hipX - 5 + drag, tipY + wave, backX, tipY - 3 - wave, sx - sw - 2.4, sy + 5]);
    sp.fill(shape, cp.r, { dim: 0 });
    if (cp.lining) sp.fill(m().poly([sx - sw - 1, sy + 4, backX + 1.4, tipY - 4.2 - wave, backX - .4, tipY - 2.6 - wave, sx - sw - 2.6, sy + 5.4]), cp.lining, { decal: true });
    if (cp.emblem) { const ex = sx - sw - 1.8 + drag * .5, ey = sy + 9; sp.fill(m().ellipse(ex, ey, 2, 2.2), WHITE, { decal: true }); sp.fill(m().rect(ex - .6, ey - .6, ex + .6, ey + 1.4), rp(220, .55, .45), { decal: true }); }
  }
  if (C.coat && C.coat.len > 0 && !bust) {
    const ct = C.coat, bot = Math.min(OY - 1, hipY + ct.len);
    const tail = m().poly([hipX - hw - .6, hipY - 5, hipX + hw - 1.5, hipY - 5, hipX + 1.5 + drag * .2, bot - 1, hipX - 3 + drag * .7, bot + wave * .4, hipX - hw - 5 + drag * 1.3 - ct.len * .16, bot - 2 - wave]);
    sp.fill(tail, ct.r, { dim: 1 });
    if (ct.lining) sp.fill(m().poly([hipX - 1, hipY - 2, hipX + 1.2 + drag * .2, bot - 1.5, hipX - 2.4 + drag * .6, bot - .5]), ct.lining, { decal: true, dim: 1 });
    if (ct.check) checker(sp, tail, ct.check);
    if (ct.trim) sp.fill(m().cap(hipX - 3 + drag * .7, bot + wave * .4 - .5, .8, hipX - hw - 5 + drag * 1.3 - ct.len * .16, bot - 2.5 - wave, .8), ct.trim, { decal: true });
  }
  if (C.gear && !bust) { sp.fill(m().rect(hipX - hw - 4, hipY - 3, hipX - hw + 1, hipY + 1.5), STEEL, { shine: true }); sp.fill(m().cap(hipX - hw - 4, hipY - 1, .8, hipX - hw - 9, hipY + 3, .8), STEEL); }
  if (C.sheaths && !bust) for (let k = 0; k < C.sheaths; k++) sp.fill(m().cap(hipX - 2 - k, hipY - 3 + k * 1.6, 1.1, hipX - 15 - k * 1.5, hipY + 4 + k * 3.4, 1), C.propR || BLACK);
  if (C.prop === "sniper" && !bust && pose.key.startsWith("idle")) { /* rifle is drawn in hand */ }

  // 2. back arm and back leg, a tone darker
  if (!bust) drawArm(sp, ch, L, aB, pose, true, C.prop2 || "none", pose.wb ?? pose.wa + 25);
  else drawArm(sp, ch, L, aB, pose, true, "none", 0);
  if (!bust) drawLeg(sp, L, lB, true, g);

  // 3. torso
  const neckTop = hy + 5.5, shoulderTop = sy - 1;
  sp.fill(m().rect(hx - 1.6, neckTop, hx + 2.6, shoulderTop + 2.5), L.skin, { dim: 1 });
  const torsoPts = [sx - sw, sy + 1.2, sx - sw + 1.6, sy - 1.2, sx + sw - 1.4, sy - 1.2, sx + sw + .4, sy + 1.6, sx + sw * .8 + .3, sy + 5.4, hipX + ww, hipY - 5, hipX + hw, hipY - 1, hipX - hw, hipY - 1, hipX - ww, hipY - 5];
  const torso = m().poly(torsoPts);
  const topR = C.bare && !C.open ? L.skin : C.top;
  sp.fill(torso, topR);
  const chestM = m().poly([sx - 1.5, sy - 1.3, sx + 3.4, sy - 1.3, sx + 1.4, sy + 4.4]);
  if (C.yoke) sp.fill(m().poly([sx - sw - 1, sy - 2, sx + sw + 1, sy - 2, sx + sw, sy + 3.2, sx - sw, sy + 2.6]).and(torso), C.yoke, { decal: true });
  if (C.open) { sp.fill(m().poly([sx - .6, sy - 1.3, sx + 3.8, sy - 1.3, hipX + 3.6, hipY - 5, hipX + .4, hipY - 5]).and(torso), C.under || L.skin, { decal: true }); }
  if (C.neck === "v") sp.fill(chestM.and(torso), C.under || L.skin, { decal: true });
  if (C.armor) {
    const ar = C.armor; sp.fill(m().poly([sx - sw + .6, sy, sx + sw + .6, sy + .4, sx + sw * .8 + .4, sy + 6, hipX + ww + .2, hipY - 6, hipX - ww - .2, hipY - 6, sx - sw + .2, sy + 5]), ar.r, { shine: true });
    sp.fill(m().rect(hipX - ww - 1, hipY - 6.6, hipX + ww + 1, hipY - 5.4), ar.trim, { decal: true });
  }
  // chest details
  const cr = C.chestR || L.acc;
  switch (C.chest) {
    case "kanji": { const kx = Math.round(sx + 2), ky = Math.round(sy + 3); sp.fill(m().rect(kx - 1, ky - 1, kx + 1.9, ky + 1.9), WHITE, { decal: true, tone: 3 }); sp.dot(kx, ky, solid(INK)); sp.dot(kx + 1, ky + 1, solid(INK)); break; }
    case "x": sp.fill(m().line(sx - sw + 1, sy, hipX + ww - 1, hipY - 5, .7).line(sx + sw - .5, sy, hipX - ww + 1, hipY - 5, .7).and(torso), cr, { decal: true }); break;
    case "cross": sp.fill(m().rect(sx + .6, sy + 1, sx + 2.4, sy + 7).rect(sx - 1.2, sy + 2.8, sx + 4.2, sy + 4.2).and(torso), cr, { decal: true }); sp.fill(m().rect(hipX - hw, hipY - 6.4, hipX + hw, hipY - 5.6).and(torso), cr, { decal: true }); break;
    case "zip": sp.fill(m().line(sx + 1.4, sy, hipX + 1.6, hipY - 4, .5).and(torso), cr, { decal: true }); break;
    case "chain": sp.fill(m().line(sx - 1.4, sy - .6, sx - 2.6, sy + 6, .5).and(torso), cr, { decal: true, tone: 3 }); break;
    case "strap": sp.fill(m().line(sx + sw - .5, sy - .8, hipX - ww, hipY - 5, .8).and(torso), cr, { decal: true }); break;
    case "harness": sp.fill(m().line(sx - .8, sy - .8, hipX - 1.6, hipY - 4, .55).line(sx + 3.2, sy - .8, hipX + 2.4, hipY - 4, .55).rect(sx - 3, sy + 4.6, sx + sw, sy + 5.4).and(torso), cr, { decal: true }); break;
    case "buttons": for (let k = 0; k < 3; k++) sp.dot(sx + 1.8 + (hipX - sx) * k * .3, sy + 1.6 + k * 3.2, cr, 3); break;
    case "trim": sp.fill(m().line(sx + 1.6, sy - 1, hipX + 2, hipY - 5, .55).and(torso), cr, { decal: true }); break;
  }
  if (C.coat && !bust) { // open coat front edges over the torso
    const ct = C.coat; sp.fill(m().poly([sx - sw, sy + 1, sx - sw + 1.6, sy - 1.4, sx + .2, sy - 1.4, hipX - 1, hipY - 4.6, hipX - hw, hipY - 1, hipX - ww - .4, hipY - 5]), ct.r);
    sp.fill(m().poly([sx + 3.2, sy - 1.4, sx + sw - 1.2, sy - 1.4, sx + sw + .4, sy + 1.6, sx + sw * .8 + .3, sy + 5.4, hipX + ww + .2, hipY - 5, hipX + hw + .2, hipY - 1, hipX + 3.2, hipY - 1.4]), ct.r);
    if (ct.trim) sp.fill(m().line(sx + .2, sy - 1, hipX - 1, hipY - 4.5, .5).line(sx + 3.4, sy - 1, hipX + 3.2, hipY - 1.6, .5), ct.trim, { decal: true });
    if (ct.check) checker(sp, m().poly(torsoPts).clear(m().poly([sx + .4, sy - 2, sx + 3, sy - 2, hipX + 3, hipY, hipX - .8, hipY])), ct.check);
  } else if (C.coat && bust) { const ct = C.coat; sp.fill(m().poly([sx - sw - .4, sy + 1, sx - sw + 1.6, sy - 1.6, sx + .4, sy - 1.6, sx - 1, sy + 9, sx - sw - .6, sy + 9]), ct.r); sp.fill(m().poly([sx + 3, sy - 1.6, sx + sw - 1.2, sy - 1.6, sx + sw + .6, sy + 1.6, sx + sw + .4, sy + 9, sx + 3.4, sy + 9]), ct.r); if (ct.check) checker(sp, m().rect(sx - sw - 1, sy - 2, sx + sw + 1, sy + 10).clear(m().rect(sx + .4, sy - 2, sx + 3, sy + 10)), ct.check); }
  if (C.pads) { sp.fill(m().ellipse(sx - sw + 1, sy + .2, 2.8, 2.2), C.pads, { dim: 1 }); }
  // collar / neckwear (sits on top of the torso, under the head)
  const nr = C.neck;
  if (nr === "high") sp.fill(m().poly([hx - 2.6, neckTop + 1.4, hx + 3.6, neckTop + 1.8, hx + 3.6, shoulderTop + 1.6, hx - 3, shoulderTop + 1.6]), C.coat && C.coat.sleeves ? C.coat.r : C.yoke || topR);
  else if (nr === "collar") { const r = C.coat ? C.coat.r : topR; sp.fill(m().poly([hx - 3.4, shoulderTop - 1.4, hx - .4, shoulderTop + .4, hx - 1.4, shoulderTop + 3.4, hx - 4.2, shoulderTop + 1.8]), r); sp.fill(m().poly([hx + 4.6, shoulderTop - 1, hx + 2, shoulderTop + .6, hx + 3.4, shoulderTop + 3.2, hx + 5.6, shoulderTop + 1.2]), r); }
  else if (nr === "hood") sp.fill(m().ellipse(hx - 3.4, shoulderTop + .6, 4, 2.6), C.under || C.top);
  else if (nr === "cravat") sp.fill(m().poly([hx, shoulderTop - .4, hx + 3, shoulderTop - .4, hx + 2.6, shoulderTop + 4, hx + .4, shoulderTop + 4]), WHITE);
  if (C.scarf) { sp.fill(m().ellipse(hx + .6, shoulderTop + .2, 4.6, 2.2), C.scarf); if (!bust) sp.fill(m().poly([hx - 3, shoulderTop - .6, hx - 1, shoulderTop + 1.4, hx - 9 + drag, shoulderTop + 5 + wave, hx - 10.5 + drag, shoulderTop + 2 + wave]), C.scarf, { dim: 1 }); }
  if (C.cape && (C.cape.collar || C.cape.clasp)) {
    const cp = C.cape;
    if (cp.collar) sp.fill(m().poly([hx - 4.6, shoulderTop - 2.6, hx - 1, shoulderTop + .4, hx - 1.4, shoulderTop + 2.6, hx - 5.2, shoulderTop + 2]), cp.lining && !cp.emblem ? cp.lining : cp.r);
    if (cp.clasp) sp.fill(m().ellipse(hx + 2.4, shoulderTop + .6, 1.4, 1.4), cp.clasp, { tone: 3 });
  }

  if (!bust) {
    // 4. front leg, then everything worn at the waist
    drawLeg(sp, L, lF, false, g);
    drawWaist(sp, ch, L, R, lF, lB, g, hw, ww, wave, drag);
  }

  // 5. head
    drawHead(sp, ch, L, hx, hy, pose.face);
  if (!ch.look) drawAcc(sp, ch, L, hu, hv);

  // 6. front arm with the weapon
  drawArm(sp, ch, L, aF, pose, false, bust ? "none" : C.prop, pose.wa);
}

/** Ichimatsu checks (Tanjiro's haori) over whatever is already inside the mask. */
function checker(sp: Sprite, area: Mask, r: Ramp) {
  const W = sp.w, m = new Mask(sp.w, sp.h);
  for (let i = 0; i < area.a.length; i++) if (area.a[i] && ((Math.floor((i % W) / 2) + Math.floor(i / W / 2)) & 1)) m.px(i % W, Math.floor(i / W));
  sp.fill(m, r, { decal: true });
}

type ArmRig = { S: [number, number]; ex: number; ey: number; px: number; py: number };
function drawArm(sp: Sprite, ch: Char, L: Look, a: ArmRig, pose: Pose, back: boolean, prop: Prop, wa: number) {
  const C = L.cos, m = () => new Mask(sp.w, sp.h), dim = back ? 1 : 0, g = ch.build === 2 ? 1.12 : ch.build === 0 ? .92 : 1;
  const metal = C.metalArms === 2 || (C.metalArms === 1 && !back);
  const sleeveR = metal ? rp(212, .12, .7) : C.coat && C.coat.sleeves ? C.coat.r : C.sleeves === 0 ? L.skin : C.sleeve;
  const skinR = metal ? rp(212, .12, .7) : L.skin;
  const [sx, sy] = a.S, { ex, ey, px, py } = a;
  const upper = m().cap(sx, sy, 2.7 * g, ex, ey, 2.1 * g), fore = m().cap(ex, ey, 2.1 * g, px, py, 1.8 * g);
  const sleeves = C.coat && C.coat.sleeves ? 2 : C.sleeves;
  // upper arm (with deltoid), then forearm
  sp.fill(upper, sleeves >= 1 || metal ? sleeveR : skinR, { dim });
  if (sleeves === 1 && !metal) sp.fill(m().cap(sx + (ex - sx) * .55, sy + (ey - sy) * .55, 1.9 * g, ex, ey, 1.9 * g), skinR, { decal: true, dim });
  if (C.pads && !back) sp.fill(m().ellipse(sx + .4, sy - .2, 2.9, 2.3), C.pads, { shine: true });
  const foreR = metal ? rp(218, .14, .42) : sleeves === 2 ? sleeveR : skinR;
  sp.fill(fore, foreR, { dim, shine: metal });
  if (metal) { sp.fill(m().ellipse(ex, ey, 1.6, 1.6), rp(220, .1, .2), { dim }); sp.fill(m().line(ex + (px - ex) * .4, ey + (py - ey) * .4, px, py, .5), rp(30, .9, .55), { decal: true, tone: 2 }); }
  const t = (k: number) => [ex + (px - ex) * k, ey + (py - ey) * k] as const;
  if (C.gloves && C.gloveLong) { const [gx, gy] = t(.35); sp.fill(m().cap(gx, gy, 1.9 * g, px, py, 1.8 * g), C.gloves, { dim }); }
  if (C.wrist) { const [a0, b0] = t(.6), [a1, b1] = t(.9); sp.fill(m().cap(a0, b0, 2 * g, a1, b1, 2 * g), C.wrist, { dim }); }
  if (C.cuffs) { const [a0, b0] = t(.35), [a1, b1] = t(.92); sp.fill(m().cap(a0, b0, 1.9 * g, a1, b1, 1.9 * g), C.cuffs, { dim }); }
  if (C.gauntlets) { const [a0, b0] = t(.2), [a1, b1] = t(.85), [gr, gp] = C.gauntlets; sp.fill(m().cap(a0, b0, 2.6 * g, a1, b1, 3 * g), gr, { dim, shine: true }); sp.fill(m().cap(a0, b0, .9, a1, b1, 1), gp, { decal: true }); sp.fill(m().ellipse(a1, b1 - 2.4, 1, 1.2), gp, { dim }); }
  // weapon sits behind the gripping fist
  const handR = metal ? rp(212, .12, .7) : C.gloves || L.skin;
  if (prop !== "none") drawProp(sp, ch, L, prop, px, py, wa, back);
  const hand = m().ellipse(px + .2, py + .2, 2.1 * g, 2 * g);
  if (pose.open && prop === "none") {
    // open palm: a flat hand with a thumb, fingers pointing along the forearm
    const dx = px - ex, dy = py - ey, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    hand.a.fill(0); hand.cap(px - ux * .5, py - uy * .5, 1.8 * g, px + ux * 2.6, py + uy * 2.6, 1.3 * g); hand.cap(px, py, .9, px - uy * 2.4 + ux * .6, py + ux * 2.4 + uy * .6, .8);
    sp.fill(hand, handR, { dim });
  } else {
    sp.fill(hand, handR, { dim });
    // finger line: a darker crease across the fist facing the viewer
    const fx = Math.round(px + .6), fy = Math.round(py);
    if (sp.rampAt(fx, fy) === handR) { sp.dot(fx, fy, handR, Math.max(0, 1 - dim)); sp.dot(fx, fy + 1, handR, Math.max(0, 1 - dim)); }
  }
}

type LegRig = { Hp: [number, number]; kx: number; ky: number; fx: number; fy: number };
function drawLeg(sp: Sprite, L: Look, l: LegRig, back: boolean, g: number) {
  const C = L.cos, m = () => new Mask(sp.w, sp.h), dim = back ? 1 : 0, [hx, hy] = l.Hp, { kx, ky, fx, fy } = l;
  const wide = C.legStyle === "hakama" ? 1.6 : 0;
  const thigh = m().cap(hx, hy - 1, 3.1 * g + wide * .7, kx, ky, 2.4 * g + wide), shin = m().cap(kx, ky, 2.4 * g + wide, fx, fy - 1, 1.9 * g + wide * 1.3);
  const bare = C.legUnder || L.skin, short = C.legStyle === "shorts" || C.legStyle === "skirt";
  sp.fill(thigh, C.legStyle === "skirt" ? bare : C.legs, { dim });
  if (C.legStyle === "shorts") sp.fill(m().cap(hx + (kx - hx) * .55, hy + (ky - hy) * .55, 2.6 * g, kx, ky, 2.4 * g), bare, { decal: true, dim });
  sp.fill(shin, short || C.legStyle === "capri" ? bare : C.legs, { dim });
  if (C.legStyle === "capri") { sp.fill(m().cap(kx, ky, 2.3 * g, kx + (fx - kx) * .4, ky + (fy - ky) * .4, 2.2 * g), C.legs, { dim }); if (C.cuff) sp.fill(m().cap(kx + (fx - kx) * .34, ky + (fy - ky) * .34, 2.4 * g, kx + (fx - kx) * .46, ky + (fy - ky) * .46, 2.4 * g), C.cuff, { dim }); }
  if (C.wraps) { const k0 = C.legStyle === "hakama" ? .45 : .5; sp.fill(m().cap(kx + (fx - kx) * k0, ky + (fy - ky) * k0, 1.9 * g, fx, fy - 1, 1.8 * g), C.wraps, { dim }); for (let k = 0; k < 4; k++) { const tt = k0 + .12 * k; sp.dot(kx + (fx - kx) * tt, ky + (fy - ky) * tt, C.wraps, Math.max(0, 1 - dim)); } }
  // boot: shaft up the shin, then a foot that points along the shin's forward normal
  const sdx = fx - kx, sdy = fy - ky, sd = Math.hypot(sdx, sdy) || 1, ux = sdx / sd, uy = sdy / sd, nx = uy, ny = -ux; // forward = shin rotated -90deg
  if (C.bootH > 0) sp.fill(m().cap(fx - ux * C.bootH, fy - uy * C.bootH, 2.1 * g + (C.bootH > 5 ? .2 : 0), fx, fy - .5, 2 * g), C.boots, { dim });
  const toeX = fx + nx * 4.4 + ux * .8, toeY = fy + ny * 4.4 + uy * .8;
  const foot = m().cap(fx - nx * 1.4 + ux * .2, fy - ny * 1.4 + uy * .2, 2, toeX, toeY, 1.5);
  const bootR = C.bootH === 0 && C.toe ? C.toe : C.boots;
  sp.fill(foot, bootR, { dim });
  if (C.toe && C.bootH > 0) sp.fill(m().ellipse(toeX, toeY, 1.6, 1.4).and(foot), C.toe, { decal: true });
  if (C.sole) sp.fill(m().cap(fx - nx * 1.6 + ux * 1.5, fy - ny * 1.6 + uy * 1.5, .7, toeX + ux * 1, toeY + uy * 1, .7).and(foot), C.sole, { decal: true });
  if (C.bootH === 0 && C.toe === L.skin) sp.fill(m().cap(fx, fy, .6, toeX - nx, toeY - ny, .6).and(foot), BROWN, { decal: true }); // sandal strap
}

function drawWaist(sp: Sprite, ch: Char, L: Look, R: Rig, lF: LegRig, lB: LegRig, g: number, hw: number, ww: number, wave: number, drag: number) {
  const C = L.cos, m = () => new Mask(sp.w, sp.h), { hipX, hipY } = R;
  // pelvis piece joining the legs, so no hip gap opens in wide stances
  sp.fill(m().poly([hipX - hw, hipY - 4, hipX + hw, hipY - 4, hipX + hw + .3, hipY + 1, hipX + 2.6, hipY + 2.6, hipX - 2.6, hipY + 2.6, hipX - hw - .3, hipY + 1]), C.legStyle === "skirt" ? C.legs : C.legs);
  if (C.legStyle === "skirt") {
    const flare = 3.4, bot = hipY + 7;
    sp.fill(m().poly([hipX - hw - .2, hipY - 4, hipX + hw + .2, hipY - 4, hipX + hw + flare, bot, hipX + 1, bot + 1, hipX - hw - flare + drag * .4, bot - .2 + wave * .3]), C.legs);
    if (C.cuff) sp.fill(m().poly([hipX - hw - flare + drag * .4 - 1, bot - 1.4, hipX + hw + flare + 1, bot - 1.4, hipX + hw + flare + 1, bot + 2, hipX - hw - flare - 1, bot + 2]), C.cuff, { decal: true });
    void lF; void lB;
  }
  if (C.legStyle === "hakama") { // the hakama's front pleat flare sits over the front thigh
    sp.fill(m().poly([hipX - hw, hipY - 4, hipX + hw + .4, hipY - 4, hipX + hw + 2, hipY + 4, hipX - 1, hipY + 4]), C.legs);
  }
  if (C.band) sp.fill(m().poly([hipX - hw - .5, hipY - 7, hipX + ww + 1, hipY - 7.2, hipX + hw + .7, hipY - 3.8, hipX - hw - .7, hipY - 3.8]), C.band);
  if (C.belt) {
    sp.fill(m().poly([hipX - hw - .4, hipY - 5.6, hipX + hw + .6, hipY - 5.8, hipX + hw + .6, hipY - 3.6, hipX - hw - .4, hipY - 3.4]), C.belt);
    if (C.buckle) sp.fill(m().ellipse(hipX + 2, hipY - 4.6, 1.6, 1.6), C.buckle, { shine: true });
    if (C.beltTail) sp.fill(m().cap(hipX + 1.6, hipY - 4.4, 1, hipX + 1.8 + drag * .3, hipY + 3 + wave * .3, .9).cap(hipX + 1, hipY - 4.4, .9, hipX - 1 + drag * .4, hipY + 2.4 - wave * .3, .8), C.belt);
  }
  if (C.gear) sp.fill(m().rect(hipX + hw - 1, hipY - 3.6, hipX + hw + 3.4, hipY + .6), STEEL, { shine: true });
  void ch; void g;
}

// ---- props ----------------------------------------------------------------------------------------------------------------------
function drawProp(sp: Sprite, ch: Char, L: Look, prop: Prop, x: number, y: number, deg: number, back: boolean) {
  const m = () => new Mask(sp.w, sp.h), a = deg * Math.PI / 180, wx = Math.cos(a), wy = Math.sin(a), dim = back ? 1 : 0, C = L.cos;
  const at = (k: number, side = 0) => [x + wx * k - wy * side, y + wy * k + wx * side] as const;
  const grip = C.propR || L.c2;
  const blade = (len: number, w: number, r: Ramp, tipW = .4) => { const [x0, y0] = at(2.6), [x1, y1] = at(len); sp.fill(m().cap(x0, y0, w, x1, y1, tipW), r, { dim, shine: true }); };
  const handle = (len: number, r: Ramp, w = 1.1) => { const [x0, y0] = at(-len), [x1, y1] = at(1.6); sp.fill(m().cap(x0, y0, w, x1, y1, w), r, { dim }); };
  const guard = (r: Ramp, half = 2.4) => { const [gx, gy] = at(2.2); sp.fill(m().cap(gx - wy * half, gy + wx * half, .9, gx + wy * half, gy - wx * half, .9), r, { dim }); };
  switch (prop) {
    case "katana": handle(4, grip); blade(19, 1.25, STEEL, .5); guard(GOLD, 1.8); break;
    case "blackKatana": handle(4, grip); blade(19, 1.3, rp(235, .15, .2), .5); guard(rp(235, .1, .3), 2); break;
    case "blade": handle(3, rp(220, .1, .4)); blade(15, 1.3, STEEL, .9); break;
    case "broad": handle(4, grip); blade(18, 2.1, STEEL, 1); guard(L.acc, 3); break;
    case "rapier": handle(3, WHITE, 1); blade(19, .9, STEEL, .4); { const [gx, gy] = at(1.8); sp.fill(m().ellipse(gx, gy, 1.9, 1.9), GOLD, { dim }); } break;
    case "cleaver": { // zangetsu: tall cleaver with a wrapped hilt and no guard
      handle(5, WHITE, 1.1); const [x0, y0] = at(2.4, -1.4), [x1, y1] = at(23, -1.4), [x2, y2] = at(21, 4.6), [x3, y3] = at(2.4, 4.4);
      sp.fill(m().poly([x0, y0, x1, y1, x2 + wx * -1.4, y2 + wy * -1.4, x3, y3]), STEEL, { dim, shine: true });
      sp.fill(m().cap(x0 - wy * 2.4, y0 + wx * 2.4, .6, x1 - wy * 2.4 - wx * 2, y1 + wx * 2.4 - wy * 2, .6), rp(230, .1, .25), { decal: true }); break; }
    case "staff": case "orbStaff": case "wand": {
      const len = prop === "wand" ? 9 : 19, [x0, y0] = at(-6), [x1, y1] = at(len);
      sp.fill(m().line(x0, y0, x1, y1, 1.1), prop === "staff" ? BROWN : grip, { dim });
      if (prop !== "staff") sp.fill(m().ellipse(x1 + wx, y1 + wy, 2.4, 2.4), L.elem, { glow: true }); else sp.fill(m().ellipse(x1, y1, 2, 2), L.elem, { glow: true }); break; }
    case "witchStaff": { const [x0, y0] = at(-8), [x1, y1] = at(17); sp.fill(m().line(x0, y0, x1, y1, 1.1), BROWN, { dim });
      const [cx, cy] = at(19); const ring = m().ellipse(cx, cy, 3.2, 3.2), hole = m().ellipse(cx, cy, 1.6, 1.6); ring.clear(hole); sp.fill(ring, BROWN, { dim }); sp.fill(m().ellipse(cx, cy, 1.4, 1.4), rp(355, .8, .5), { glow: true }); break; }
    case "scythe": { // a long snath with a crescent blade sweeping back from the top
      const [x0, y0] = at(-6), [x1, y1] = at(21); sp.fill(m().line(x0, y0, x1, y1, 1.1), grip, { dim });
      sp.fill(m().poly([...at(22, .8), ...at(20.5, -3), ...at(17.5, -8.5), ...at(13, -12), ...at(16.4, -6.8), ...at(18.2, -1.4)]), STEEL, { dim, shine: true }); break; }
    case "spear": { const [x0, y0] = at(-7), [x1, y1] = at(18); sp.fill(m().line(x0, y0, x1, y1, 1.1), grip, { dim }); const [t0, t1] = at(23); sp.fill(m().cap(x1, y1, 1.6, t0, t1, .3), STEEL, { dim, shine: true }); break; }
    case "kunai": { const [x0, y0] = at(-1), [x1, y1] = at(6); sp.fill(m().cap(x0, y0, .8, x1, y1, .3), STEEL, { dim, shine: true }); break; }
    case "photon": { handle(3, rp(220, .1, .5), 1.1); const [x0, y0] = at(2.4), [x1, y1] = at(20); sp.fill(m().cap(x0, y0, 1.6, x1, y1, 1.1), rp(270, .9, .65), { glow: true, dim: 0 }); break; }
    case "pistol": case "rifle": case "sniper": {
      // guns point along the forearm, flattened toward horizontal
      const ga = Math.max(-1, Math.min(.6, a + 1.22)), gx = Math.cos(ga), gy = Math.sin(ga), q = (k: number, s = 0) => [x + gx * k - gy * s, y + gy * k + gx * s] as const;
      const gun = rp(220, .1, .26);
      if (prop === "pistol") { const [a0, b0] = q(-1, -1.4), [a1, b1] = q(6, -1.4); sp.fill(m().cap(a0, b0, 1.3, a1, b1, 1.1), gun, { dim }); }
      else { const len = prop === "sniper" ? 24 : 15, [a0, b0] = q(-6, -1), [a1, b1] = q(6, -1.4), [a2, b2] = q(len, -1.6);
        sp.fill(m().cap(a0, b0, 1.8, a1, b1, 1.5), gun, { dim }); sp.fill(m().line(a1, b1, a2, b2, .7), gun, { dim });
        if (prop === "sniper") { const [s0, t0] = q(0, -3.6), [s1, t1] = q(6, -3.6); sp.fill(m().cap(s0, t0, 1, s1, t1, 1), BLACK, { dim }); const [m0, m1] = q(2, 1.4); sp.fill(m().cap(m0, m1, 1, m0 + gx * 2, m1 + gy * 2 + 1.6, .8), gun, { dim }); } }
      break; }
  }
  void ch;
}

// ---- frames ----------------------------------------------------------------------------------------------------------------------
const frames = new Map<string, HTMLCanvasElement>();
/** A fighter pose as a 64x72 canvas facing right, feet at (OX, OY). Cached. */
export function fighterFrame(ch: Char, pose: Pose): HTMLCanvasElement {
  const key = ch.id + ":" + pose.key;
  const hit = frames.get(key);
  if (hit) return hit;
  const sp = new Sprite(FW, FH);
  drawFighter(sp, ch, pose);
  const c = sp.toPix(lookOf(ch).cos.aura).canvas();
  frames.set(key, c);
  return c;
}

/** A solid-colour copy of a sprite (hit flashes, afterimages). */
export function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const m = (src as unknown as { _s?: Record<string, HTMLCanvasElement> });
  m._s = m._s || {};
  if (m._s[color]) return m._s[color];
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
  const g = c.getContext("2d")!; g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return (m._s[color] = c);
}

const heads = new Map<number, HTMLCanvasElement>();
/** A fighter's frame for a pose: from their sprite sheet when they have one (null while it loads), else the code-drawn fighter. */
export function frameFor(ch: Char, state: string, t: number, p = 0): HTMLCanvasElement | null {
  if (ch.slug) return sheetFrame(ch.slug, cellFor(state, t, p, 0, true));
  return fighterFrame(ch, poseFor(state, t, p, 0));
}
let blank28: HTMLCanvasElement | null = null;
/** A 28x28 bust (head, hair, shoulders and collar) used by the roster grid, the HUD and the ultimate cut-in. */
export function portrait(ch: Char): HTMLCanvasElement {
  if (ch.slug) return portraitArt(ch.id) ?? (blank28 ??= Object.assign(document.createElement("canvas"), { width: 28, height: 28 })); // pack fighters have hand-made portraits
  let c = heads.get(ch.id);
  if (c) return c;
  const pose = P("bust", { hf: [3, 9], hb: [1, 9], face: "n" }), sp = new Sprite(FW, FH);
  drawFighter(sp, ch, pose, true);
  const R = rigFor(pose), hx = Math.round(R.hx), hy = Math.round(R.hy);
  // frame the face: tall hair pushes the window up a little but the chin and collar always stay in
  let topY = hy - 6;
  for (let y = 0; y < hy - 6; y++) { let any = false; for (let x = hx - 13; x < hx + 15; x++) if (sp.has(x, y)) { any = true; break; } if (any) { topY = y; break; } }
  const y0 = Math.max(hy - 16, Math.min(hy - 12, topY - 1)), x0 = hx - 13;
  const full = sp.toPix(), pix = new Pix(28, 28);
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
    const sx = x0 + x, sy = y0 + y; if (sx < 0 || sy < 0 || sx >= FW || sy >= FH) continue;
    const i = (sy * FW + sx) * 4; if (!full.d[i + 3]) continue;
    pix.put(x, y, [full.d[i], full.d[i + 1], full.d[i + 2]]);
  }
  c = pix.canvas(); heads.set(ch.id, c); return c;
}

// ---- stages ---------------------------------------------------------------------------------------------------------------------
export const SW = 320, SH = 180, GROUND = 150;
export interface Stage { name: string; img: HTMLCanvasElement; ember: RGB; floor: RGB; music: number }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hex = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

function gradient(g: CanvasRenderingContext2D, stops: RGB[], y0: number, y1: number) {
  const n = stops.length - 1;
  for (let y = y0; y < y1; y++) for (let x = 0; x < SW; x++) {
    const v = ((y - y0) / (y1 - y0)) * n, i = Math.min(n - 1, Math.floor(v)), f = v - i;
    g.fillStyle = hex(f > BAYER[(y & 3) * 4 + (x & 3)] / 16 ? stops[i + 1] : stops[i]);
    g.fillRect(x, y, 1, 1);
  }
}
function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: RGB, shade = true) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y > r * r) continue;
    const edge = x * x + y * y > (r - 1.4) * (r - 1.4), lit = x + y < -r * .3;
    g.fillStyle = hex(shade ? (edge ? mix(c, [0, 0, 0], .25) : lit ? mix(c, [255, 255, 255], .25) : c) : c); g.fillRect(cx + x, cy + y, 1, 1);
  }
}
function hills(g: CanvasRenderingContext2D, rnd: () => number, base: number, amp: number, c: RGB, snow?: boolean) {
  const p = [rnd() * 6, rnd() * 6, rnd() * 6], f = [.012 + rnd() * .01, .03 + rnd() * .02, .07];
  for (let x = 0; x < SW; x++) {
    const h = Math.round(base - amp * (.5 + .3 * Math.sin(x * f[0] + p[0]) + .15 * Math.sin(x * f[1] + p[1]) + .05 * Math.sin(x * f[2] + p[2])));
    g.fillStyle = hex(c); g.fillRect(x, h, 1, GROUND - h + 2);
    g.fillStyle = hex(mix(c, [255, 255, 255], snow ? .85 : .22)); g.fillRect(x, h, 1, snow ? 4 : 1);
    if (!snow) { g.fillStyle = hex(mix(c, [0, 0, 0], .2)); g.fillRect(x, h + 4 + ((x * 7) % 5), 1, 2); }
  }
}
function skyline(g: CanvasRenderingContext2D, rnd: () => number, c: RGB, lit: RGB, minH: number, maxH: number) {
  for (let x = -4; x < SW;) {
    const w = 12 + Math.floor(rnd() * 16), h = minH + Math.floor(rnd() * (maxH - minH)), top = GROUND - h;
    g.fillStyle = hex(c); g.fillRect(x, top, w, h + 2);
    g.fillStyle = hex(mix(c, [255, 255, 255], .12)); g.fillRect(x, top, w, 1);
    for (let wy = top + 4; wy < GROUND - 4; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (rnd() < .38) { g.fillStyle = hex(lit); g.fillRect(wx, wy, 2, 2); }
    x += w + (rnd() < .3 ? 2 : 0);
  }
}
function floor(g: CanvasRenderingContext2D, c: RGB, kind: number, rnd: () => number) {
  for (let y = GROUND; y < SH; y++) for (let x = 0; x < SW; x++) {
    const row = Math.floor((y - GROUND) / 6), off = kind === 0 ? (row % 2) * 8 : 0, line = (y - GROUND) % 6 === 0 || (kind === 0 && (x + off) % 16 === 0);
    g.fillStyle = hex(y === GROUND ? mix(c, [255, 255, 255], .45) : y === GROUND + 1 ? mix(c, [255, 255, 255], .2) : line ? mix(c, [0, 0, 0], .28) : mix(c, [0, 0, 0], .06 * row + (rnd() < .04 ? .1 : 0)));
    g.fillRect(x, y, 1, 1);
  }
}
function stars(g: CanvasRenderingContext2D, rnd: () => number, n: number, y1: number) { for (let i = 0; i < n; i++) { const b = 150 + Math.floor(rnd() * 105); g.fillStyle = `rgb(${b},${b},${b})`; g.fillRect(Math.floor(rnd() * SW), Math.floor(rnd() * y1), 1, rnd() < .15 ? 2 : 1); } }
function clouds(g: CanvasRenderingContext2D, rnd: () => number, c: RGB, n: number, y0: number, y1: number) {
  for (let i = 0; i < n; i++) {
    const cx = rnd() * SW, cy = y0 + rnd() * (y1 - y0);
    for (let k = 0; k < 4; k++) { const rx = 8 + rnd() * 10, ox = cx + k * 9 - 14, ry = 3 + rnd() * 3; for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) { g.fillStyle = hex(y < -ry * .3 ? mix(c, [255, 255, 255], .5) : y > ry * .4 ? mix(c, [0, 0, 0], .12) : c); g.fillRect(Math.round(ox + x), Math.round(cy + y), 1, 1); } }
  }
}

const STAGES: { name: string; build: (g: CanvasRenderingContext2D, r: () => number) => { ember: RGB; floor: RGB } }[] = [
  { name: "Sunset City", build: (g, r) => { gradient(g, [[255, 214, 120], [255, 150, 110], [220, 90, 130], [110, 60, 140], [50, 36, 100]].reverse().reverse() as RGB[], 0, GROUND); disc(g, 220, 96, 20, [255, 238, 170]); skyline(g, r, [88, 52, 112], [255, 220, 130], 30, 80); skyline(g, r, [48, 30, 76], [255, 200, 110], 18, 52); const f: RGB = [90, 70, 110]; floor(g, f, 0, r); return { ember: [255, 200, 140], floor: f }; } },
  { name: "Moonlit Dojo", build: (g, r) => { gradient(g, [[26, 28, 70], [44, 40, 100], [88, 70, 140], [150, 110, 160]], 0, GROUND); stars(g, r, 70, 90); disc(g, 78, 42, 22, [250, 244, 214]); for (let i = 0; i < 9; i++) { const x = 150 + i * 19 + Math.floor(r() * 6), h = 60 + Math.floor(r() * 50); g.fillStyle = hex([40, 98, 74]); g.fillRect(x, GROUND - h, 4, h); g.fillStyle = hex([84, 160, 110]); g.fillRect(x, GROUND - h, 1, h); for (let k = 0; k < h; k += 14) { g.fillStyle = hex([24, 62, 50]); g.fillRect(x, GROUND - k - 2, 4, 1); } } hills(g, r, 138, 40, [34, 36, 80]); const f: RGB = [128, 86, 62]; floor(g, f, 1, r); return { ember: [190, 220, 255], floor: f }; } },
  { name: "Sky Peak", build: (g, r) => { gradient(g, [[88, 170, 255], [140, 205, 255], [200, 235, 255], [255, 244, 224]], 0, GROUND); disc(g, 258, 36, 16, [255, 250, 200], false); clouds(g, r, [255, 255, 255], 5, 20, 90); hills(g, r, 132, 70, [110, 130, 190], true); hills(g, r, 144, 46, [80, 104, 160]); clouds(g, r, [240, 250, 255], 3, 118, 140); const f: RGB = [130, 140, 170]; floor(g, f, 0, r); return { ember: [255, 255, 255], floor: f }; } },
  { name: "Neon Street", build: (g, r) => { gradient(g, [[18, 10, 50], [60, 20, 100], [140, 40, 140], [255, 90, 160]], 0, GROUND); stars(g, r, 40, 60); skyline(g, r, [30, 18, 64], [90, 240, 255], 40, 96); for (let i = 0; i < 6; i++) { const x = 20 + i * 52 + Math.floor(r() * 12), y = 40 + Math.floor(r() * 50), c: RGB = i % 2 ? [255, 70, 200] : [70, 240, 255]; g.fillStyle = hex(c); g.fillRect(x, y, 22, 7); g.fillStyle = hex(mix(c, [255, 255, 255], .6)); g.fillRect(x + 1, y + 1, 20, 1); } skyline(g, r, [16, 8, 36], [255, 220, 90], 14, 40); const f: RGB = [40, 30, 80]; floor(g, f, 1, r); for (let x = 0; x < SW; x += 20) { g.fillStyle = hex([255, 90, 190]); g.fillRect(x, GROUND + 14, 10, 1); } return { ember: [120, 240, 255], floor: f }; } },
  { name: "Sakura Temple", build: (g, r) => { gradient(g, [[255, 214, 232], [255, 190, 214], [255, 224, 224], [255, 246, 236]], 0, GROUND); disc(g, 92, 54, 18, [255, 252, 244], false); hills(g, r, 122, 46, [226, 150, 190]); for (let i = 0; i < 4; i++) { const x = 40 + i * 78, h = 70 + Math.floor(r() * 30); g.fillStyle = hex([96, 56, 66]); g.fillRect(x, GROUND - h, 5, h); for (let k = 0; k < 90; k++) { const a = r() * 6.28, d = r() * 26; g.fillStyle = hex(r() < .5 ? [255, 160, 200] : [255, 196, 220]); g.fillRect(Math.round(x + 2 + Math.cos(a) * d * 1.3), Math.round(GROUND - h - 6 + Math.sin(a) * d * .8), 2, 2); } } g.fillStyle = hex([208, 56, 70]); g.fillRect(238, 56, 6, 94); g.fillRect(284, 56, 6, 94); g.fillRect(230, 52, 66, 6); g.fillRect(234, 64, 58, 3); const f: RGB = [176, 150, 160]; floor(g, f, 0, r); return { ember: [255, 190, 220], floor: f }; } },
  { name: "Lava Wasteland", build: (g, r) => { gradient(g, [[40, 8, 14], [110, 20, 20], [200, 60, 30], [255, 150, 60]], 0, GROUND); disc(g, 160, 120, 34, [255, 190, 90], false); hills(g, r, 132, 78, [58, 16, 24]); hills(g, r, 144, 40, [34, 10, 16]); for (let i = 0; i < 70; i++) { g.fillStyle = hex(r() < .5 ? [255, 130, 40] : [255, 200, 90]); g.fillRect(Math.floor(r() * SW), 40 + Math.floor(r() * 100), 1, 1); } const f: RGB = [70, 30, 34]; floor(g, f, 1, r); for (let i = 0; i < 18; i++) { g.fillStyle = hex([255, 120, 40]); g.fillRect(Math.floor(r() * SW), GROUND + 4 + Math.floor(r() * 24), 3 + Math.floor(r() * 8), 1); } return { ember: [255, 150, 50], floor: f }; } },
  { name: "Frost Cavern", build: (g, r) => { gradient(g, [[10, 30, 70], [30, 80, 130], [90, 170, 200], [200, 240, 250]], 0, GROUND); for (let i = 0; i < 16; i++) { const x = Math.floor(r() * SW), h = 20 + Math.floor(r() * 40), w = 5 + Math.floor(r() * 6); g.fillStyle = hex([170, 220, 240]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w / 2, h); g.closePath(); g.fill(); } hills(g, r, 134, 60, [120, 180, 220], true); hills(g, r, 146, 34, [70, 120, 170]); stars(g, r, 40, 70); const f: RGB = [150, 200, 228]; floor(g, f, 0, r); return { ember: [200, 240, 255], floor: f }; } },
  { name: "Star Arena", build: (g, r) => { gradient(g, [[6, 6, 24], [18, 14, 56], [50, 24, 90]], 0, GROUND); stars(g, r, 150, 150); disc(g, 70, 70, 28, [120, 150, 230]); disc(g, 76, 64, 5, [150, 180, 255]); disc(g, 250, 50, 12, [250, 170, 110]); for (let i = 0; i < 10; i++) { const x = 20 + i * 30; g.fillStyle = hex([70, 80, 150]); g.fillRect(x, 132 - (i % 3) * 8, 2, 18 + (i % 3) * 8); } const f: RGB = [64, 70, 110]; floor(g, f, 0, r); for (let x = 0; x < SW; x += 16) { g.fillStyle = hex([140, 200, 255]); g.fillRect(x, GROUND + 2, 8, 1); } return { ember: [170, 200, 255], floor: f }; } },
];
/** Stages beyond the eight drawn ones come from the pack: it supplies their names and art. */
export const stageCount = () => Math.max(STAGES.length, stageMeta.names.length);
const stageCache = new Map<number, Stage>();
export function getStage(i: number): Stage {
  const named = stageMeta.names[i];
  i = ((i % STAGES.length) + STAGES.length) % STAGES.length;
  let s = stageCache.get(i);
  if (s) return named ? { ...s, name: named, music: i } : s;
  const c = document.createElement("canvas"); c.width = SW; c.height = SH;
  const g = c.getContext("2d")!, r = mulberry(1000 + i * 77), res = STAGES[i].build(g, r);
  s = { name: STAGES[i].name, img: c, ember: res.ember, floor: res.floor, music: i };
  stageCache.set(i, s);
  return named ? { ...s, name: named } : s;
}
