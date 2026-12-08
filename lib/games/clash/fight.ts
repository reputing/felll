// The fight itself: fighters, hit resolution (block, parry, throw), projectiles, beams, ultimates with their cut-ins, the CPU, and the HUD.
// Everything runs on a 320x180 logical canvas at a fixed 60 Hz step.
import { GROUND, SW, SH, getStage, fighterFrame, poseFor, portrait, silhouette, OX, OY, type Stage } from "./gfx";
import { hsl, css } from "./gfx-core";
import { SKINS, type Char } from "./roster";
import { drawCutscene } from "./cutscenes";
import { text, textC, textW } from "./font";
import { blastMove, kickMove, punchMove, specialMove, ultMove, throwMove, type Move, type Ev, type Shape } from "./moves";
import { keyName, type Settings } from "./settings";
import { newInp, BUFFER, type Inp, type Input } from "./input";
import type { Audio8 } from "./audio";

const G = 900, WALL_L = 14, WALL_R = 306;
type St = "idle" | "walk" | "back" | "jump" | "block" | "punch" | "kick" | "blast" | "special" | "ult" | "throw" | "dash" | "hit" | "air" | "down" | "ko" | "win";
const FREE: St[] = ["idle", "walk", "back", "jump", "block"];
const rnd = (a = 1) => Math.random() * a;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const shrink = (v: number, d: number) => (Math.abs(v) <= d ? 0 : v - Math.sign(v) * d);

interface Hit { dmg: number; kb: number; stun: number; hs?: number; heavy?: boolean; launch?: number; unb?: boolean; chip?: number; drain?: number; throw?: boolean }
interface AI { think: number; dir: -1 | 0 | 1; block: number; seen: number; jumpWait: number }
type HitEv = Extract<Ev, { k: "hit" }>;

class Fighter {
  x = 0; y = GROUND; vx = 0; vy = 0; face: 1 | -1 = 1;
  maxHp: number; hp: number; ghost: number; ki = 100; meter = 0;
  state: St = "idle"; t = 0; move: Move | null = null; evI = 0; stun = 0; inv = 0; flash = 0; flashCol = "#fff"; connected = false; serial = 0;
  active: { ev: HitEv; until: number }[] = [];
  dashV = 0; dashT = 0; afterT = 0;
  gotHit = 0; combo = 0; comboT = 0; comboPop = 0;
  parryT = 0; parryCd = 0; glow = 0; aura = 0;
  tap = { left: -9, right: -9 };
  ai: AI | null = null; inp: Inp = newInp();
  mv: { punch: Move; kick: Move; blast: Move; special: Move; ult: Move };
  col: { b: string; l: string; d: string; w: string };
  constructor(public ch: Char, public pl: 0 | 1) {
    this.maxHp = this.hp = this.ghost = Math.round(ch.hp * 1.0);
    this.mv = { punch: punchMove, kick: kickMove, blast: blastMove(ch), special: specialMove(ch), ult: ultMove(ch) };
    const c = (l: number, s = 1) => { const r = hsl(ch.elem.hue, Math.min(1, ch.elem.sat * s), l); return `rgb(${r[0]},${r[1]},${r[2]})`; };
    this.col = { b: c(.58), l: c(.8, .8), d: c(.34), w: c(.95, .3) };
  }
  get grounded() { return this.y >= GROUND; }
  get free() { return FREE.includes(this.state); }
}

interface Proj { owner: Fighter; x: number; y: number; vx: number; vy: number; dmg: number; r: number; shape: Shape; life: number; pierce: boolean; homing: boolean; heavy: boolean; hit: boolean; t: number; ult: boolean }
interface Beam { owner: Fighter; oy: number; len: number; h: number; d: number; dmg: number; tick: number; acc: number; t: number }
interface Haz { kind: "pillar" | "meteor"; owner: Fighter; x: number; t: number; delay: number; dmg: number; w: number; done: boolean; sx: number }
interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number }
interface Fx { kind: "slash" | "ring" | "star" | "text"; x: number; y: number; t: number; max: number; a: number; c: string; r?: number; s?: string }
interface Ghost { img: HTMLCanvasElement; x: number; y: number; face: number; t: number; max: number }

export interface MatchOpts { chars: [Char, Char]; cpu: [boolean, boolean]; stage: number; settings: Settings; audio: Audio8; input: Input; onEnd: (winner: -1 | 0 | 1) => void }

export class Match {
  fs: [Fighter, Fighter];
  projs: Proj[] = []; beams: Beam[] = []; haz: Haz[] = []; parts: Part[] = []; fxs: Fx[] = []; ghosts: Ghost[] = [];
  phase: "intro" | "fight" | "ko" | "roundend" | "done" = "intro"; pt = 0; round = 1; wins: [number, number] = [0, 0];
  timer: number; clock = 0; hitstop = 0; slow = 1; slowT = 0; shake = 0; flashA = 0; flashC = "255,255,255";
  cine: { f: Fighter; t: number; dur: number } | null = null; domain: { owner: Fighter; t: number } | null = null; crack: { x: number; y: number; t: number } | null = null;
  roundWinner: -1 | 0 | 1 | 2 = -1; banner = ""; bannerT = 0; stage: Stage; matchWinner: -1 | 0 | 1 = -1; ended = false; sfxFlag = 0;
  private embers: Part[] = [];

  constructor(public o: MatchOpts) {
    this.fs = [new Fighter(o.chars[0], 0), new Fighter(o.chars[1], 1)];
    for (let i = 0; i < 2; i++) { if (o.cpu[i]) this.fs[i].ai = { think: .5, dir: 0, block: 0, seen: -1, jumpWait: 0 }; else this.fs[i].inp = o.input.inp[i]; }
    this.stage = getStage(o.stage); this.timer = o.settings.time || 99;
    for (let i = 0; i < 40; i++) this.embers.push({ x: rnd(SW), y: rnd(SH), vx: (rnd() - .5) * 8, vy: -4 - rnd(10), life: rnd(5), max: 5, c: "", s: 1, g: 0 });
    this.resetRound();
  }
  private get st() { return this.o.settings; }
  private sfx = (n: Parameters<Audio8["sfx"]>[0]) => this.o.audio.sfx(n);
  private other(f: Fighter) { return this.fs[1 - f.pl]; }

  resetRound() {
    const [a, b] = this.fs;
    for (const f of this.fs) {
      f.x = f.pl === 0 ? 100 : 220; f.y = GROUND; f.vx = f.vy = 0; f.face = f.pl === 0 ? 1 : -1; f.hp = f.ghost = f.maxHp; f.ki = 100; f.state = "idle"; f.t = 0; f.move = null; f.active = [];
      f.stun = 0; f.inv = 0; f.flash = 0; f.dashT = 0; f.gotHit = 0; f.combo = 0; f.comboT = 0; f.parryT = 0; f.parryCd = 0; f.aura = 0; f.glow = 0;
    }
    void a; void b;
    this.projs = []; this.beams = []; this.haz = []; this.fxs = []; this.ghosts = []; this.domain = null; this.crack = null; this.cine = null;
    this.phase = "intro"; this.pt = 0; this.timer = this.st.time || 99; this.roundWinner = -1; this.slow = 1; this.slowT = 0; this.sfxFlag = 0;
    this.banner = `ROUND ${this.round}`; this.bannerT = 0;
  }

  // ---------------------------------------------------------------- update ------------------------------------------------
  update(dt: number) {
    this.clock += dt;
    this.updateParts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 2.2);
    if (this.cine) { this.cine.t += dt; if (this.cine.t >= this.cine.dur) { this.cine = null; this.flashA = .7; this.shake = Math.max(this.shake, 2); this.sfx("boom"); } return; }
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    if (this.slowT > 0) { this.slowT -= dt; this.slow = .35; } else this.slow = 1;
    const sdt = dt * this.slow;
    this.pt += dt; this.bannerT += dt;

    if (this.phase === "intro") {
      if (this.sfxFlag === 0) { this.sfxFlag = 1; this.sfx("round"); }
      if (this.pt > 1.3 && this.sfxFlag === 1) { this.sfxFlag = 2; this.sfx("fight"); this.banner = "FIGHT!"; this.bannerT = 0; }
      if (this.pt > 1.95) { this.phase = "fight"; this.pt = 0; }
    }
    const ctrl = this.phase === "fight";
    for (const f of this.fs) this.step(f, this.other(f), sdt, ctrl);
    this.pushApart();
    this.updateProjs(sdt); this.updateBeams(sdt); this.updateHaz(sdt);
    for (const f of this.fs) { f.ghost = f.ghost > f.hp ? Math.max(f.hp, f.ghost - 18 * sdt) : f.hp; if (f.comboT <= 0) f.combo = 0; }
    this.ambient(sdt);

    if (this.phase === "fight" && this.st.time > 0) {
      this.timer -= dt;
      if (this.timer <= 0) { this.timer = 0; this.timeUp(); }
    }
    if (this.phase === "ko" && this.pt > 2.3) {
      this.phase = "roundend"; this.pt = 0;
      const w = this.roundWinner;
      if (w === 2) { this.wins[0]++; this.wins[1]++; } else if (w >= 0) this.wins[w as 0 | 1]++;
      for (const f of this.fs) if (w === 2 || f.pl === w) { if (f.state !== "ko") { f.state = "win"; f.t = 0; f.move = null; f.vx = 0; } }
      const need = this.st.rounds;
      if (this.wins[0] >= need || this.wins[1] >= need) {
        this.matchWinner = this.wins[0] === this.wins[1] ? -1 : this.wins[0] > this.wins[1] ? 0 : 1;
        this.banner = this.matchWinner < 0 ? "DRAW GAME" : `${this.fs[this.matchWinner as 0 | 1].ch.name} WINS`; this.bannerT = 0;
      } else { this.banner = w === 2 || w < 0 ? "DRAW" : `${this.fs[w as 0 | 1].ch.name} TAKES IT`; this.bannerT = 0; }
    }
    if (this.phase === "roundend") {
      const over = this.wins[0] >= this.st.rounds || this.wins[1] >= this.st.rounds;
      if (this.pt > (over ? 3 : 2.1)) {
        if (over) { this.phase = "done"; if (!this.ended) { this.ended = true; this.o.onEnd(this.matchWinner); } }
        else { this.round++; this.resetRound(); }
      }
    }
  }

  private timeUp() {
    const [a, b] = this.fs, pa = a.hp / a.maxHp, pb = b.hp / b.maxHp;
    this.roundWinner = Math.abs(pa - pb) < .002 ? 2 : pa > pb ? 0 : 1;
    this.phase = "ko"; this.pt = 0; this.banner = "TIME UP"; this.bannerT = 0; this.sfx("ko");
    for (const f of this.fs) { f.move = null; f.active = []; this.beams = this.beams.filter((x) => x.owner !== f); }
  }

  // ---------------------------------------------------------------- fighter step ------------------------------------------
  private step(f: Fighter, o: Fighter, dt: number, ctrl: boolean) {
    f.t += dt; f.inv = Math.max(0, f.inv - dt); f.flash = Math.max(0, f.flash - dt); f.parryT = Math.max(0, f.parryT - dt);
    f.parryCd = Math.max(0, f.parryCd - dt); f.comboT -= dt; f.comboPop = Math.max(0, f.comboPop - dt); f.glow = Math.max(0, f.glow - dt); f.aura = Math.max(0, f.aura - dt);
    if (f.ai && ctrl) this.think(f, o, dt);
    if (f.free) { f.gotHit = 0; if (f.state !== "block" || f.t > 0) f.ki = Math.min(100, f.ki + 7 * dt); }
    if (ctrl || f.move) f.meter = Math.min(100, f.meter + .8 * dt);

    switch (f.state) {
      case "idle": case "walk": case "back": case "jump": case "block": if (ctrl) this.control(f, o); else { if (f.grounded) { f.vx = 0; f.state = "idle"; } } break;
      case "punch": case "kick": case "blast": case "special": case "ult": case "throw": this.runMove(f, o, dt); break;
      case "dash":
        if (ctrl && f.t > .12) this.tryAttack(f, o, true);
        if (f.t >= .3 && f.state === "dash") { f.state = f.grounded ? "idle" : "jump"; f.t = 0; }
        break;
      case "hit": f.stun -= dt; if (f.stun <= 0) { f.state = f.grounded ? "idle" : "jump"; f.t = 0; } break;
      case "down": if (f.t > .55) { f.state = "idle"; f.t = 0; f.inv = Math.max(f.inv, .25); } break;
      default: break;
    }
    this.physics(f, o, dt);
  }

  private control(f: Fighter, o: Fighter) {
    const I = f.inp, toward = f.face === 1 ? "right" : "left", away = f.face === 1 ? "left" : "right";
    if (f.grounded) f.face = o.x >= f.x ? 1 : -1;
    // parry: guard the instant before the hit lands
    if (f.grounded && (I.edge.down || I.edge[away]) && f.parryCd <= 0) { f.parryT = .13; f.parryCd = .5; }
    // double-tap to dash (the back-dash dodges)
    for (const d of ["left", "right"] as const) {
      if (!I.edge[d]) continue;
      if (this.clock - f.tap[d] < .24 && f.grounded) { this.startDash(f, d === toward ? 1 : -1); f.tap[d] = -9; return; }
      f.tap[d] = this.clock;
    }
    if (this.tryAttack(f, o, false)) return;
    const sp = 72 * f.ch.speed;
    if (f.grounded) {
      if (I.buf.up > 0) { I.buf.up = 0; f.vy = -310; f.y = GROUND - 1; f.vx = I.held.right ? sp : I.held.left ? -sp : 0; this.setSt(f, "jump"); this.sfx("jump"); this.dust(f.x, GROUND, 5); return; }
      if (I.held.down) { this.setSt(f, "block"); f.vx = 0; }
      else if (I.held[away] && !I.held[toward]) { this.setSt(f, "back"); f.vx = -f.face * sp * .72; }
      else if (I.held[toward] && !I.held[away]) { this.setSt(f, "walk"); f.vx = f.face * sp; }
      else { this.setSt(f, "idle"); f.vx = 0; }
    } else {
      this.setSt(f, "jump");
      const want = I.held.right ? sp : I.held.left ? -sp : f.vx;
      f.vx += clamp(want - f.vx, -400 * (1 / 60), 400 * (1 / 60));
    }
  }
  private setSt(f: Fighter, s: St) { if (f.state !== s) { f.state = s; f.t = 0; } }

  private startDash(f: Fighter, rel: 1 | -1) {
    f.state = "dash"; f.t = 0; f.move = null; f.dashV = rel * f.face * (rel > 0 ? 250 : 210); f.dashT = rel > 0 ? .2 : .22; f.vx = 0;
    if (rel < 0) f.inv = Math.max(f.inv, .16);
    this.sfx("jump"); this.dust(f.x, GROUND, 4);
  }

  private tryAttack(f: Fighter, o: Fighter, cancel: boolean): boolean {
    const I = f.inp;
    if (I.buf.punch > 0 && I.buf.kick > 0 && !cancel && f.grounded && Math.abs(o.x - f.x) < 34 && f.state !== "dash") { I.buf.punch = I.buf.kick = 0; return this.start(f, throwMove, 0); }
    if (I.buf.ult > 0) { I.buf.ult = 0; if (f.meter >= 100 && f.grounded && f.state !== "ult") { this.startUlt(f); return true; } }
    if (I.buf.special > 0) { I.buf.special = 0; if (f.grounded && f.ki >= f.mv.special.cost) return this.start(f, f.mv.special, f.mv.special.cost); }
    if (I.buf.blast > 0) { I.buf.blast = 0; if (f.ki >= f.mv.blast.cost) return this.start(f, f.mv.blast, f.mv.blast.cost); }
    if (I.buf.kick > 0) { I.buf.kick = 0; return this.start(f, f.mv.kick, 0); }
    if (I.buf.punch > 0) { I.buf.punch = 0; return this.start(f, f.mv.punch, 0); }
    return false;
  }
  private start(f: Fighter, m: Move, cost: number): boolean {
    f.ki -= cost; f.move = m; f.state = m.state; f.t = 0; f.evI = 0; f.connected = false; f.active = []; f.serial++; f.dashT = 0; f.parryT = 0;
    if (f.grounded) f.vx *= .2;
    return true;
  }
  private startUlt(f: Fighter) {
    f.meter = 0; this.start(f, f.mv.ult, 0); f.inv = 99; f.vx = 0;
    this.cine = { f, t: 0, dur: f.ch.ultKind === "fist" ? 2.2 : 1.9 }; this.sfx("ult");
    for (let i = 0; i < 24; i++) this.parts.push({ x: f.x + (rnd() - .5) * 20, y: f.y - rnd(50), vx: (rnd() - .5) * 140, vy: -rnd(90), life: .6, max: .6, c: f.col.l, s: 2, g: 0 });
  }
  private endMove(f: Fighter) {
    const was = f.state;
    f.move = null; f.active = []; f.state = f.grounded ? "idle" : "jump"; f.t = 0; f.aura = 0;
    if (was === "ult") { f.inv = 0; if (this.domain?.owner === f) this.domain = null; }
    this.beams = this.beams.filter((b) => b.owner !== f);
  }

  private runMove(f: Fighter, o: Fighter, dt: number) {
    const m = f.move;
    if (!m) { this.endMove(f); return; }
    while (f.evI < m.ev.length && m.ev[f.evI].t <= f.t) this.fire(f, o, m.ev[f.evI++]);
    f.active = f.active.filter((w) => {
      if (f.t > w.until) return false;
      if (this.tryHit(f, o, w.ev)) { f.connected = true; return false; }
      return true;
    });
    if (f.state === "dash") return;
    if (f.t >= m.dur) { this.endMove(f); return; }
    if (f.connected && f.t > m.dur * .38 && m.state !== "ult" && this.phase === "fight") this.tryAttack(f, o, true);
    void dt;
  }

  private inRange(f: Fighter, o: Fighter, range: number) {
    const dx = (o.x - f.x) * f.face;
    return dx > -8 && dx < range + 9 && Math.abs(o.y - f.y) < 46;
  }
  private tryHit(f: Fighter, o: Fighter, e: HitEv): boolean {
    if (!this.inRange(f, o, e.range)) return false;
    if (e.unb && (o.state === "hit" || o.state === "air" || o.state === "down" || o.state === "ko" || !o.grounded)) return false;
    const r = this.strike(f, o, { dmg: e.dmg, kb: e.kb, stun: e.stun, hs: e.hs, heavy: e.heavy, launch: e.launch, drain: e.drain, unb: e.unb, throw: e.unb, chip: f.state === "ult" ? .25 : undefined });
    return r !== false;
  }

  private fire(f: Fighter, o: Fighter, e: Ev) {
    const fy = f.y;
    switch (e.k) {
      case "hit": f.active.push({ ev: e, until: f.t + .09 }); if (this.tryHit(f, o, e)) { f.connected = true; f.active.pop(); } else this.sfx(e.heavy ? "slash" : "jump"); break;
      case "proj": {
        const ground = e.shape === "ground";
        this.projs.push({ owner: f, x: f.x + f.face * 14, y: ground ? GROUND - 4 : fy + e.oy, vx: f.face * e.sp, vy: e.vy ?? 0, dmg: e.dmg, r: e.r, shape: e.shape, life: e.life, pierce: !!e.pierce, homing: !!e.homing, heavy: !!e.heavy, hit: false, t: 0, ult: f.state === "ult" });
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
        if (nx < WALL_L + 4 || nx > WALL_R - 4) nx = e.side === "behind" ? o.x + side * e.dist : o.x - side * e.dist;
        f.x = clamp(nx, WALL_L, WALL_R); f.face = o.x >= f.x ? 1 : -1; f.y = o.grounded ? GROUND : f.y;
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
    }
  }

  // ---------------------------------------------------------------- physics -----------------------------------------------
  private physics(f: Fighter, o: Fighter, dt: number) {
    if (f.dashT > 0) {
      f.dashT -= dt; f.x += f.dashV * dt; f.afterT -= dt;
      if (f.afterT <= 0) { f.afterT = .035; this.ghost(f); }
      // a dash stops at the opponent instead of passing through (unless airborne)
      if (f.grounded && o.grounded && Math.abs(f.x - o.x) < 16 && Math.sign(o.x - f.x) === Math.sign(f.dashV)) { f.x = o.x - Math.sign(f.dashV) * 16; f.dashT = 0; }
    }
    f.x += f.vx * dt;
    if (!f.grounded || f.vy < 0) {
      f.vy += G * dt; f.y += f.vy * dt;
      if (f.y >= GROUND) { f.y = GROUND; this.land(f); }
    }
    if (f.grounded) f.vx = shrink(f.vx, 900 * dt);
    f.x = clamp(f.x, WALL_L, WALL_R);
  }
  private land(f: Fighter) {
    const hard = f.vy > 220;
    this.dust(f.x, GROUND, hard ? 8 : 3);
    if (f.state === "ko") { if (f.vy > 150) { f.vy *= -.32; f.y = GROUND - 1; this.sfx("heavy"); this.shake = Math.max(this.shake, 2); return; } f.vy = 0; f.vx *= .4; return; }
    f.vy = 0;
    if (f.state === "air") { f.state = "down"; f.t = 0; f.inv = Math.max(f.inv, .6); f.vx *= .35; this.sfx("hit"); this.shake = Math.max(this.shake, 1.5); }
    else if (f.state === "jump" || f.state === "hit") { if (f.state === "jump") { f.state = "idle"; f.t = 0; } }
  }
  private pushApart() {
    const [a, b] = this.fs;
    if (!a.grounded && !b.grounded) return;
    if (Math.abs(a.y - b.y) > 34) return;
    const dx = b.x - a.x, min = 15;
    if (Math.abs(dx) < min) {
      const push = (min - Math.abs(dx)), dir = dx === 0 ? (a.face) : Math.sign(dx);
      const aStuck = a.x <= WALL_L + .5 || a.x >= WALL_R - .5, bStuck = b.x <= WALL_L + .5 || b.x >= WALL_R - .5;
      if (aStuck) b.x += dir * push; else if (bStuck) a.x -= dir * push; else { a.x -= dir * push / 2; b.x += dir * push / 2; }
      a.x = clamp(a.x, WALL_L, WALL_R); b.x = clamp(b.x, WALL_L, WALL_R);
    }
  }

  // ---------------------------------------------------------------- combat ------------------------------------------------
  /** Resolves one attack against one target: parry, block, or a clean hit. Returns what happened. */
  private strike(a: Fighter, v: Fighter, d: Hit): "hit" | "block" | "parry" | false {
    if (this.phase !== "fight" && this.phase !== "intro") return false;
    if (v.state === "ko" || v.state === "down" || v.inv > 0) return false;
    const fromUlt = a.state === "ult", dir: 1 | -1 = v.x >= a.x ? 1 : -1, px = (a.x + v.x) / 2 + dir * 3, py = v.y - 14 - rnd(22);
    // PARRY: guard in the last instant, and the attack is turned back on its owner. Ultimates and throws cannot be parried.
    if (v.parryT > 0 && v.free && v.grounded && !fromUlt && !d.throw) { this.parry(a, v, px, py); return "parry"; }
    const scale = fromUlt ? 1 : Math.max(.45, 1 - v.gotHit * .07);
    const guard = !d.unb && v.grounded && (v.state === "block" || v.state === "back");
    if (guard) {
      const dmg = d.dmg * a.ch.power * (d.chip ?? .12);
      v.hp = Math.max(1, v.hp - dmg); v.vx = dir * Math.min(d.kb, 140) * .55; v.ki = Math.min(100, v.ki + 3); v.glow = .1;
      a.connected = true; a.meter = Math.min(100, a.meter + dmg * .4);
      if (a.grounded && !a.dashT && a.state !== "ult" && (v.x <= WALL_L + 2 || v.x >= WALL_R - 2)) a.vx = -dir * Math.min(d.kb, 140) * .5;
      this.sfx("block"); this.burst(px, py, 5, "#9fe8ff", 80); this.fxs.push({ kind: "star", x: px, y: py, t: 0, max: .14, a: 0, c: "#bff3ff" });
      this.hitstop = Math.max(this.hitstop, 2 / 60);
      return "block";
    }
    const dmg = d.dmg * a.ch.power * scale;
    v.hp = Math.max(0, v.hp - dmg);
    if (d.drain) a.hp = Math.min(a.maxHp, a.hp + d.drain);
    v.gotHit++; a.combo = v.gotHit; a.comboT = 2.2; a.comboPop = .12;
    if (v.move || v.state === "ult") { this.beams = this.beams.filter((b) => b.owner !== v); if (this.domain?.owner === v) this.domain = null; }
    v.move = null; v.active = []; v.dashT = 0; v.parryT = 0; v.aura = 0; v.flash = .09; v.flashCol = "#fff"; v.t = 0;
    if (!fromUlt) a.meter = Math.min(100, a.meter + dmg * .8);
    v.meter = Math.min(100, v.meter + dmg * .5);
    if (d.launch || !v.grounded || v.hp <= 0) { v.state = "air"; v.vy = -(d.launch ?? 110); v.vx = dir * d.kb; v.y = Math.min(v.y, GROUND - 1); }
    else { v.state = "hit"; v.stun = d.stun; v.vx = dir * d.kb; }
    if (a.grounded && !a.dashT && a.state !== "ult" && (v.x <= WALL_L + 2 || v.x >= WALL_R - 2)) a.vx = -dir * d.kb * .5;
    this.sfx(d.heavy ? "heavy" : "hit");
    this.burst(px, py, d.heavy ? 14 : 8, a.col.l, d.heavy ? 150 : 100);
    this.fxs.push({ kind: "star", x: px, y: py, t: 0, max: d.heavy ? .22 : .15, a: 0, c: d.heavy ? "#fff3a0" : "#fff" });
    this.hitstop = Math.max(this.hitstop, (d.hs ?? (fromUlt ? 0 : 3)) / 60);
    this.shake = Math.max(this.shake, d.heavy ? 2.5 : .8);
    if (v.hp <= 0 && this.phase === "fight") this.knockout(v, a, dir);
    return "hit";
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

  private knockout(v: Fighter, a: Fighter, dir: number) {
    v.state = "ko"; v.t = 0; v.vy = -240; v.vx = dir * 170; v.y = Math.min(v.y, GROUND - 1); v.move = null;
    this.phase = "ko"; this.pt = 0; this.roundWinner = a.pl; this.slowT = 1.15; this.banner = "K.O."; this.bannerT = 0;
    this.sfx("ko"); this.shake = Math.max(this.shake, 5); this.flashA = .9; this.flashC = "255,255,255";
    if (a.state === "ult" || a.move) this.endMove(a);
    this.beams = []; this.domain = null; this.haz = [];
    this.burst(v.x, v.y - 24, 30, "#fff", 240);
  }

  // ---------------------------------------------------------------- projectiles, beams, hazards ---------------------------
  private updateProjs(dt: number) {
    for (const p of this.projs) {
      p.t += dt; p.life -= dt;
      const t = this.other(p.owner);
      if (p.homing) { const dy = t.y - 26 - p.y; p.vy += clamp(dy * 3.5, -300, 300) * dt; p.vy *= .98; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.shape === "orb" || p.shape === "curse" || p.shape === "bigwave") { if (Math.random() < .6) this.parts.push({ x: p.x - Math.sign(p.vx) * p.r, y: p.y + (rnd() - .5) * p.r, vx: 0, vy: (rnd() - .5) * 10, life: .25, max: .25, c: p.owner.col.l, s: 1, g: 0 }); }
      if (p.x < -24 || p.x > SW + 24 || p.life <= 0) { p.life = -1; continue; }
      if (p.hit) continue;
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
        const o = this.other(f), eff = Math.min(b.len, (b.t / .12) * b.len), dx = (o.x - f.x) * f.face;
        if (dx > 0 && dx < eff + 8 && Math.abs(o.y - 26 - (f.y + b.oy)) < b.h / 2 + 28) {
          if (o.parryT > 0 && o.free && f.state !== "ult") { /* beams can be parried by a perfect guard: it just soaks the hit */ }
          this.strike(f, o, { dmg: b.dmg, kb: 40, stun: .22, hs: 1, chip: .35 });
        }
        if (Math.random() < .5) this.parts.push({ x: f.x + f.face * (14 + rnd(eff)), y: f.y + b.oy + (rnd() - .5) * b.h, vx: (rnd() - .5) * 60, vy: (rnd() - .5) * 60, life: .3, max: .3, c: f.col.l, s: 1, g: 0 });
      }
    }
    this.beams = this.beams.filter((b) => b.t < 90);
  }

  private updateHaz(dt: number) {
    for (const h of this.haz) {
      h.t += dt;
      const o = this.other(h.owner);
      if (!h.done && h.t >= h.delay) {
        h.done = true;
        if (h.kind === "meteor") { this.fxs.push({ kind: "ring", x: h.x, y: GROUND - 6, t: 0, max: .45, a: 0, c: h.owner.col.l, r: 30 }); this.burst(h.x, GROUND - 6, 16, h.owner.col.l, 160); this.sfx("boom"); this.shake = Math.max(this.shake, 3); }
        else { this.sfx("heavy"); this.burst(h.x, GROUND - 20, 20, h.owner.col.l, 140); this.shake = Math.max(this.shake, 2); }
        if (Math.abs(o.x - h.x) < h.w / 2 + 8 && (h.kind === "pillar" || o.y > GROUND - 34))
          this.strike(h.owner, o, { dmg: h.dmg, kb: 130, stun: .4, hs: 4, heavy: true, launch: h.kind === "meteor" ? 80 : 110, chip: .3 });
      }
    }
    this.haz = this.haz.filter((h) => h.t < h.delay + .5);
  }

  // ---------------------------------------------------------------- effects ----------------------------------------------
  private burst(x: number, y: number, n: number, c: string, sp: number) {
    for (let i = 0; i < n && this.parts.length < 500; i++) { const a = rnd(Math.PI * 2), s = rnd(sp); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: .25 + rnd(.35), max: .6, c, s: Math.random() < .3 ? 2 : 1, g: 260 }); }
  }
  private dust(x: number, y: number, n: number) { for (let i = 0; i < n; i++) this.parts.push({ x: x + (rnd() - .5) * 10, y: y - 1, vx: (rnd() - .5) * 60, vy: -rnd(30), life: .3, max: .3, c: "rgba(255,255,255,.7)", s: 1, g: 40 }); }
  private ghost(f: Fighter) {
    const img = fighterFrame(f.ch, poseFor(this.poseState(f), f.t, this.poseP(f), f.vy));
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
  private ambient(dt: number) {
    for (const e of this.embers) { e.x += (e.vx + Math.sin(this.clock + e.y) * 4) * dt; e.y += e.vy * dt; e.life -= dt; if (e.life <= 0 || e.y < -4) { e.x = rnd(SW); e.y = SH + rnd(10); e.life = 3 + rnd(4); } }
    // aura sparks while charging
    for (const f of this.fs) if (f.aura > 0 && Math.random() < .7) this.parts.push({ x: f.x + (rnd() - .5) * 22, y: f.y - rnd(50), vx: 0, vy: -50 - rnd(60), life: .4, max: .4, c: f.col.l, s: 1, g: 0 });
  }

  // ---------------------------------------------------------------- CPU ---------------------------------------------------
  private think(f: Fighter, o: Fighter, dt: number) {
    const ai = f.ai!, I = f.inp, lv = this.st.difficulty;
    const D = [{ rt: .36, blk: .1, par: .02, agg: .45, sp: .1 }, { rt: .22, blk: .3, par: .08, agg: .7, sp: .2 }, { rt: .14, blk: .5, par: .22, agg: .95, sp: .3 }, { rt: .07, blk: .7, par: .42, agg: 1.2, sp: .4 }][clamp(lv, 0, 3)];
    for (const a of Object.keys(I.held) as (keyof Inp["held"])[]) { I.held[a] = false; I.edge[a] = false; I.buf[a] = Math.max(0, I.buf[a] - dt); }
    const toward = f.face === 1 ? "right" : "left", away = f.face === 1 ? "left" : "right", dist = Math.abs(o.x - f.x);
    const attacking = ["punch", "kick", "blast", "special", "throw"].includes(o.state);
    // react to the start of an attack with a parry attempt
    if (attacking && o.serial !== ai.seen && f.free && f.grounded && dist < 70) {
      ai.seen = o.serial;
      if (Math.random() < D.par) I.edge.down = true;
      else if (Math.random() < D.blk) ai.block = .3 + rnd(.3);
    }
    if (ai.block > 0) { ai.block -= dt; I.held.down = true; }
    else if (ai.dir === 1) I.held[toward] = true;
    else if (ai.dir === -1) I.held[away] = true;
    ai.think -= dt;
    if (ai.think > 0 || !f.free) return;
    ai.think = D.rt * (.6 + rnd(.8));
    const r = Math.random(), press = (a: keyof Inp["held"]) => { I.buf[a] = BUFFER; };
    const projNear = this.projs.some((p) => p.owner !== f && Math.abs(p.x - f.x) < 120 && Math.sign(p.vx) === Math.sign(f.x - p.x) && p.shape !== "ground");
    const k = f.ch.ultKind, ultFar = k === "beam" || k === "wave" || k === "barrage";
    ai.dir = 0;
    if (f.meter >= 100 && f.grounded && o.state !== "ko" && (ultFar || dist < 120) && r < D.sp * 2) { press("ult"); return; }
    if (projNear && f.grounded && r < .55) { if (r < .2 * (lv + 1) / 2) { I.edge.down = true; } else if (lv > 0) { I.buf.up = BUFFER; I.held[toward] = true; } else ai.block = .3; return; }
    if (o.state === "down" || o.state === "ko") { ai.dir = dist > 36 ? 1 : 0; return; }
    if (dist > 140) {
      if (f.ki >= f.mv.blast.cost && r < .3 * D.agg) press("blast");
      else if ((f.ch.arch === "ki" || f.ch.arch === "gun" || f.ch.arch === "mage") && f.ki >= f.mv.special.cost && r < .22) press("special");
      else { ai.dir = 1; if (r > .92 && lv > 0) I.buf.up = BUFFER; }
    } else if (dist > 52) {
      if (r < .14 * D.agg && f.ki >= f.mv.special.cost && ["sword", "brawler", "speed", "ninja"].includes(f.ch.arch) && dist < 100) press("special");
      else if (r < .2 * D.agg && f.ki >= f.mv.blast.cost) press("blast");
      else if (r < .3 && lv >= 2) this.startDash(f, 1);
      else ai.dir = r < .9 ? 1 : 0;
    } else {
      if (r < .5 * D.agg) { Math.random() < .5 ? press("punch") : press("kick"); }
      else if (r < .6 && f.ki >= f.mv.special.cost) press("special");
      else if (r < .68 && lv >= 1 && Math.abs(o.x - f.x) < 30) { press("punch"); press("kick"); }
      else if (r < .78) ai.block = .3 + rnd(.3);
      else if (r < .88) { ai.dir = -1; if (lv >= 2 && Math.random() < .3) this.startDash(f, -1); }
      else if (lv > 0) I.buf.up = BUFFER;
    }
  }

  // ---------------------------------------------------------------- drawing ----------------------------------------------
  private poseState(f: Fighter): string {
    switch (f.state) {
      case "blast": return "ki"; case "down": return "ko";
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
    return Math.min(.99, f.t / m.dur);
  }

  draw(g: CanvasRenderingContext2D) {
    g.imageSmoothingEnabled = false;
    const sh = this.st.shake && this.shake > 0 ? this.shake : 0, ox = Math.round((rnd(2) - 1) * sh), oy = Math.round((rnd(2) - 1) * sh);
    g.save(); g.translate(ox, oy);
    g.drawImage(this.stage.img, 0, 0);
    for (const e of this.embers) { g.fillStyle = `rgb(${this.stage.ember.join(",")})`; g.globalAlpha = clamp(e.life / 2, 0, .8); g.fillRect(Math.round(e.x), Math.round(e.y), 1, 1); }
    g.globalAlpha = 1;
    if (this.domain) this.drawDomain(g);
    for (const f of this.fs) this.drawShadow(g, f);
    for (const gh of this.ghosts) this.drawGhost(g, gh);
    this.drawHaz(g);
    // the one who is behind in depth draws first so the ult caster is on top
    const order = this.fs.slice().sort((a, b) => (a.state === "ult" ? 1 : 0) - (b.state === "ult" ? 1 : 0));
    for (const f of order) this.drawFighter(g, f);
    for (const b of this.beams) this.drawBeam(g, b);
    for (const p of this.projs) this.drawProj(g, p);
    this.drawFx(g);
    for (const p of this.parts) { g.globalAlpha = clamp(p.life / (p.max * .6), 0, 1); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
    g.globalAlpha = 1;
    if (this.crack) this.drawCrack(g);
    g.restore();
    if (this.flashA > 0) { g.fillStyle = `rgba(${this.flashC},${Math.min(1, this.flashA)})`; g.fillRect(0, 0, SW, SH); }
    this.drawHud(g);
    if (this.cine) this.drawCine(g);
  }

  private drawShadow(g: CanvasRenderingContext2D, f: Fighter) {
    const w = Math.max(6, 20 - (GROUND - f.y) * .12), x = Math.round(f.x);
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x - w / 2, GROUND, w, 2); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x - w / 2 - 2, GROUND + 1, w + 4, 1);
  }
  private drawGhost(g: CanvasRenderingContext2D, gh: Ghost) {
    g.save(); g.globalAlpha = (1 - gh.t / gh.max) * .55; g.translate(Math.round(gh.x), Math.round(gh.y)); g.scale(gh.face, 1);
    g.drawImage(silhouette(gh.img, "#9fd8ff"), -OX, -OY); g.restore(); g.globalAlpha = 1;
  }
  private drawFighter(g: CanvasRenderingContext2D, f: Fighter) {
    const win = f.state === "win";
    const pose = poseFor(win ? "win" : this.poseState(f), f.t, this.poseP(f), f.vy), frame = fighterFrame(f.ch, pose);
    const x = Math.round(f.x), y = Math.round(f.y);
    let rot = 0;
    if (f.state === "ko") rot = f.grounded ? 1 : Math.min(1, f.t * 3.5);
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
    if (rot) { g.translate(x, y - 4); g.scale(f.face, 1); g.rotate(-rot * Math.PI / 2); g.translate(0, 4); }
    else { g.translate(x, y); g.scale(f.face, 1); }
    g.drawImage(frame, -OX, -OY);
    if (f.flash > 0) { g.globalAlpha = .85; g.drawImage(silhouette(frame, f.flashCol), -OX, -OY); }
    else if (f.glow > 0) { g.globalAlpha = f.glow * 1.6; g.drawImage(silhouette(frame, "#aef4ff"), -OX, -OY); }
    g.restore(); g.globalAlpha = 1;
  }

  private drawHaz(g: CanvasRenderingContext2D) {
    for (const h of this.haz) {
      const col = h.owner.col, blink = Math.floor(h.t * 14) % 2 === 0;
      if (h.kind === "pillar") {
        if (h.t < h.delay) { g.fillStyle = blink ? col.l : col.d; g.fillRect(h.x - h.w / 2, GROUND, h.w, 2); g.fillRect(h.x - h.w / 2 + 3, GROUND + 3, h.w - 6, 1); continue; }
        const k = clamp((h.t - h.delay) / .12, 0, 1), fade = clamp(1 - (h.t - h.delay - .15) / .35, 0, 1), w = Math.round(h.w * (1 - (h.t - h.delay) * .8));
        g.globalAlpha = fade; g.fillStyle = col.b; g.fillRect(h.x - w / 2, GROUND - 150 * k, w, 150 * k); g.fillStyle = col.l; g.fillRect(h.x - w / 3, GROUND - 150 * k, w * .66, 150 * k); g.fillStyle = "#fff"; g.fillRect(h.x - w / 6, GROUND - 150 * k, w / 3, 150 * k); g.globalAlpha = 1;
      } else {
        if (h.t < h.delay) {
          g.fillStyle = blink ? col.l : col.d; g.fillRect(h.x - 12, GROUND + 1, 24, 2);
          const k = h.t / h.delay, mx = h.x + h.sx * (1 - k) * 70, my = -24 + (GROUND + 2 + 24) * k;
          for (let i = 1; i < 6; i++) { g.globalAlpha = .5 - i * .08; this.disc(g, mx - h.sx * i * 4 * (1 - k) - 0, my - i * 6 * k, 8 - i, col.b); }
          g.globalAlpha = 1; this.disc(g, mx, my, 9, col.d); this.disc(g, mx, my, 7, col.b); this.disc(g, mx - 1, my - 1, 4, col.w);
        }
      }
    }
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
      else if (x.kind === "star") { const s = Math.round(2 + k * 6); g.fillStyle = x.c; g.globalAlpha = a; const cx = Math.round(x.x), cy = Math.round(x.y); g.fillRect(cx - s, cy, s * 2 + 1, 1); g.fillRect(cx, cy - s, 1, s * 2 + 1); for (let i = 1; i < s * .7; i++) { g.fillRect(cx + i, cy + i, 1, 1); g.fillRect(cx - i, cy - i, 1, 1); g.fillRect(cx + i, cy - i, 1, 1); g.fillRect(cx - i, cy + i, 1, 1); } g.globalAlpha = 1; }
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
  private bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, ghost: number, mainC: string, hiC: string, right: boolean) {
    g.fillStyle = "#120a22"; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = "#2b2146"; g.fillRect(x, y, w, h);
    const fw = Math.round(w * clamp(frac, 0, 1)), gw = Math.round(w * clamp(ghost, 0, 1));
    if (gw > fw) { g.fillStyle = "#ffffff"; g.globalAlpha = .75; g.fillRect(right ? x + w - gw : x, y, gw, h); g.globalAlpha = 1; }
    g.fillStyle = mainC; g.fillRect(right ? x + w - fw : x, y, fw, h);
    g.fillStyle = hiC; g.fillRect(right ? x + w - fw : x, y, fw, Math.max(1, Math.floor(h / 3)));
  }
  private drawHud(g: CanvasRenderingContext2D) {
    for (const f of this.fs) {
      const right = f.pl === 1, frac = f.hp / f.maxHp, ghost = f.ghost / f.maxHp;
      const bx = right ? 182 : 34, bw = 104;
      // portrait
      const px = right ? 289 : 3;
      g.fillStyle = "#120a22"; g.fillRect(px - 1, 2, 30, 30); g.fillStyle = f.pl === 0 ? "#ff6fae" : "#6fd6ff"; g.fillRect(px, 3, 28, 28);
      g.save(); if (right) { g.translate(px + 28, 3); g.scale(-1, 1); g.drawImage(portrait(f.ch), 0, 0); } else g.drawImage(portrait(f.ch), px, 3); g.restore();
      if (f.hp <= 0) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(px, 3, 28, 28); }
      const nm = f.ch.name.slice(0, 15), low = frac < .25 && Math.floor(this.clock * 6) % 2 === 0;
      text(g, nm, right ? bx + bw - textW(nm) : bx, 3, "#fff", 1, "#120a22");
      this.bar(g, bx, 12, bw, 9, frac, ghost, low ? "#ff9fb0" : frac > .5 ? "#58d68d" : frac > .25 ? "#f4d03f" : "#ff4d6d", low ? "#fff" : frac > .5 ? "#a9f5c4" : frac > .25 ? "#fff0a0" : "#ff9fb0", right);
      const sx = right ? bx + bw - 70 : bx;
      this.bar(g, sx, 24, 70, 3, f.ki / 100, f.ki / 100, "#4aa8ff", "#9fd6ff", right);
      const full = f.meter >= 100, pulse = full && Math.floor(this.clock * 8) % 2 === 0;
      this.bar(g, sx, 30, 70, 4, f.meter / 100, f.meter / 100, full ? (pulse ? "#fff3a0" : "#ffc83d") : "#ff6fae", full ? "#fff" : "#ffc2dd", right);
      if (full) { const s = "ULT READY"; text(g, s, right ? sx - 4 - textW(s) : sx + 74, 29, pulse ? "#fff3a0" : "#ffc83d", 1, "#120a22"); }
      // round pips
      for (let i = 0; i < this.st.rounds; i++) {
        const x = right ? 316 - 5 - i * 8 : 4 + i * 8, won = i < this.wins[f.pl];
        g.fillStyle = "#120a22"; g.fillRect(x - 1, 35, 7, 7); g.fillStyle = won ? "#ffd86b" : "#3a2d5a"; g.fillRect(x, 36, 5, 5); if (won) { g.fillStyle = "#fff"; g.fillRect(x + 1, 37, 2, 1); }
      }
      // combo
      if (f.combo >= 2 && f.comboT > 0) {
        const s = `${f.combo} HITS`, sc = f.comboPop > 0 ? 2 : 1, w = textW(s, sc);
        text(g, s, right ? 312 - w : 8, 54, "#ffd86b", sc, "#7a2230");
      }
    }
    // timer
    const tm = this.st.time > 0 ? String(Math.ceil(this.timer)).padStart(2, "0") : "--";
    g.fillStyle = "#120a22"; g.fillRect(143, 3, 34, 20); g.fillStyle = "#2b2146"; g.fillRect(144, 4, 32, 18);
    textC(g, tm, 160, 6, this.timer <= 10 && this.st.time > 0 && Math.floor(this.clock * 4) % 2 === 0 ? "#ff6f8a" : "#fff", 2, "#120a22");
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
    if (this.phase === "fight" && this.round === 1 && this.pt < 5 && this.st.hints) this.drawHints(g);
  }
  private drawHints(g: CanvasRenderingContext2D) {
    const fade = clamp(5 - this.pt, 0, 1);
    g.globalAlpha = fade * .55; g.fillStyle = "#0a0518"; g.fillRect(0, 153, SW, 27); g.globalAlpha = fade;
    for (let p = 0; p < 2; p++) {
      if (this.o.cpu[p]) continue;
      const b = this.st.binds[p], arrows: Record<string, string> = { LEFT: "<", RIGHT: ">", UP: "^", DOWN: "V" }, k = (a: keyof typeof b) => { const n = keyName(b[a]); return arrows[n] ?? n; };
      const lines = [`${k("left")}/${k("right")} MOVE ${k("up")} JUMP ${k("down")} GUARD`, `${k("punch")} PUNCH ${k("kick")} KICK ${k("blast")} BLAST`, `${k("special")} SPECIAL ${k("ult")} ULT ${k("punch")}+${k("kick")} THROW`];
      lines.forEach((s, i) => { const w = textW(s); text(g, s, p === 0 ? 4 : 316 - w, 155 + i * 8, p === 0 ? "#ffc2dd" : "#bfeaff", 1, "#120a22"); });
    }
    textC(g, "TAP GUARD RIGHT AT A HIT = PARRY", 160, 46, "#aef4ff", 1, "#120a22");
    g.globalAlpha = 1;
  }

  private drawCine(g: CanvasRenderingContext2D) {
    const c = this.cine!, f = c.f, sk = hsl(...SKINS[f.ch.skin]);
    drawCutscene(g, { kind: f.ch.ultKind, k: c.t / c.dur, t: c.t, pl: f.pl, col: f.col, port: portrait(f.ch), name: f.ch.name.toUpperCase(), ult: f.ch.ult, skin: css(sk) });
  }
}
