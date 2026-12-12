// The online screens: make or join a room with a match code, pick fighters, and fight over the lockstep in net.ts.
// It owns its own match (the offline Screens and pause menu are left alone) and draws everything itself.
import { Match } from "./fight";
import { Link, Lockstep, makeCode, CODE_CHARS, type Msg } from "./net";
import { newInp, type Input } from "./input";
import { getChars, getRoster, nextForm, packStage, type Char } from "./roster";
import { getStage, stageCount, portrait, SW, SH } from "./gfx";
import { drawIcon, settled, draftsSettled, portraitArt, sheetFrame, usingDraft } from "./assets";
import { text, textC, textW } from "./font";
import { keyName, type Settings } from "./settings";
import type { Audio8 } from "./audio";

const PINK = "#ff6fae", MINT = "#7fe8c8", GOLD = "#ffd86b", SKY = "#6fd6ff", INK = "#120a22", LILAC = "#c9b8ff";
const DT = 1 / 60, COLS = 12, CELL = 18, L = CELL - 1, VIS = 6, X0 = 4, Y0 = 46;
type St = "menu" | "code" | "wait" | "pick" | "load" | "fight" | "result" | "error";
export interface OnlineCtx { input: Input; audio: Audio8; settings: Settings; exit(): void }
interface Pick { c: number; f: number; lock: boolean }

const panel = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge = PINK) => {
  g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = "rgba(26,14,52,.9)"; g.fillRect(x, y, w, h);
  g.fillStyle = edge; g.fillRect(x + 2, y, w - 4, 1); g.fillRect(x + 2, y + h - 1, w - 4, 1); g.fillRect(x, y + 2, 1, h - 4); g.fillRect(x + w - 1, y + 2, 1, h - 4);
};

export class Online {
  st: St = "menu"; private sel = 0; private code = ""; private msg = ""; private t = 0; private copied = 0;
  private link: Link | null = null; private role: "host" | "join" = "host"; private tries = 0;
  private n = 1; private time = 60; private rounds = 2; private stageSel = -1; private team: [number, number][] = []; private themTeam: [number, number][] = [];
  private me: Pick = { c: 0, f: 0, lock: false }; private them: Pick | null = null; private peerName = "";
  private seed = 0; private stage = 0; private match: Match | null = null; private lock: Lockstep | null = null;
  /** inputs that arrive before this side has started its own fight (kept, not dropped) */
  private early: [number, number, number][] = [];
  private sentReady = false; private theirReady = false; private winner = -2; private quitAsk = false;
  private mineCk = new Map<number, number>(); private theirCk = new Map<number, number>(); private loadT = 0;
  private chars = getChars(); private forms = getRoster();

  constructor(private c: OnlineCtx, joinCode?: string) {
    c.input.soloMode = true;
    if (joinCode) { this.code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); if (this.code.length >= 4) this.connect("join"); else this.st = "code"; }
  }
  private sfx = (n: Parameters<Audio8["sfx"]>[0]) => this.c.audio.sfx(n);
  private get slot() { return this.link?.slot ?? 0; }
  destroy() { this.link?.close(); this.link = null; this.match = null; this.c.input.soloMode = false; }
  private leave() { this.destroy(); this.c.exit(); }
  private fail(why: string) { this.link?.close(); this.link = null; this.match = null; this.msg = why; this.st = "error"; }

  // ------------------------------------------------------------------------------------------------------------ connect
  private connect(role: "host" | "join") {
    this.role = role; this.link?.close(); this.peerName = ""; this.them = null; this.msg = "";
    if (role === "host" && !this.code) this.code = makeCode();
    this.link = new Link(this.code, role, (m) => this.onMsg(m)); this.st = "wait";
  }
  private onMsg(m: Msg) {
    switch (m.t) {
      case "err": {
        if (m.why === "taken" && this.role === "host" && this.tries++ < 6) { this.code = makeCode(); this.connect("host"); return; }
        this.fail(m.why === "nohost" ? "NO ROOM WITH THAT CODE" : m.why === "full" ? "THAT ROOM IS FULL" : "COULD NOT OPEN THE ROOM"); return;
      }
      case "peer": this.peerName = String(m.name || "PLAYER").toUpperCase().slice(0, 16); if (this.st === "wait") { this.st = "pick"; this.me.lock = false; this.them = null; this.team = []; this.themTeam = []; } if (this.slot === 0) this.sendCfg(false); this.sendPick(); break;
      case "left": this.onLeft(); break;
      case "closed": if (this.st !== "error" && this.st !== "menu") this.fail(this.link?.err === "connect" ? "COULD NOT CONNECT. ARE YOU SIGNED IN?" : "CONNECTION LOST"); break;
      case "pick": {
        const t = Array.isArray(m.team) ? (m.team as unknown[]).slice(0, 3).map((x) => (Array.isArray(x) ? [Number(x[0]) | 0, Number(x[1]) | 0] : [-1, 0]) as [number, number]).filter((x) => this.chars[x[0]]) : [];
        const legacy = !Array.isArray(m.team) && m.c !== undefined ? [[Number(m.c) | 0, Number(m.f) | 0]] as [number, number][] : null;
        const tt = legacy ?? t; this.themTeam = tt; this.them = { c: 0, f: 0, lock: !!m.lock && tt.length === this.n }; this.maybeGo(); break;
      }
      case "cfg": if (this.slot === 1) { this.n = Math.max(1, Math.min(3, Number(m.n) | 0)); this.stageSel = Number(m.stage) | 0; this.setRules(m.time, m.rounds); this.team = this.team.slice(0, this.n); this.me.lock = this.team.length >= this.n; this.sendPick(); } break;
      case "go": if (this.slot === 1 && this.st === "pick") { this.n = Math.max(1, Math.min(3, Number(m.n) | 0)); this.setRules(m.time, m.rounds); this.begin(Number(m.seed) >>> 0, Number(m.stage) | 0); } break;
      case "rdy": this.theirReady = true; break;
      case "in": { const q: [number, number, number] = [Number(m.f), Number(m.h) | 0, Number(m.e) | 0]; if (this.lock) this.lock.remote(q[0], q[1], q[2]); else this.early.push(q); break; }
      case "ck": { const f = Number(m.f), v = Number(m.v) >>> 0; this.theirCk.set(f, v); this.cmpCk(f); break; }
      case "quit": this.onLeft(); break;
    }
  }
  private onLeft() {
    if (this.st === "fight") { this.winner = this.slot; this.msg = "OPPONENT LEFT. YOU WIN"; this.st = "result"; this.link?.close(); return; }
    if (this.slot === 1) { this.fail("THE HOST LEFT"); return; }
    this.peerName = ""; this.them = null; this.me.lock = false; this.match = null; this.st = "wait";
  }

  // --------------------------------------------------------------------------------------------------------------- lobby
  private charOf(p: Pick): Char { const ch = this.chars[p.c]; return this.forms[ch.forms[Math.min(p.f, ch.forms.length - 1)]]; }
  private setRules(t: unknown, r: unknown) { const T = [0, 30, 60, 99, 150, 300], tt = Number(t); this.time = T.includes(tt) && t !== undefined && t !== null ? tt : 60; this.rounds = Array.from({ length: 10 }, (_, i) => i + 1).includes(Number(r)) ? Number(r) : 2; }
  private tc = (t: [number, number]) => this.charOf({ c: t[0], f: t[1], lock: false });
  private sendPick() { this.link?.send({ t: "pick", team: this.team, lock: this.me.lock }); }
  private sendCfg(reset = true) { if (reset) { this.team = []; this.me.lock = false; } this.link?.send({ t: "cfg", n: this.n, stage: this.stageSel, time: this.time, rounds: this.rounds }); this.sendPick(); }
  private stageName() { return this.stageSel < 0 ? "RANDOM" : (packStage(this.stageSel)?.name ?? "STAGE " + (this.stageSel + 1)).toUpperCase().slice(0, 20); }
  private maybeGo() {
    if (this.st !== "pick" || this.slot !== 0 || !this.me.lock || !this.them?.lock) return;
    const seed = (Math.random() * 4294967296) >>> 0, stage = this.stageSel < 0 ? Math.floor(Math.random() * stageCount()) : this.stageSel;
    this.link?.send({ t: "go", seed, stage, n: this.n, time: this.time, rounds: this.rounds }); this.begin(seed, stage);
  }
  private begin(seed: number, stage: number) {
    this.seed = seed; this.stage = stage; this.st = "load"; this.sentReady = false; this.theirReady = false; this.loadT = 0; this.match = null;
    this.mineCk.clear(); this.theirCk.clear(); this.quitAsk = false; this.early = [];
  }
  private artReady() {
    if (!draftsSettled()) return false;
    let ok = true;
    for (const t of [...this.team, ...this.themTeam]) for (let ch: Char | null = this.tc(t); ch; ch = nextForm(ch)) if (!settled(ch.slug)) ok = false;
    return ok;
  }
  private startFight() {
    const lock = this.lock = new Lockstep(this.slot, this.link!, [newInp(), newInp()]);
    for (const [f, h, e] of this.early) lock.remote(f, h, e);
    this.early = [];
    const mine = this.team.map(this.tc), theirs = this.themTeam.map(this.tc);
    if (!mine.length || mine.length !== theirs.length || mine.some((c) => !c) || theirs.some((c) => !c)) { this.fail("THE TEAMS DID NOT MATCH UP. TRY AGAIN"); return; }
    const sides = this.slot === 0 ? [mine, theirs] : [theirs, mine];
    const chars = sides.map((t) => t[0]);
    // every setting that changes the fight is fixed, so both screens run the same one; only sound and keys are the player's own
    const settings: Settings = { ...this.c.settings, time: this.time, rounds: this.rounds, difficulty: 1, shake: true, hints: true };
    this.match = new Match({
      chars, teams: this.n > 1 ? sides : undefined, cpu: [false, false], stage: this.stage, settings, audio: this.c.audio, seed: this.seed, net: true,
      filmReady: () => false, input: { inp: lock.inp } as unknown as Input,
      onEnd: (w) => { this.winner = w; this.st = "result"; this.me.lock = false; this.them = null; this.team = []; this.themTeam = []; },
    });
    this.c.audio.playMusic(getStage(this.stage).music); this.st = "fight";
  }
  private cmpCk(f: number) {
    const a = this.mineCk.get(f), b = this.theirCk.get(f);
    if (a !== undefined && b !== undefined && a !== b) this.fail("THE TWO GAMES DRIFTED APART. TRY AGAIN, AND CHECK YOU BOTH LOAD THE SAME PAGE");
  }

  // ---------------------------------------------------------------------------------------------------------------- tick
  update() { try { this.update1(); } catch (e) { console.error(e); this.fail("SOMETHING WENT WRONG ONLINE: " + String((e as Error)?.message ?? e).toUpperCase().slice(0, 60)); } }
  private update1() {
    this.t += DT; const nav = this.c.input.nav, ty = this.c.input.typed, inp = this.c.input.inp[0];
    switch (this.st) {
      case "menu":
        if (nav.up || nav.down) { this.sel = 1 - this.sel; this.sfx("select"); }
        if (nav.back) { this.sfx("back"); this.leave(); } else if (nav.ok) {
          this.sfx("select");
          if (this.sel === 0) { this.code = makeCode(); this.tries = 0; this.connect("host"); } else { this.code = ""; this.st = "code"; }
        }
        break;
      case "code":
        for (const k of ty) {
          if (k === "\e") { this.sfx("back"); this.st = "menu"; break; }
          if (k === "\b") this.code = this.code.slice(0, -1);
          else if (k === "\n") { if (this.code.length >= 4) { this.sfx("select"); this.connect("join"); } }
          else if (this.code.length < 5 && CODE_CHARS.includes(k)) this.code += k;
        }
        break;
      case "wait":
        if (nav.back || ty.includes("\e")) { this.sfx("back"); this.link?.close(); this.link = null; this.st = "menu"; }
        else if (ty.includes("C") && this.role === "host") { this.copyLink(); }
        break;
      case "pick": {
        if (nav.back) { this.sfx("back"); if (this.team.length) { this.team.pop(); this.me.lock = false; this.sendPick(); } else this.leave(); break; }
        if (this.slot === 0) {
          if (ty.includes("Z")) { this.n = (this.n % 3) + 1; this.sfx("select"); this.sendCfg(); }
          if (ty.includes("V")) { const T = [0, 30, 60, 99, 150, 300]; this.time = T[(T.indexOf(this.time) + 1) % T.length]; this.sfx("select"); this.sendCfg(); }
          if (ty.includes("B")) { this.rounds = (this.rounds % 10) + 1; this.sfx("select"); this.sendCfg(); }
          if (ty.includes("X")) { const k = stageCount(); this.stageSel = ((this.stageSel + 2) % (k + 1)) - 1; this.sfx("select"); this.sendCfg(); }
        }
        if (!this.me.lock) {
          const n = this.chars.length;
          if (nav.left) this.me = { c: (this.me.c + n - 1) % n, f: 0, lock: false };
          if (nav.right) this.me = { c: (this.me.c + 1) % n, f: 0, lock: false };
          if (nav.up) this.me = { c: (this.me.c + n - COLS) % n, f: 0, lock: false };
          if (nav.down) this.me = { c: (this.me.c + COLS) % n, f: 0, lock: false };
          if (inp.edge.form) this.me.f = (this.me.f + 1) % this.chars[this.me.c].forms.length;
          if (nav.left || nav.right || nav.up || nav.down || inp.edge.form) this.sfx("select");
          if (nav.ok && !this.team.some((t) => t[0] === this.me.c)) {
            this.team.push([this.me.c, this.me.f]); this.me.lock = this.team.length >= this.n; this.sfx(this.me.lock ? "fight" : "select"); this.sendPick(); this.maybeGo();
          }
        }
        break;
      }
      case "load": {
        this.loadT += DT;
        if (!this.sentReady && this.artReady()) { this.sentReady = true; this.link?.send({ t: "rdy" }); }
        if (this.sentReady && this.theirReady) this.startFight();
        else if (this.loadT > 25) this.fail("LOADING TOOK TOO LONG");
        break;
      }
      case "fight": this.tickFight(); break;
      case "result":
        if (nav.back) { this.sfx("back"); this.leave(); }
        else if (nav.ok && this.link && this.link.state === "open" && this.peerName) { this.sfx("select"); this.match = null; this.me.lock = false; this.st = "pick"; this.msg = ""; this.sendPick(); }
        break;
      case "error": if (nav.back || nav.ok) { this.sfx("back"); this.leave(); } break;
    }
  }
  private tickFight() {
    const m = this.match, lock = this.lock, nav = this.c.input.nav;
    if (!m || !lock) return;
    if (nav.pause) { this.quitAsk = !this.quitAsk; this.sfx("select"); }
    if (this.quitAsk && nav.ok) { this.link?.send({ t: "quit" }); this.leave(); return; }
    const me = this.c.input.inp[0];
    lock.sample(me.held, me.edge);
    if (!lock.ready()) { if (++lock.stall > 60 * 30) this.fail("THE OTHER PLAYER STOPPED ANSWERING"); return; }
    lock.stall = 0; const f = lock.fr;
    lock.apply(DT); m.update(DT); lock.fr++;
    if (f % 60 === 0) { const v = m.checksum(); this.mineCk.set(f, v); this.link?.send({ t: "ck", f, v }); this.cmpCk(f); }
  }
  private copyLink() {
    const u = `${location.origin}${location.pathname}?join=${this.code}`;
    try { void navigator.clipboard?.writeText(u); this.copied = 2; } catch { /* no clipboard */ }
  }

  // ---------------------------------------------------------------------------------------------------------------- draw
  draw(g: CanvasRenderingContext2D) { try { this.draw1(g); } catch (e) { console.error(e); g.fillStyle = INK; g.fillRect(0, 0, SW, SH); textC(g, "ONLINE ERROR. ESC TO LEAVE", 160, 84, GOLD, 1, INK); if (this.c.input.nav.back) this.leave(); } }
  private draw1(g: CanvasRenderingContext2D) {
    if ((this.st === "fight" || this.st === "result") && this.match) {
      this.match.draw(g);
      if (this.st === "fight" && this.lock && this.lock.stall > 20) textC(g, "WAITING FOR THE OTHER PLAYER", 160, 20, GOLD, 1, INK);
      if (this.st === "fight" && this.quitAsk) { panel(g, 70, 66, 180, 46, PINK); textC(g, "LEAVE THE MATCH?", 160, 74, "#fff", 1, INK); textC(g, "ENTER LEAVES  ESC STAYS", 160, 92, LILAC, 1, INK); }
      if (this.st === "result") this.drawResult(g);
      return;
    }
    g.fillStyle = INK; g.fillRect(0, 0, SW, SH);
    g.fillStyle = "#2a1b4a"; for (let i = 0; i < 12; i++) g.fillRect(0, i * 16 + ((this.t * 12) % 16), SW, 1);
    textC(g, "ONLINE", 160, 6, "#fff", 2, "#7a2a6a");
    switch (this.st) {
      case "menu":
        ["CREATE A ROOM", "JOIN WITH A CODE"].forEach((s, i) => { const y = 70 + i * 22, on = i === this.sel; panel(g, 80, y - 5, 160, 18, on ? GOLD : PINK); textC(g, s, 160, y, on ? "#fff" : LILAC, 1, INK); });
        textC(g, "SHARE THE CODE WITH A FRIEND AND FIGHT", 160, 130, LILAC, 1, INK); textC(g, "ESC TO GO BACK", 160, 160, "#8a78b8", 1, INK); break;
      case "code":
        textC(g, "TYPE THE MATCH CODE", 160, 50, LILAC, 1, INK);
        for (let i = 0; i < 5; i++) { panel(g, 82 + i * 30, 70, 26, 34, i === this.code.length ? GOLD : PINK); if (this.code[i]) textC(g, this.code[i], 95 + i * 30, 80, "#fff", 2, INK); }
        textC(g, "ENTER TO JOIN  ESC TO GO BACK", 160, 130, "#8a78b8", 1, INK); break;
      case "wait": {
        const open = this.link?.state === "open";
        if (this.role === "host") {
          textC(g, "YOUR MATCH CODE", 160, 40, LILAC, 1, INK);
          for (let i = 0; i < this.code.length; i++) { panel(g, 82 + i * 30, 56, 26, 34, MINT); textC(g, this.code[i], 95 + i * 30, 66, "#fff", 2, INK); }
          textC(g, open ? "WAITING FOR YOUR FRIEND" + ".".repeat(Math.floor(this.t * 2) % 4) : "CONNECTING" + ".".repeat(Math.floor(this.t * 3) % 4), 160, 108, GOLD, 1, INK);
          textC(g, this.copied > 0 ? "LINK COPIED" : "C COPIES AN INVITE LINK", 160, 126, this.copied > 0 ? MINT : SKY, 1, INK);
        } else textC(g, "JOINING " + this.code + ("." .repeat(Math.floor(this.t * 3) % 4)), 160, 90, GOLD, 1, INK);
        textC(g, "ESC TO CANCEL", 160, 160, "#8a78b8", 1, INK);
        if (this.copied > 0) this.copied -= DT; break;
      }
      case "pick": this.drawPick(g); break;
      case "load": textC(g, "LOADING FIGHTERS" + ".".repeat(Math.floor(this.t * 3) % 4), 160, 84, GOLD, 1, INK); textC(g, this.sentReady ? "WAITING FOR " + (this.peerName || "THE OTHER PLAYER") : "", 160, 102, LILAC, 1, INK); break;
      case "error": panel(g, 40, 62, 240, 52, PINK); textC(g, "ONLINE ERROR", 160, 70, GOLD, 1, INK); wrapC(g, this.msg, 160, 86); textC(g, "PRESS ENTER", 160, 126, "#8a78b8", 1, INK); break;
      default: break;
    }
  }
  private drawResult(g: CanvasRenderingContext2D) {
    g.fillStyle = "rgba(10,4,26,.72)"; g.fillRect(0, 0, SW, SH);
    const won = this.winner === this.slot, draw = this.winner < 0;
    textC(g, draw ? "DRAW" : won ? "YOU WIN" : "YOU LOSE", 160, 60, won ? MINT : draw ? GOLD : PINK, 3, INK);
    if (this.msg) textC(g, this.msg, 160, 92, LILAC, 1, INK);
    const again = !!(this.link && this.link.state === "open" && this.peerName);
    textC(g, again ? "ENTER FOR A REMATCH" : "OPPONENT IS GONE", 160, 120, "#fff", 1, INK); textC(g, "ESC TO LEAVE", 160, 136, "#8a78b8", 1, INK);
  }
  private faceOf(formIdx: number, g: CanvasRenderingContext2D, x: number, y: number, size: number) {
    // the new sprite (the approved draft's idle frame, fitted into the square) wherever the draft plays in a match
    const slug = this.forms[formIdx]?.slug;
    if (usingDraft(slug)) {
      const fr = sheetFrame(slug, 0);
      if (fr) { const sc = Math.min(size / fr.width, size / fr.height), w = fr.width * sc, h = fr.height * sc; g.drawImage(fr, 0, 0, fr.width, fr.height, x + (size - w) / 2, y + size - h, w, h); return; }
    }
    // the whole 28x28 portrait, so the face shows (a crop of its corner was only hair)
    const art = portraitArt(formIdx);
    if (art) { g.drawImage(art, 0, 0, 28, 28, x, y, size, size); return; }
    if (size >= L && drawIcon(g, formIdx, x, y)) return;
    g.drawImage(portrait(this.forms[formIdx]), 0, 0, 28, 28, x, y, size, size);
  }
  private drawPick(g: CanvasRenderingContext2D) {
    const n = this.chars.length, row = Math.floor(this.me.c / COLS), top = Math.max(0, Math.min(Math.ceil(n / COLS) - VIS, row - Math.floor(VIS / 2)));
    const mine = this.charOf(this.me), pc = this.chars[this.me.c];
    const on = this.peerName || "OPPONENT";
    text(g, "YOU", 6, 14, PINK, 1, INK); text(g, on, 36, 14, SKY, 1, INK);
    textC(g, `${this.n}V${this.n}${this.n > 1 ? " TAG" : ""}  STAGE ${this.stageName()}`, 112, 30, GOLD, 1, INK);
    textC(g, `TIME ${this.time || "INF"}  ROUNDS ${this.rounds}${this.slot === 0 ? "  HOST: Z X V B" : "  HOST SETS RULES"}`, 112, 36, LILAC, 1, INK);
    g.save(); g.beginPath(); g.rect(X0 - 2, Y0 - 1, COLS * CELL + 3, VIS * CELL + 1); g.clip();
    this.chars.forEach((c, i) => {
      const x = X0 + (i % COLS) * CELL, y = Y0 + (Math.floor(i / COLS) - top) * CELL;
      if (y < Y0 - CELL || y > Y0 + VIS * CELL) return;
      const isMe = i === this.me.c, shown = isMe ? c.forms[Math.min(this.me.f, c.forms.length - 1)] : c.forms[0];
      g.fillStyle = "#2a1b4a"; g.fillRect(x, y, L, L);
      this.faceOf(shown, g, x, y, L);
      if (this.team.some((t) => t[0] === i)) { g.fillStyle = "rgba(127,232,200,.45)"; g.fillRect(x, y, L, L); }
      if (isMe) { g.strokeStyle = this.me.lock ? MINT : GOLD; g.lineWidth = 1; g.strokeRect(x - .5, y - .5, L + 1, L + 1); }
    });
    g.restore();
    // the preview: the fighter under the cursor, standing, with its name and form
    const PX = 228, PW = SW - PX - 4;
    panel(g, PX, 8, PW, 112, PINK);
    const sp = sheetFrame(mine.slug, 0);
    if (sp) { const sc = Math.min((PW - 6) / sp.width, 74 / sp.height), w = sp.width * sc, h = sp.height * sc; g.drawImage(sp, 0, 0, sp.width, sp.height, PX + PW / 2 - w / 2, 12 + (74 - h), w, h); }
    else this.faceOf(pc.forms[Math.min(this.me.f, pc.forms.length - 1)], g, PX + PW / 2 - 14, 40, 28);
    textC(g, pc.n.toUpperCase().slice(0, 14), PX + PW / 2, 92, "#fff", 1, INK);
    textC(g, mine.name.toUpperCase().slice(0, 14), PX + PW / 2, 104, LILAC, 1, INK);
    // the two teams: yours (faces) and theirs (filled in as they pick)
    for (let i = 0; i < this.n; i++) {
      const t = this.team[i], x = PX + 2 + i * 28, x2 = PX + 2 + i * 28;
      g.fillStyle = "#2a1b4a"; g.fillRect(x, 126, 26, 22); g.fillRect(x2, 154, 26, 22);
      if (t) this.faceOf(this.chars[t[0]].forms[Math.min(t[1], this.chars[t[0]].forms.length - 1)], g, x + 2, 127, 20);
      if (i < this.themTeam.length) { const tt = this.themTeam[i]; if (tt && this.chars[tt[0]]) this.faceOf(this.chars[tt[0]].forms[Math.min(tt[1], this.chars[tt[0]].forms.length - 1)], g, x2 + 2, 155, 20); }
    }
    text(g, "YOU", PX + 2, 120, PINK, 1, INK); text(g, on.slice(0, 9), PX + 2, 149, SKY, 1, INK);
    const hint = this.me.lock ? "LOCKED IN. WAITING FOR " + (this.peerName || "THE OTHER PLAYER") : `ENTER PICKS ${this.team.length}/${this.n}  ${keyName(this.c.settings.binds[0].form)} FORM  ESC BACK`;
    textC(g, hint, 114, 168, this.me.lock ? MINT : "#8a78b8", 1, INK);
  }
}
const wrapC = (g: CanvasRenderingContext2D, s: string, x: number, y: number) => {
  const out: string[] = []; let cur = "";
  for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > 36 && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  out.push(cur); out.forEach((l, i) => textC(g, l, x, y + i * 9, "#fff", 1, INK));
};

