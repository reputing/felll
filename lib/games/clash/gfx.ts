// Everything on screen is generated: fighters are assembled from shaded shapes each time a new pose is needed (then cached), and stages are painted from seeds.
import { Mask, Pix, hsl, ramp, mulberry, mix, type Ramp, type RGB } from "./gfx-core";
import { SKINS, type Char } from "./roster";

export const FW = 64, FH = 72, OX = 32, OY = 66; // fighter frame size and the feet origin inside it

export interface Pose {
  key: string; bob: number; lean: number; crouch: number;
  hf: [number, number]; hb: [number, number]; // hands, relative to the shoulder (x forward, y down)
  ff: [number, number]; fb: [number, number]; // feet, relative to the ground point under the hip (y up is negative)
  head: [number, number]; face: "n" | "open" | "hurt" | "ko" | "smile"; wa: number; // weapon angle in degrees (0 = forward, -90 = up)
}
const P = (key: string, o: Partial<Pose>): Pose => ({ key, bob: 0, lean: 1, crouch: 0, hf: [8, 7], hb: [5, 9], ff: [5, 0], fb: [-5, 0], head: [0, 0], face: "n", wa: -70, ...o });

/** state + progress -> a pose. `t` is seconds in the state, `p` is 0..1 progress through it. */
export function poseFor(state: string, t: number, p: number, vy = 0): Pose {
  switch (state) {
    case "walk": { const f = Math.floor(t * 11) % 4; const fx = [8, 3, -5, 2][f], bx = [-5, 3, 8, 2][f];
      return P("walk" + f, { bob: f % 2, lean: 2, ff: [fx, f === 1 || f === 3 ? -3 : 0], fb: [bx, f === 3 || f === 1 ? -3 : 0], hf: [8, 8 + (f % 2)], hb: [4, 9] }); }
    case "back": { const f = Math.floor(t * 11) % 4; return P("back" + f, { lean: -1, ff: [-2 + (f % 2) * 3, f % 2 ? -3 : 0], fb: [-9 + (f % 2) * 4, 0], hf: [9, 6], hb: [6, 8] }); }
    case "jump": return vy < 0 ? P("jumpu", { lean: 1, bob: -1, ff: [7, -8], fb: [-4, -6], hf: [9, -4], hb: [-3, -6], head: [0, -1] }) : P("fall", { lean: 0, bob: 1, ff: [6, -4], fb: [-6, -2], hf: [10, -2], hb: [-6, -1] });
    case "punch": return p < .34 ? P("p0", { lean: -2, hf: [-3, 6], hb: [10, 5], ff: [3, 0], fb: [-8, 0] }) : p < .67 ? P("p1", { lean: 4, hf: [20, 3], hb: [-2, 8], ff: [9, 0], fb: [-6, 0], face: "open" }) : P("p2", { lean: 2, hf: [11, 5], hb: [3, 8] });
    case "kick": return p < .35 ? P("k0", { lean: -3, hf: [5, 8], hb: [-4, 8], ff: [2, -9], fb: [-6, 0] }) : p < .7 ? P("k1", { lean: -2, hf: [6, 9], hb: [-5, 7], ff: [24, -22], fb: [-6, 0], face: "open" }) : P("k2", { lean: 0, ff: [8, -6], fb: [-6, 0] });
    case "ki": return p < .45 ? P("e0", { lean: -1, hf: [9, 7], hb: [8, 9], face: "n" }) : p < .75 ? P("e1", { lean: 3, hf: [20, 3], hb: [18, 5], face: "open" }) : P("e2", { lean: 2, hf: [14, 5], hb: [12, 7] });
    case "special": return p < .5 ? P("s0", { lean: -3, crouch: 2, hf: [-4, -3], hb: [-2, -1], ff: [6, 0], fb: [-8, 0], face: "open" }) : p < .85 ? P("s1", { lean: 5, hf: [21, 1], hb: [19, 3], ff: [10, 0], fb: [-8, 0], face: "open" }) : P("s2", { lean: 2, hf: [12, 5], hb: [8, 7] });
    case "rush": return P("rush", { lean: 7, crouch: 2, hf: [20, 4], hb: [-6, 4], ff: [11, -2], fb: [-9, -1], face: "open" });
    case "ult": return p < .6 ? P("u0", { lean: -1, hf: [4, -17], hb: [-1, -17], ff: [6, 0], fb: [-6, 0], face: "open", wa: -100 }) : P("u1", { lean: 6, hf: [22, 0], hb: [20, 2], ff: [11, 0], fb: [-8, 0], face: "open", wa: 0 });
    case "block": return P("block", { crouch: 3, lean: -1, bob: 1, hf: [9, -3], hb: [8, 0], ff: [6, 0], fb: [-6, 0], head: [0, 1] });
    case "hit": return P("hit", { lean: -5, bob: 1, hf: [-1, 12], hb: [-4, 10], ff: [4, 0], fb: [-9, 0], head: [-2, 0], face: "hurt" });
    case "air": return P("air", { lean: -6, hf: [-4, 10], hb: [-6, 8], ff: [-2, -8], fb: [-8, -5], head: [-2, 0], face: "hurt" });
    case "ko": return P("ko", { lean: -8, face: "ko", hf: [-4, 10], hb: [-5, 12], ff: [-2, -4], fb: [-9, 0] });
    case "win": { const f = Math.floor(t * 4) % 2; return P("win" + f, { hf: [10, -22 - f], hb: [3, 9], face: "smile", bob: f }); }
    default: { const f = Math.floor(t * 5) % 4, b = [0, 1, 1, 0][f]; return P("idle" + f, { bob: b, hf: [10, 6 + b], hb: [7, 8 + b], face: "n" }); }
  }
}

function ik(ax: number, ay: number, tx: number, ty: number, l1: number, l2: number, bend: number): [number, number, number, number] {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || .01;
  const max = l1 + l2 - .05; if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const min = Math.abs(l1 - l2) + .05; if (d < min) d = min;
  const a = Math.atan2(dy, dx), c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), e = a + bend * Math.acos(c);
  return [ax + Math.cos(e) * l1, ay + Math.sin(e) * l1, ax + dx, ay + dy];
}

// ---- hair: twelve silhouettes, built from primitives around the head centre ------------------------------------------------
function buildHair(style: number, cx: number, cy: number, w: number, h: number) {
  const F = new Mask(w, h), B = new Mask(w, h);
  const cap = () => { F.ellipse(cx - .5, cy - 1.5, 6.7, 6.2).clipBelow(cy - .4); F.ellipse(cx - 3.4, cy + .8, 3.2, 4.4); };
  const bangs = (k = 1) => { F.tri(cx + 1, cy - 3, cx + 6.4, cy - 3, cx + 3.6, cy + .2 * k); F.tri(cx - 2, cy - 3, cx + 2, cy - 3, cx - .2, cy + .6 * k); };
  switch (style) {
    case 0: cap(); F.tri(cx - 6, cy - 3, cx - 4, cy - 13, cx - 1, cy - 5); F.tri(cx - 3, cy - 6, cx, cy - 15, cx + 2.5, cy - 6); F.tri(cx + 1, cy - 6, cx + 5, cy - 14, cx + 6.5, cy - 3); F.tri(cx - 6, cy - 1, cx - 13, cy - 3, cx - 5, cy - 6); F.tri(cx + 3, cy - 3, cx + 8, cy + 1, cx + 6, cy - 3); break;
    case 1: cap(); bangs(); B.ellipse(cx - 6.5, cy + 5, 3.8, 10); B.rect(cx - 9, cy - 2, cx - 4, cy + 8); break;
    case 2: cap(); bangs(); B.line(cx - 5, cy - 2, cx - 12, cy + 10, 2.3); B.ellipse(cx - 12, cy + 10, 2.6, 3); break;
    case 3: cap(); bangs(); F.rect(cx - 6.7, cy - 2, cx - 3, cy + 5); F.ellipse(cx - 5, cy + 5, 2.4, 1.4); break;
    case 4: F.rect(cx - 3, cy - 9, cx + .5, cy - 3); F.tri(cx - 3, cy - 9, cx - 1.2, cy - 15, cx + .5, cy - 9); F.tri(cx - 5.5, cy - 3, cx - 3, cy - 8, cx - 3, cy - 3); break;
    case 5: cap(); bangs(); B.line(cx - 5, cy - 2, cx - 12, cy + 10, 2.4); B.line(cx - 3, cy - 3, cx - 8, cy + 13, 2.2); break;
    case 6: F.ellipse(cx - 1.4, cy - 3, 9.2, 8.2).clipBelow(cy + 1.2); F.ellipse(cx - 6, cy + 1, 4, 5); break;
    case 7: cap(); F.tri(cx - 2, cy - 5, cx + 9, cy - 2, cx + 1, cy + 2.4); F.tri(cx - 1, cy - 6, cx + 6.5, cy + 2, cx + 3, cy - 2); F.tri(cx - 6, cy - 4, cx - 13, cy - 7, cx - 6, cy - 1); F.tri(cx - 5, cy - 7, cx - 8, cy - 12, cx - 2, cy - 6); break;
    case 8: cap(); F.tri(cx - 3, cy - 6, cx - 15, cy - 9, cx - 5, cy - 2); F.tri(cx - 4, cy - 3, cx - 16, cy, cx - 5, cy + 2); F.tri(cx - 3, cy + 1, cx - 13, cy + 7, cx - 4, cy + 3); F.tri(cx - 2, cy - 7, cx, cy - 15, cx + 3, cy - 6); F.tri(cx + 2, cy - 3, cx + 8, cy + 3, cx + 6, cy - 3); break;
    case 9: cap(); bangs(); F.ellipse(cx - 3, cy - 9, 3.2, 3.2); F.ellipse(cx + 3, cy - 8.5, 3, 3); break;
    case 10: cap(); F.tri(cx + 1, cy - 3, cx + 6.4, cy - 3, cx + 4.4, cy - .6); F.tri(cx - 2, cy - 3, cx + 2, cy - 3, cx, cy - .2); break;
    case 12: break; // bald
    default: F.ellipse(cx - 1, cy - 1, 7.4, 7).clipBelow(cy + 3); F.ellipse(cx - 4, cy + 3, 3.6, 4.6); break; // hood
  }
  return { F, B };
}

export interface Look { skin: Ramp; hair: Ramp; c1: Ramp; c2: Ramp; c1d: Ramp; eye: RGB; eyeD: RGB; acc: Ramp; elem: Ramp; steel: Ramp; dark: RGB }
const looks = new Map<number, Look>();
export function lookOf(ch: Char): Look {
  let l = looks.get(ch.id);
  if (l) return l;
  const sk = SKINS[ch.skin];
  l = {
    skin: ramp(sk[0], sk[1], sk[2]), hair: ramp(ch.hairHue, ch.hairSat, ch.hairL), c1: ramp(...ch.c1), c2: ramp(...ch.c2), c1d: ramp(ch.c1[0], ch.c1[1] * .8, ch.c1[2] * .55),
    eye: hsl(ch.eyeHue, .75, .55), eyeD: hsl(ch.eyeHue, .8, .3), acc: ramp((ch.c2[0] + 40) % 360, .7, .55), elem: ramp(ch.elem.hue, ch.elem.sat, .55), steel: ramp(215, .1, .72), dark: [26, 20, 38],
  };
  looks.set(ch.id, l);
  return l;
}

function drawHead(pix: Pix, ch: Char, L: Look, cx: number, cy: number, face: Pose["face"]) {
  const W = pix.w, H = pix.h, { F, B } = buildHair(ch.hairStyle, cx, cy, W, H);
  const hood = ch.hairStyle === 11, hr = hood ? L.c2 : L.hair;
  pix.layer(B, hr, { shine: true });
  const head = new Mask(W, H).ellipse(cx, cy + .2, 5.6, 5.5).rect(cx - 3, cy + 3, cx + 3, cy + 5.6);
  pix.layer(head, L.skin);
  const e = L.eye, ed = L.eyeD, dk = L.dark, put = (x: number, y: number, c: RGB) => pix.put(Math.round(x), Math.round(y), c);
  for (const ex of [cx - .5, cx + 3]) {
    if (face === "hurt") { put(ex, cy + 1, dk); put(ex + 1, cy + 1, dk); put(ex, cy + 2, dk); put(ex + 1, cy, dk); }
    else if (face === "ko") { put(ex, cy, dk); put(ex + 1, cy + 1, dk); put(ex, cy + 2, dk); put(ex + 1, cy + 2, dk); put(ex + 1, cy, dk); put(ex, cy + 1, dk); }
    else { put(ex, cy, dk); put(ex + 1, cy, dk); put(ex, cy + 1, e); put(ex + 1, cy + 1, e); put(ex, cy + 2, ed); put(ex + 1, cy + 2, dk); put(ex, cy + 1, [255, 255, 255]); }
  }
  const mc: RGB = [150, 50, 70];
  if (face === "open" || face === "hurt") { put(cx + 2, cy + 4, mc); put(cx + 3, cy + 4, mc); put(cx + 2, cy + 5, [90, 20, 40]); put(cx + 3, cy + 5, [90, 20, 40]); }
  else if (face === "smile") { put(cx + 1, cy + 4, mc); put(cx + 2, cy + 5, mc); put(cx + 3, cy + 5, mc); put(cx + 4, cy + 4, mc); }
  else put(cx + 3, cy + 4, mc);
  put(cx - .5, cy + 3, [255, 150, 160]);
  if (ch.hairStyle === 12) { pix.layer(new Mask(W, H).ellipse(cx - .5, cy - 1.5, 5.4, 4).clipBelow(cy - 2.2), L.skin, { noOutline: true }); }
  else if (!hood) pix.layer(F, hr, { shine: true }); else pix.layer(F, L.c2);
  // accessories
  const A = new Mask(W, H);
  switch (ch.acc) {
    case 1: A.rect(cx - 6.4, cy - 3, cx + 6, cy - 1.2); A.tri(cx - 6, cy - 3, cx - 13, cy - 1, cx - 6, cy - 1.2); break; // headband
    case 3: A.tri(cx - 4, cy - 5, cx - 5, cy - 12, cx - 1.5, cy - 6); A.tri(cx + 1.5, cy - 6.5, cx + 4, cy - 12, cx + 5, cy - 4); break; // horns
    case 4: A.tri(cx - 5.5, cy - 4, cx - 4.6, cy - 11, cx - 1, cy - 7); A.tri(cx + 1, cy - 7.5, cx + 4.4, cy - 11, cx + 6, cy - 3.5); break; // cat ears
    case 5: A.ellipse(cx - .5, cy - 12.5, 5.5, 1.8); break; // halo
    case 7: A.tri(cx - 6.5, cy - 3, cx - 12, cy - 7, cx - 12, cy - .5); A.tri(cx - 6.5, cy - 3, cx - 2, cy - 8, cx - 1, cy - 4); break; // bow
    case 8: A.rect(cx - 1.5, cy + 2.2, cx + 6, cy + 5.6); break; // face mask
    case 9: A.ellipse(cx - .5, cy - 4.5, 10, 1.8); A.ellipse(cx - .5, cy - 7, 5.2, 3.4); break; // straw hat
    case 10: A.rect(cx - 6.2, cy - .4, cx + 6, cy + 2.6); break; // blindfold
    case 11: A.ellipse(cx - .5, cy - 4.5, 8.6, 1.6); A.tri(cx - 4.5, cy - 5, cx + 3.5, cy - 5, cx - 1, cy - 13); break; // hat
  }
  if (ch.acc === 5) { A.a.fill(0); const o = new Mask(W, H).ellipse(cx - .5, cy - 12.5, 5.5, 1.9); const i = new Mask(W, H).ellipse(cx - .5, cy - 12.5, 3.4, .5); o.clear(i); pix.layer(o, ch.hairL > .5 ? L.acc : ramp(50, .95, .6), { noOutline: false }); }
  else if (ch.acc === 4) pix.layer(A, L.hair);
  else if (ch.acc === 3) pix.layer(A, L.steel);
  else if (ch.acc === 9) pix.layer(A, ramp(44, .75, .6));
  else if (ch.acc === 10) pix.layer(A, ramp(235, .15, .12));
  else if (ch.acc === 11) pix.layer(A, L.c2);
  else if (ch.acc) pix.layer(A, L.acc);
  if (ch.acc === 2) { for (const ex of [cx - 1.5, cx + 2]) { for (let i = 0; i < 4; i++) { put(ex + i, cy - 1, dk); put(ex + i, cy + 3, dk); } put(ex, cy, dk); put(ex, cy + 1, dk); put(ex, cy + 2, dk); put(ex + 3, cy, dk); put(ex + 3, cy + 1, dk); put(ex + 3, cy + 2, dk); } }
  if (ch.acc === 6) { for (let i = 0; i < 6; i++) put(cx + 1 + i * .6, cy - 3 + i * .9, [150, 40, 50]); }
}

const frames = new Map<string, HTMLCanvasElement>();
/** A fighter pose as a 64x72 canvas facing right, feet at (OX, OY). Cached. */
export function fighterFrame(ch: Char, pose: Pose): HTMLCanvasElement {
  const key = ch.id + ":" + pose.key;
  const hit = frames.get(key);
  if (hit) return hit;
  const L = lookOf(ch), pix = new Pix(FW, FH), g = ch.build === 2 ? 1.12 : ch.build === 0 ? .94 : 1;
  const hipX = OX + pose.lean * .3, hipY = OY - 18 + pose.crouch;
  const sx = hipX + pose.lean, sy = hipY - 13 + pose.bob;
  const hx = sx + 1 + pose.head[0], hy = sy - 8 + pose.head[1];
  const m = () => new Mask(FW, FH);
  const o = ch.outfit, sleeve = o === 5 ? L.skin : o === 1 ? L.c2 : L.c1, glove = o === 1 || o === 3 || o === 6 ? L.c2 : L.skin, pants = o === 5 ? L.c2 : L.c2, boots = o === 3 || o === 0 ? L.c1d : L.c1d;
  const arm = (hand: [number, number], dx: number, back: boolean) => {
    const [ex, ey, px, py] = ik(sx + dx, sy + 1, sx + dx + hand[0], sy + 1 + hand[1], 7, 7, 1);
    const up = m().line(sx + dx, sy + 1, ex, ey, 1.7 * g), lo = m().line(ex, ey, px, py, 1.5 * g), hd = m().ellipse(px, py, 2, 2);
    pix.layer(up, back ? ramp(...[sleeve === L.skin ? SKINS[ch.skin] : sleeve === L.c2 ? ch.c2 : ch.c1].flat() as [number, number, number]) : sleeve);
    pix.layer(lo, glove); pix.layer(hd, o === 1 || o === 3 ? L.c2 : L.skin);
    return [px, py] as const;
  };
  const leg = (foot: [number, number], dx: number) => {
    const [kx, ky, fx, fy] = ik(hipX + dx, hipY, hipX + foot[0], OY + foot[1], 9, 9, -1);
    pix.layer(m().line(hipX + dx, hipY, kx, ky, 2.3 * g), pants); pix.layer(m().line(kx, ky, fx, fy - 1, 2 * g), o === 5 ? L.skin : pants);
    pix.layer(m().rect(fx - 2, fy - 2, fx + 3.5, fy + .4).rect(fx - 2, fy - 4, fx + 0.5, fy - 1), boots);
  };
  // cloak/scarf behind everything
  const wave = Math.sin(pose.bob * 2 + pose.lean) * 1.5;
  if (o === 4) pix.layer(m().tri(hipX - 3, hipY - 12, hipX - 2 - pose.lean * .6, OY - 4 + wave, hipX - 11 - pose.lean, OY - 8), L.c1);
  if (o === 6) pix.layer(m().tri(sx - 2, sy - 3, sx - 3 - pose.lean * .5, OY - 6 + wave, sx - 13 - pose.lean, OY - 12 + wave), ramp(0, 0, .93));
  if (o === 1) { pix.layer(m().line(sx - 1, sy - 3, sx - 9 - pose.lean, sy + 1 + wave, 1.4), L.c1); pix.layer(m().line(sx - 9 - pose.lean, sy + 1 + wave, sx - 14 - pose.lean, sy + 4 - wave, 1.2), L.c1); }
  arm(pose.hb, -2, true);
  leg(pose.fb, -1.5);
  // torso
  const tr = ch.build === 2 ? 5.2 : ch.build === 0 ? 3.8 : 4.5;
  const torso = m().line(sx, sy + 1.5, hipX, hipY - 3, tr);
  pix.layer(torso, o === 1 ? L.c2 : o === 3 ? L.c2 : L.c1, { shine: o === 4 });
  if (o === 0 || o === 4 || o === 6) pix.layer(m().rect(hipX - tr, hipY - 5, hipX + tr, hipY - 2.5), L.c2);
  if (o === 6) pix.layer(m().ellipse(sx + 1, sy + 3, 2.4, 2.4), L.c2);
  if (o === 0 || o === 2) pix.layer(m().tri(sx - 2, sy - 3.5, sx + 3, sy - 3.5, sx + .5, sy + 2.5), L.skin, { noOutline: true });
  if (o === 2) pix.layer(m().rect(sx - .5, sy - 1, sx + 1.5, sy + 5), L.c2);
  if (o === 3) { pix.layer(m().rect(sx - 2, sy, sx + 4, sy + 6), L.c1); pix.layer(m().ellipse(sx + 2, sy + 1, 3.6, 2.6), L.c1); pix.layer(m().ellipse(sx - 3, sy + 1, 3.2, 2.4), L.c1); }
  if (o === 5) pix.layer(m().rect(sx - tr, sy - 2, sx + tr, sy + 2), L.skin, { noOutline: true });
  leg(pose.ff, 1.5);
  drawHead(pix, ch, L, hx, hy, pose.face);
  const hand = arm(pose.hf, 2, false);
  // weapon in the front hand
  const wa = pose.wa * Math.PI / 180, wx = Math.cos(wa), wy = Math.sin(wa);
  const long = ch.arch === "sword" ? 17 : ch.arch === "mage" ? 22 : ch.arch === "dark" ? 24 : 0;
  if (long) {
    const bx = hand[0] - wx * 4, by = hand[1] - wy * 4, tx = hand[0] + wx * long, ty = hand[1] + wy * long;
    if (ch.arch === "sword") { pix.layer(m().line(hand[0] + wx * 2, hand[1] + wy * 2, tx, ty, .9), L.steel, { noOutline: false }); pix.layer(m().line(bx, by, hand[0] + wx * 1, hand[1] + wy * 1, 1.3), L.c2); pix.layer(m().line(hand[0] + wx * 2 - wy * 2.5, hand[1] + wy * 2 + wx * 2.5, hand[0] + wx * 2 + wy * 2.5, hand[1] + wy * 2 - wx * 2.5, .9), L.acc); }
    else if (ch.arch === "mage") { pix.layer(m().line(bx, by, tx, ty, .9), L.c2); pix.layer(m().ellipse(tx, ty, 2.4, 2.4), L.elem, { shine: true }); }
    else { pix.layer(m().line(bx, by, tx, ty, .9), L.c2); pix.layer(m().tri(tx, ty, tx + (-wy) * -9 + wx * 3, ty - wx * -9 + wy * 3, tx + wx * 1, ty + wy * 1 - 1), L.steel); pix.layer(m().tri(tx - wx * 6, ty - wy * 6, tx + wy * 10 - wx * 2, ty - wx * 10 - wy * 2, tx + wx * 2, ty + wy * 2), L.steel); }
  }
  const c = pix.canvas();
  frames.set(key, c);
  return c;
}

const tints = new Map<HTMLCanvasElement, HTMLCanvasElement>();
/** A solid-colour copy of a sprite (hit flashes, afterimages). */
export function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const key = src; const cacheKey = color;
  const m = (src as unknown as { _s?: Record<string, HTMLCanvasElement> });
  m._s = m._s || {};
  if (m._s[cacheKey]) return m._s[cacheKey];
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
  const g = c.getContext("2d")!; g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  void key; void tints;
  return (m._s[cacheKey] = c);
}

const heads = new Map<number, HTMLCanvasElement>();
/** A 28x28 portrait (head and hair) used by the roster grid, the HUD and the ultimate cut-in. */
export function portrait(ch: Char): HTMLCanvasElement {
  let c = heads.get(ch.id);
  if (c) return c;
  const pix = new Pix(28, 28); drawHead(pix, ch, lookOf(ch), 13, 15, "n");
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
export const STAGE_COUNT = STAGES.length;
const stageCache = new Map<number, Stage>();
export function getStage(i: number): Stage {
  i = ((i % STAGES.length) + STAGES.length) % STAGES.length;
  let s = stageCache.get(i);
  if (s) return s;
  const c = document.createElement("canvas"); c.width = SW; c.height = SH;
  const g = c.getContext("2d")!, r = mulberry(1000 + i * 77), res = STAGES[i].build(g, r);
  s = { name: STAGES[i].name, img: c, ember: res.ember, floor: res.floor, music: i };
  stageCache.set(i, s);
  return s;
}
