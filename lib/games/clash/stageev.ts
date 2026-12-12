// Stage events: the arenas do things. Each stage in public/clash/roster.json carries 1 to 3 events (push, strike, shift, collapse,
// rise, sink, cut, debuff, buff, crowd). Every event is one cycle: wait, a one second TELL (a shadow or glow, so nobody is surprised),
// then it is live for a few seconds. They hit both fighters by the same rule, nothing does more than 14 damage, and a jump or a
// step away avoids all of them. The match asks the director for the few numbers that change fighting (speed, friction, conveyor) and
// lets it draw its warnings and art in front of and behind the fighters.
import { rand } from "./rng";
import { img } from "./assets";

export interface StageEv {
  type: "push" | "strike" | "shift" | "collapse" | "rise" | "sink" | "cut" | "debuff" | "buff" | "crowd";
  every?: number; tell: number; secs?: number; damage: number; knockback?: number; from?: "left" | "right" | "top" | "bottom"; dir?: "left" | "right" | "up" | "down";
  px?: number; zone?: [number, number]; effect?: string; amount?: number; prop?: string; collapse?: [number, number]; trigger?: string;
  art_file?: string; art_frames?: number; art_fps?: number; art_w?: number; art_h?: number;
}
export interface StageAnim { name: string; file: string; frames: number; fps: number; x: number; y: number; w: number; h: number }
export interface StageDef { id: number; name: string; surface: string; anim?: StageAnim[]; events?: StageEv[]; objects: { id: string }[] }

/** What the director needs from the match. */
export interface StageCtx {
  fs: { x: number; y: number; combo: number; vy: number; grounded: boolean; state: string }[];
  ground: number;
  hit(i: number, dmg: number, fromX: number, launch: number, kb: number): void;
  popup(x: number, y: number, t: string, c: string): void;
  sfx(n: string): void; shake(n: number): void; flash(rgb: string, a: number): void; breakProp(id: string): void; hop(i: number, vy: number): void;
}

type Rt = { d: StageEv; st: "wait" | "tell" | "live"; t: number; next: number; x: number; fired: boolean; hit: Set<number> };
const LABEL: Record<string, [string, string]> = {
  push: ["SWEEP!", "#ff9f5c"], strike: ["LOOK OUT!", "#ff6f8a"], shift: ["THE FLOOR MOVES!", "#ffd86b"], collapse: ["IT'S COMING DOWN!", "#ff9f5c"], rise: ["RISING!", "#7fe8ff"],
  sink: ["SINKING!", "#e0c27a"], cut: ["LIGHTS OUT!", "#c9b8ff"], debuff: ["HAZARD ZONE!", "#c9b8ff"], buff: ["POWER ZONE!", "#6fe08a"], crowd: ["THE CROWD!", "#ffd86b"],
};
const SURF_TINT: Record<string, string> = { water: "rgba(80,170,240,.38)", sand: "rgba(214,178,100,.4)", ice: "rgba(190,235,255,.35)", stone: "rgba(150,140,160,.3)", grass: "rgba(90,170,90,.3)", metal: "rgba(150,170,190,.3)", glass: "rgba(190,200,255,.3)", wood: "rgba(170,120,70,.3)" };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class StageDirector {
  private evs: Rt[]; private clock = 0; bigHit = false; private cool = 0;
  constructor(private def: StageDef, private rnd: () => number = rand) {
    this.evs = (def.events ?? []).filter((e) => e.every || e.trigger).map((d) => ({ d, st: "wait", t: 0, next: (d.every ?? 14) * (.5 + this.rnd() * .4) + 3, x: 0, fired: false, hit: new Set() }));
    // start fetching every strip now so the first event is not a pop-in
    for (const a of def.anim ?? []) img(`stages/${def.id}/${a.file}`);
    for (const e of def.events ?? []) if (e.art_file) img(`stages/${def.id}/${e.art_file}`);
  }
  private live(type: StageEv["type"]) { return this.evs.filter((r) => r.d.type === type && r.st === "live"); }

  update(dt: number, c: StageCtx) {
    this.clock += dt; this.cool = Math.max(0, this.cool - dt);
    for (const r of this.evs) {
      const d = r.d;
      if (r.st === "wait") {
        const trig = d.trigger;
        if (trig) {
          if (this.cool > 0 || r.next > 0 && (r.next -= dt) > 0) continue;
          const ok = trig === "big_hit" ? this.bigHit : trig.startsWith("combo") ? c.fs.some((f) => f.combo >= 8) : false;
          if (!ok) continue;
        } else { r.next -= dt; if (r.next > 0) continue; }
        this.bigHit = false; r.st = "tell"; r.t = 0; r.fired = false; r.hit.clear();
        // strikes and crowd throws pick a fighter's spot now and keep it: that is the marker the player sees
        const f = c.fs[Math.floor(this.rnd() * c.fs.length)];
        r.x = d.type === "strike" || d.type === "crowd" ? clamp(f.x, 30, 290) : d.type === "collapse" && d.collapse ? (d.collapse[0] + d.collapse[1]) / 2 : 0;
        const [lab, col] = LABEL[d.type]; c.popup(160, 28, lab, col); c.sfx("charge");
        if (d.type === "shift" && (d.dir === "up" || d.dir === "down")) c.shake(1);
        continue;
      }
      r.t += dt;
      if (r.st === "tell") {
        if (r.t >= d.tell) { r.st = "live"; r.t = 0; this.start(r, c); }
        continue;
      }
      this.run(r, dt, c);
      const secs = d.type === "strike" || d.type === "collapse" || d.type === "crowd" ? .6 : (d.secs ?? 3);
      if (r.t >= secs) { r.st = "wait"; r.next = (d.every ?? 14) * (.9 + this.rnd() * .2); if (d.trigger) this.cool = d.every ?? 12; }
    }
  }
  private start(r: Rt, c: StageCtx) {
    const d = r.d;
    if (d.type === "shift" && (d.dir === "up" || d.dir === "down")) c.fs.forEach((f, i) => { if (f.grounded) c.hop(i, 150); });
    if (d.type === "cut") c.flash("20,10,40", .5);
    if (d.type === "push" || d.type === "collapse") c.shake(3);
  }
  private run(r: Rt, dt: number, c: StageCtx) {
    const d = r.d, dmg = Math.min(14, d.damage);
    if (d.type === "push") {
      // the hand crosses the arena; whoever stands in it (on the ground) is hit once and thrown the way it is going
      const k = r.t / (d.secs ?? 1.4), dirv = d.from === "left" ? 1 : -1, hx = d.from === "left" ? -20 + 360 * k : 340 - 360 * k;
      c.fs.forEach((f, i) => { if (!r.hit.has(i) && Math.abs(f.x - hx) < 22 && f.y > c.ground - 30) { r.hit.add(i); c.hit(i, dmg, f.x - dirv * 12, 70, clamp((d.knockback ?? 20) * 9, 150, 300)); } });
    } else if (d.type === "strike" || d.type === "crowd") {
      if (!r.fired && r.t >= .2) {
        r.fired = true; c.shake(3); c.sfx("boom");
        c.fs.forEach((f, i) => { if (Math.abs(f.x - r.x) < 22 && f.y > c.ground - 36) c.hit(i, dmg || 8, r.x, 130, 90); });
      }
    } else if (d.type === "collapse") {
      if (!r.fired && r.t >= .2) {
        r.fired = true; c.shake(4); c.sfx("boom"); if (d.prop) c.breakProp(d.prop);
        const [x0, x1] = d.collapse ?? [r.x - 20, r.x + 20];
        c.fs.forEach((f, i) => { if (f.x > x0 - 10 && f.x < x1 + 10 && f.y > c.ground - 40) c.hit(i, dmg, (x0 + x1) / 2, 150, 110); });
      }
    }
  }

  // ---- numbers the fight reads ----
  /** Walk speed multiplier where a fighter stands. */
  speedMul(x: number) {
    let m = 1;
    for (const r of this.evs) if (r.st === "live") {
      const d = r.d, inZone = !d.zone || (x >= d.zone[0] && x <= d.zone[1]);
      if (d.type === "debuff" && d.effect === "slow" && inZone) m *= 1 - (d.amount ?? .2);
      else if (d.type === "buff" && d.effect === "speed" && inZone) m *= 1 + (d.amount ?? .2);
      else if (d.type === "rise") m *= .78;
      else if (d.type === "sink" && inZone) m *= .7;
    }
    return m;
  }
  /** 1 on normal floor; below 1 where the floor is slippery (less friction). */
  slick(x: number) {
    for (const r of this.evs) if (r.st === "live" && r.d.type === "debuff" && r.d.effect === "slippery" && (!r.d.zone || (x >= r.d.zone[0] && x <= r.d.zone[1]))) return .2;
    return 1;
  }
  /** Sideways drift of the floor in px/s while a left or right shift is live. */
  conveyor() { let v = 0; for (const r of this.live("shift")) if (r.d.dir === "left" || r.d.dir === "right") v += (r.d.dir === "left" ? -1 : 1) * (r.d.px ?? 25) * 2.4 * Math.min(1, r.t * 3, (( r.d.secs ?? 3) - r.t) * 3); return v; }
  /** How far the whole scene is heaved up or down, in px (an up or down shift). */
  heave() { let y = 0; for (const r of this.live("shift")) if (r.d.dir === "up" || r.d.dir === "down") y += (r.d.dir === "up" ? -1 : 1) * (r.d.px ?? 20) * .45 * Math.sin(Math.PI * Math.min(1, r.t / (r.d.secs ?? 3))); return y; }
  /** How far the backdrop has scrolled (shifts), wrapped to the picture. */
  scroll = 0;
  tick(dt: number) { this.scroll = (this.scroll + this.conveyor() * .4 * dt) % 320; }

  // ---- drawing ----
  private strip(g: CanvasRenderingContext2D, file: string, frames: number, fps: number, x: number, y: number, w: number, h: number, flip = false, t = this.clock) {
    const im = img(`stages/${this.def.id}/${file}`); if (!im || !im.complete || !im.naturalWidth) return;
    const f = Math.floor(t * fps) % Math.max(1, frames), fw = im.naturalWidth / Math.max(1, frames);
    g.save(); if (flip) { g.translate(x + w, y); g.scale(-1, 1); g.drawImage(im, f * fw, 0, fw, im.naturalHeight, 0, 0, w, h); } else g.drawImage(im, f * fw, 0, fw, im.naturalHeight, x, y, w, h);
    g.restore();
  }
  /** Ambient loops and floor effects, behind the fighters. */
  drawBack(g: CanvasRenderingContext2D, ground: number) {
    for (const a of this.def.anim ?? []) this.strip(g, a.file, a.frames, a.fps, a.x, a.y, a.w, a.h);
    const tint = SURF_TINT[this.def.surface] ?? "rgba(150,150,170,.3)";
    for (const r of this.evs) {
      const d = r.d;
      if (d.type === "rise" && r.st !== "wait") { const k = r.st === "live" ? Math.min(1, r.t / 1.2, ((d.secs ?? 4) - r.t) / 1.2) : r.t / d.tell * .3, h = (d.px ?? 14) * k; g.fillStyle = "rgba(80,170,240,.42)"; g.fillRect(0, ground - h + 1, 320, h + 30); g.fillStyle = "rgba(220,245,255,.5)"; g.fillRect(0, ground - h + 1, 320, 1); }
      if ((d.type === "sink" || d.type === "debuff" || d.type === "buff") && r.st !== "wait" && d.zone) {
        const a = r.st === "tell" ? .35 + .35 * Math.sin(r.t * 18) : 1;
        g.globalAlpha = Math.max(0, a) * (d.type === "buff" ? 1 : 1);
        g.fillStyle = d.type === "buff" ? "rgba(110,230,140,.35)" : d.type === "sink" ? "rgba(214,178,100,.45)" : tint;
        g.fillRect(d.zone[0], ground - 6, d.zone[1] - d.zone[0], 12); g.globalAlpha = 1;
        if (r.st === "live") for (let i = 0; i < 4; i++) { g.fillStyle = d.type === "buff" ? "#b5ffc9" : "#e8e0ff"; g.fillRect(d.zone[0] + ((i * 37 + this.clock * 24) % (d.zone[1] - d.zone[0])), ground - 8 - (i * 7 + this.clock * 20) % 14, 1, 2); }
      }
    }
  }
  /** Warnings and the event art, in front of the fighters. */
  drawFront(g: CanvasRenderingContext2D, ground: number, fighters: { x: number }[]) {
    for (const r of this.evs) {
      if (r.st === "wait") continue;
      const d = r.d, tell = r.st === "tell", k = tell ? r.t / d.tell : 1, pulse = .5 + .5 * Math.sin(r.t * 22);
      if (d.type === "push") {
        const left = d.from === "left";
        if (tell) { g.fillStyle = `rgba(30,10,20,${.18 + .32 * k})`; g.fillRect(left ? 0 : 320 - 70 * k, 20, 70 * k, ground - 20); g.fillStyle = `rgba(255,120,80,${.4 + .4 * pulse})`; g.fillRect(left ? 0 : 318, 24, 2, ground - 24); }
        else if (d.art_file) { const hx = left ? -20 + 360 * (r.t / (d.secs ?? 1.4)) : 340 - 360 * (r.t / (d.secs ?? 1.4)); this.strip(g, d.art_file, d.art_frames ?? 6, d.art_fps ?? 8, hx - 32, ground - (d.art_h ?? 48) + 6, d.art_w ?? 64, d.art_h ?? 48, !left, r.t); }
      } else if (d.type === "strike" || d.type === "crowd") {
        if (tell) { g.fillStyle = `rgba(20,0,20,${.25 + .35 * k})`; g.beginPath(); g.ellipse(r.x, ground + 1, 10 + 14 * k, 3 + 3 * k, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = `rgba(255,90,110,${.4 + .5 * pulse})`; g.fillRect(r.x - 1, ground - 18, 2, 12); g.fillRect(r.x - 1, ground - 3, 2, 2); }
        else if (d.art_file) { const fall = Math.min(1, r.t / .2), w = d.art_w ?? 64, h = d.art_h ?? 48; this.strip(g, d.art_file, d.art_frames ?? 6, d.art_fps ?? 8, r.x - w / 2, ground - h + 4 - (1 - fall) * 90, w, h, false, r.t); }
      } else if (d.type === "collapse" && d.collapse) {
        const [x0, x1] = d.collapse;
        if (tell) { g.fillStyle = `rgba(255,90,60,${.15 + .3 * pulse})`; g.fillRect(x0, ground - 36, x1 - x0, 36); g.fillStyle = `rgba(255,220,180,${.5 + .5 * pulse})`; g.fillRect(x0, ground, x1 - x0, 1); }
        else if (d.art_file) this.strip(g, d.art_file, d.art_frames ?? 6, d.art_fps ?? 8, (x0 + x1) / 2 - (d.art_w ?? 64) / 2, ground - (d.art_h ?? 48) + 4, d.art_w ?? 64, d.art_h ?? 48, false, r.t);
      } else if (d.type === "shift") {
        if (tell) { g.strokeStyle = `rgba(255,216,107,${.3 + .6 * pulse})`; g.lineWidth = 2; g.strokeRect(1, 1, 318, 178); }
        const dir = d.dir === "left" ? -1 : d.dir === "right" ? 1 : 0;
        if (!tell && dir) for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(((i * 61 + this.clock * 160 * dir) % 320 + 320) % 320, ground + 4 + (i % 3) * 5, 14, 1); }
      } else if (d.type === "cut") {
        const a = tell ? .3 * k : Math.min(.7, r.t * 3, ((d.secs ?? 3) - r.t) * 3);
        g.fillStyle = `rgba(10,4,24,${Math.max(0, a)})`; g.beginPath(); g.rect(0, 0, 320, 180); if (!tell) for (const f of fighters) { g.moveTo(f.x + 30, ground - 24); g.arc(f.x, ground - 24, 30, 0, Math.PI * 2, true); } g.fill("evenodd");
        if (tell) { g.strokeStyle = `rgba(200,160,255,${.4 + .5 * pulse})`; g.lineWidth = 1; for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(160, 90, i * 30 * k, 0, Math.PI * 2); g.stroke(); } }
      } else if (d.type === "sink" || d.type === "rise") {
        if (tell && d.type === "sink" && d.zone) { g.fillStyle = `rgba(255,230,160,${.15 + .3 * pulse})`; g.fillRect(d.zone[0], ground - 2, d.zone[1] - d.zone[0], 4); }
      }
      if (!tell && d.art_file && (d.type === "debuff" || d.type === "buff" || d.type === "sink" || d.type === "rise" || d.type === "cut" || d.type === "shift") && d.zone) { const z = d.zone; this.strip(g, d.art_file, d.art_frames ?? 6, d.art_fps ?? 8, (z[0] + z[1]) / 2 - (d.art_w ?? 64) / 2, ground - (d.art_h ?? 48) + 4, d.art_w ?? 64, d.art_h ?? 48, false, r.t); }
    }
  }
}
