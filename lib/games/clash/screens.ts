// Every screen that is not the fight: title, main menu, how to play, settings, key rebinding, fighter select, results.
import { SW, SH, GROUND, stageCount, getStage, frameFor, portrait, OX, OY } from "./gfx";
import { text, textC, textW } from "./font";
import { getRoster, getChars, packStage, ARCH_NAME, type Char, type Pick } from "./roster";
import { StageDirector, type StageDef } from "./stageev";
import { drawAnim, frameAt, animLen, img, stageArt, drawIcon } from "./assets";
import { ACTIONS, ACTION_LABEL, DEFAULT_SETTINGS, DEFAULT_BINDS, keyName, type Action, type Settings } from "./settings";
import type { Input } from "./input";
import type { Audio8 } from "./audio";

export type Screen = "title" | "menu" | "how" | "settings" | "rebind" | "setup" | "select" | "stage" | "result";
export interface Ctx { /** the next match is a practice room */ setTraining?(on: boolean): void; /** the next three-fighter match is two humans against a boss */ setCoop?(on: boolean): void; /** download the last match as a video */ saveReplay?(): boolean; /** open the online lobby */ online?(): void; input: Input; audio: Audio8; settings: Settings; save(): void; start(chars: Char[], cpu: boolean[], stage: number, teams?: Char[][]): void; fullscreen(): void }
export interface MatchResult { winner: number; chars: Char[]; cpu: boolean[]; stage: number; rounds: number[]; teams?: Char[][]; star?: Char }

const PINK = "#ff6fae", MINT = "#7fe8c8", GOLD = "#ffd86b", SKY = "#6fd6ff", INK = "#120a22", PLUM = "#2a1b4a", LILAC = "#c9b8ff";
const wrap = (s: string, w: number, max = 9): string[] => {
  const out: string[] = []; let cur = "";
  for (const word of s.split(" ")) { if ((cur + " " + word).trim().length > w && cur) { out.push(cur); cur = word; } else cur = (cur + " " + word).trim(); }
  if (cur) out.push(cur);
  return out.slice(0, max).map((l) => l.slice(0, w));
};
function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = "rgba(26,14,52,.82)", edge = PINK) {
  g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = fill; g.fillRect(x, y, w, h);
  g.fillStyle = edge; g.fillRect(x + 2, y, w - 4, 1); g.fillRect(x + 2, y + h - 1, w - 4, 1); g.fillRect(x, y + 2, 1, h - 4); g.fillRect(x + w - 1, y + 2, 1, h - 4);
  g.fillStyle = INK; g.fillRect(x, y, 1, 1); g.fillRect(x + w - 1, y, 1, 1); g.fillRect(x, y + h - 1, 1, 1); g.fillRect(x + w - 1, y + h - 1, 1, 1);
}

interface Petal { x: number; y: number; vx: number; vy: number; p: number }
type Row = { label: string; kind: "num" | "opt" | "bool" | "act"; key?: keyof Settings; opts?: number[]; fmt?: (v: number) => string; act?: string };

export class Screens {
  scr: Screen = "title"; t = 0;
  menuSel = 0; setSel = 0; rbSel = 0; rbPlayer = 0; listening = false; howPage = 0; resSel = 0;
  solo = false; tag = false;
  /** the 1v1v1 free-for-all: a third cursor, and with solo on both others are CPUs */
  three = false;
  private get np() { return this.three ? 3 : 2; }
  /** cur: the character under each cursor; form: which of its forms; picks: locked-in forms (roster indices) */
  sel = { picks: [[], [], []] as number[][], cur: [0, 3, 6], form: [0, 0, 0], ready: [false, false, false], stage: -1, go: 0, roulette: 0, cpuLocked: false, moved: [0, 0, 0], focus: 0, scroll: 0 };
  result: MatchResult | null = null;
  private petals: Petal[] = [];
  private pair: [Char, Char];
  private pairT = 0;
  private roster = getRoster();
  private chars: Pick[] = getChars();
  private bgI = 0;
  /** the menu backdrop: some fighter's animated home scene, a new one every few seconds */
  private home = { i: -1, t: 0, next: -1 };

  constructor(private c: Ctx) {
    for (let i = 0; i < 26; i++) this.petals.push({ x: Math.random() * SW, y: Math.random() * SH, vx: 10 + Math.random() * 14, vy: 12 + Math.random() * 14, p: Math.random() * 6 });
    this.pair = this.pickPair();
  }
  private pickPair(): [Char, Char] {
    const r = () => this.roster[this.chars[Math.floor(Math.random() * this.chars.length)].forms[0]];
    let a = r(), b = r(); while (b === a && this.chars.length > 1) b = r();
    return [a, b];
  }
  private formOf(p: number) { const c = this.chars[this.sel.cur[p]]; return c.forms[this.sel.form[p] % c.forms.length]; }
  go(s: Screen) {
    if (this.surv && (s === "menu" || s === "title")) this.endSurv();
    if (s === "menu" || s === "title") { this.survMode = false; this.coop = false; }
    this.scr = s; this.t = 0; this.c.input.flush(); this.c.input.capture = null; this.listening = false;
    this.c.audio.playMusic(s === "select" || s === "stage" ? 3 : s === "result" ? 5 : 7);
    if (s === "select") { this.sel.ready = [false, false, false]; this.sel.picks = [[], [], []]; this.sel.go = 0; this.sel.roulette = 0; this.sel.cpuLocked = false; }
    if (s === "result") {
      this.resSel = 0; this.saved = 0;
      if (this.surv && this.result) {
        if (this.result.winner === 0) this.surv.streak++;
        else this.surv.over = true;
        if (this.surv.streak > this.surv.best) { this.surv.best = this.surv.streak; try { localStorage.setItem("cupcake.clash.best.v1", String(this.surv.best)); } catch { /* ignore */ } }
      }
    }
    this.c.input.soloMode = false;
  }
  /** Versus on one keyboard opens with a ban phase: each player bans five characters, and nobody can pick them. */
  banPhase = false; bans: number[][] = [[], [], []]; prot: number[][] = [[], [], []]; private banDone = [false, false];
  /** match setup, kept between matches: team size (1v1, 2v2, 3v3, 4v4, 5v5, 10v10), the ban or protect phase and how many each */
  static readonly SIZES = [1, 2, 3, 4, 5, 10]; static readonly COUNTS = [1, 2, 3, 5, 8, 10];
  /** draft picks: the two players take turns, and a fighter one side has taken is gone for the other */
  draft = false; private turn = 0; private draftLog: number[] = [];
  private get draftOn() { return this.draft && this.teamN > 1 && !this.solo && !this.three; }
  private taken(ci: number) { return this.sel.picks.some((ps) => ps.some((f) => (this.roster[f].charIdx ?? f) === this.chars[ci].forms[0] || this.chars[ci].forms.includes(f))); }
  teamN = 1; banMode = 1; banN = 5; setupRow = 0; private setupSolo = false;
  private phases: ("protect" | "ban")[] = []; private phaseI = 0;
  /** survival: beat CPU fighters in a row, each tougher than the last. State lives here between matches. */
  surv: { ch: Char; streak: number; base: number; over: boolean; best: number } | null = null; private survMode = false; private saved = 0;
  private survBest() { try { return +(localStorage.getItem("cupcake.clash.best.v1") || 0); } catch { return 0; } }
  private endSurv() { if (this.surv) this.c.settings.difficulty = this.surv.base; this.surv = null; this.survMode = false; }
  private survFight() {
    const sv = this.surv!; this.c.settings.difficulty = Math.min(5, sv.base + Math.floor(sv.streak / 2));
    const foe = this.roster[this.chars[Math.floor(Math.random() * this.chars.length)].forms[0]];
    this.c.input.soloMode = true; this.c.start([sv.ch, foe], [false, true], Math.floor(Math.random() * stageCount()));
  }
  private get phase() { return this.phases[this.phaseI] ?? "ban"; }
  private get lim() { return this.phase === "protect" ? Math.max(1, this.banN >> 1) : this.banN; }
  isBanned(ci: number) { return this.bans[0].includes(ci) || this.bans[1].includes(ci); }
  isProtected(ci: number) { return this.prot[0].includes(ci) || this.prot[1].includes(ci); }
  /** two humans against a boss: P3 is the CPU boss, picked at random once both players have locked in */
  coop = false;
  startSelect(solo: boolean, tag = false, three = false, ban = false) {
    void ban; if (!three) this.coop = false; this.c.setCoop?.(this.coop && three);
    this.solo = solo; this.three = three; this.tag = tag && !three; this.teamN = this.tag ? Math.max(2, this.teamN) : 1;
    this.c.input.soloMode = solo; this.go("select"); this.c.input.soloMode = solo;
    this.bans = [[], [], []]; this.prot = [[], [], []]; this.banDone = [false, false]; this.phaseI = 0; this.turn = 0; this.draftLog = [];
    this.phases = this.banMode === 2 ? ["protect", "ban"] : ["ban"];
    this.banPhase = this.banMode > 0 && !solo && !three;
  }
  /** the versus and team entries go through the setup screen first */
  openSetup(solo: boolean, team: boolean) { this.setupSolo = solo; if (team && this.teamN < 2) this.teamN = 3; if (!team) this.teamN = 1; this.setupRow = 0; this.go("setup"); }
  private updSetup() {
    const nav = this.c.input.nav, rows = this.setupSolo ? 2 : 5, step = (a: readonly number[], v: number, d: number) => a[(a.indexOf(v) + d + a.length * 4) % a.length] ?? a[0];
    if (nav.up) { this.setupRow = (this.setupRow + rows - 1) % rows; this.sfx("select"); }
    if (nav.down) { this.setupRow = (this.setupRow + 1) % rows; this.sfx("select"); }
    const d = nav.right ? 1 : nav.left ? -1 : 0;
    if (d) {
      this.sfx("select");
      if (this.setupRow === 0) this.teamN = step(Screens.SIZES, this.teamN, d);
      else if (this.setupRow === 1 && !this.setupSolo) this.banMode = (this.banMode + 3 + d) % 3;
      else if (this.setupRow === 2) this.banN = step(Screens.COUNTS, this.banN, d);
      else if (this.setupRow === 3) this.draft = !this.draft;
    }
    if (nav.back || nav.pause) { this.sfx("back"); this.go("menu"); return; }
    if (nav.ok && this.setupRow === rows - 1) { this.sfx("fight"); this.startSelect(this.setupSolo, this.teamN > 1); }
  }
  private drawSetup(g: CanvasRenderingContext2D) {
    this.backdrop(g, .6); textC(g, this.setupSolo ? "TEAM SETUP" : "MATCH SETUP", 160, 14, "#fff", 2, "#7a2a6a");
    const nn = this.teamN, size = `${nn}V${nn}`, mode = ["OFF", "BAN PHASE", "PROTECT + BAN"][this.banMode];
    const rows: [string, string][] = this.setupSolo ? [["TEAM SIZE", size], ["START", ""]] : [["TEAM SIZE", size], ["PRE-FIGHT", mode], ["EACH PLAYER", this.banMode === 0 ? "-" : this.banMode === 2 ? `PROTECT ${Math.max(1, this.banN >> 1)}  BAN ${this.banN}` : `BAN ${this.banN}`], ["DRAFT PICKS", this.teamN > 1 ? (this.draft ? "ON  TAKE TURNS" : "OFF") : "-"], ["START", ""]];
    rows.forEach(([k, v], i) => {
      const y = 48 + i * 22, on = i === this.setupRow;
      panel(g, 40, y - 4, 240, 18, on ? "rgba(255,111,174,.35)" : "rgba(26,14,52,.8)", on ? GOLD : LILAC);
      text(g, k, 50, y, on ? "#fff" : LILAC, 1, INK);
      if (v) text(g, (on ? "< " : "") + v + (on ? " >" : ""), 270 - textW((on ? "< " : "") + v + (on ? " >" : "")), y, on ? GOLD : "#fff", 1, INK);
    });
    textC(g, this.teamN > 1 ? "Q SWAPS TO THE NEXT FIGHTER   HOLD Q FOR AN ASSIST" : "LEFT RIGHT CHANGE   PUNCH OK   KICK BACK", 160, 150, "#9fe8ff", 1, INK);
    textC(g, "LEFT RIGHT CHANGE   PUNCH OK   KICK BACK", 160, 162, "#8a78b8", 1, INK);
  }
  private sfx = (n: Parameters<Audio8["sfx"]>[0]) => this.c.audio.sfx(n);

  // --------------------------------------------------------------- update ----------------------------------------------------
  update(dt: number) {
    this.t += dt; const nav = this.c.input.nav;
    for (const p of this.petals) { p.x += p.vx * dt + Math.sin(this.t * 2 + p.p) * .3; p.y += p.vy * dt; if (p.y > SH + 4 || p.x > SW + 4) { p.x = -4 - Math.random() * 40; p.y = Math.random() * SH * .6 - 10; } }
    this.pairT += dt; if (this.pairT > 6) { this.pairT = 0; this.pair = this.pickPair(); }
    this.bgI = Math.floor(this.t / 9);
    this.updHome(dt);
    switch (this.scr) {
      case "title": if (nav.any || nav.ok) { this.sfx("fight"); this.go("menu"); } break;
      case "menu": {
        const items = 12;
        if (nav.up) { this.menuSel = (this.menuSel + items - 1) % items; this.sfx("select"); }
        if (nav.down) { this.menuSel = (this.menuSel + 1) % items; this.sfx("select"); }
        if (nav.back) { this.sfx("back"); this.go("title"); }
        if (nav.ok) {
          this.sfx("select"); this.c.setTraining?.(this.menuSel === 6);
          if (this.menuSel === 0) this.openSetup(false, false);
          else if (this.menuSel === 1) this.startSelect(true);
          else if (this.menuSel === 2) this.openSetup(false, true);
          else if (this.menuSel === 3) this.openSetup(true, true);
          else if (this.menuSel === 4) this.startSelect(false, false, true);
          else if (this.menuSel === 5) this.startSelect(true, false, true);
          else if (this.menuSel === 6) this.startSelect(true);
          else if (this.menuSel === 7) { this.survMode = true; this.surv = null; this.startSelect(true); }
          else if (this.menuSel === 8) { this.coop = true; this.startSelect(false, false, true); }
          else if (this.menuSel === 9) { this.c.online?.(); }
          else if (this.menuSel === 10) { this.setSel = 0; this.go("settings"); }
          else { this.howPage = 0; this.go("how"); }
        }
        break;
      }
      case "how":
        if (nav.left) { this.howPage = (this.howPage + 5) % 6; this.sfx("select"); } if (nav.right) { this.howPage = (this.howPage + 1) % 6; this.sfx("select"); }
        if (nav.back || nav.ok || nav.pause) { this.sfx("back"); this.go("menu"); }
        break;
      case "settings": this.updSettings(); break;
      case "rebind": this.updRebind(); break;
      case "setup": this.updSetup(); break;
      case "select": this.updSelect(dt); break;
      case "stage": this.updStage(dt); break;
      case "result": {
        const n = this.surv ? 2 : 4;
        if (nav.up) { this.resSel = (this.resSel + n - 1) % n; this.sfx("select"); }
        if (nav.down) { this.resSel = (this.resSel + 1) % n; this.sfx("select"); }
        if (nav.ok && this.t > .5 && this.surv) {
          this.sfx("select");
          if (this.resSel === 1) this.go("menu");
          else if (this.surv.over) { this.endSurv(); this.survMode = true; this.startSelect(true); }
          else this.survFight();
        } else if (nav.ok && this.t > .5) {
          this.sfx("select"); const r = this.result;
          if (this.resSel === 0 && r) { this.c.input.soloMode = r.cpu[1]; this.c.start(r.chars, r.cpu, r.stage, r.teams); }
          else if (this.resSel === 1) this.startSelect(this.result?.cpu[1] ?? false, !!this.result?.teams, this.result?.chars.length === 3);
          else if (this.resSel === 2) { this.saved = this.c.saveReplay?.() ? 2 : -2; }
          else this.go("menu");
        }
        break;
      }
    }
  }

  private rows(): Row[] {
    const s = this.c.settings;
    void s;
    return [
      { label: "MASTER VOLUME", kind: "num", key: "master" }, { label: "MUSIC", kind: "num", key: "music" }, { label: "SOUND FX", kind: "num", key: "sfx" },
      { label: "ROUND TIME", kind: "opt", key: "time", opts: [30, 60, 90, 99, 120, 180, 240, 300, 0], fmt: (v) => (!v ? "INFINITE" : v >= 120 ? `${v / 60} MIN` : String(v)) },
      { label: "ROUNDS TO WIN", kind: "opt", key: "rounds", opts: [1, 2, 3, 4], fmt: String },
      { label: "CPU LEVEL", kind: "opt", key: "difficulty", opts: [0, 1, 2, 3, 4, 5], fmt: (v) => ["EASY", "NORMAL", "HARD", "INSANE", "NIGHTMARE", "PERFECT"][v] },
      { label: "SCREEN SHAKE", kind: "bool", key: "shake" }, { label: "CONTROL HINTS", kind: "bool", key: "hints" },
      { label: "PLAYER 1 CONTROLS", kind: "act", act: "p1" }, { label: "PLAYER 2 CONTROLS", kind: "act", act: "p2" }, { label: "PLAYER 3 CONTROLS", kind: "act", act: "p3" },
      { label: "RESET ALL", kind: "act", act: "reset" }, { label: "BACK", kind: "act", act: "back" },
    ];
  }
  private applyAudio() { const s = this.c.settings; this.c.audio.setVolumes(s.master, s.music, s.sfx); }
  private updSettings() {
    const nav = this.c.input.nav, rows = this.rows(), s = this.c.settings, row = rows[this.setSel];
    if (nav.up) { this.setSel = (this.setSel + rows.length - 1) % rows.length; this.sfx("select"); }
    if (nav.down) { this.setSel = (this.setSel + 1) % rows.length; this.sfx("select"); }
    const dir = nav.right ? 1 : nav.left ? -1 : 0;
    const rec = s as unknown as Record<string, number | boolean>;
    if (dir && row.key) {
      if (row.kind === "num") rec[row.key] = Math.max(0, Math.min(10, (rec[row.key] as number) + dir));
      else if (row.kind === "bool") rec[row.key] = !rec[row.key];
      else if (row.kind === "opt" && row.opts) { const i = row.opts.indexOf(rec[row.key] as number); rec[row.key] = row.opts[(i + dir + row.opts.length) % row.opts.length]; }
      this.applyAudio(); this.c.save(); this.sfx("select");
    }
    if (nav.ok && row.kind === "act") {
      this.sfx("select");
      if (row.act === "p1" || row.act === "p2" || row.act === "p3") { this.rbPlayer = Number(row.act[1]) - 1; this.rbSel = 0; this.go("rebind"); }
      else if (row.act === "reset") { Object.assign(s, { ...DEFAULT_SETTINGS, binds: DEFAULT_BINDS.map((d) => ({ ...d })) }); this.applyAudio(); this.c.save(); }
      else this.go("menu");
    } else if (nav.ok && row.kind === "bool" && row.key) { rec[row.key] = !rec[row.key]; this.c.save(); }
    if (nav.back || nav.pause) { this.sfx("back"); this.go("menu"); }
  }
  private updRebind() {
    const nav = this.c.input.nav, n = ACTIONS.length + 2, binds = this.c.settings.binds[this.rbPlayer];
    if (this.listening) return; // the capture callback handles the next key
    if (nav.up) { this.rbSel = (this.rbSel + n - 1) % n; this.sfx("select"); }
    if (nav.down) { this.rbSel = (this.rbSel + 1) % n; this.sfx("select"); }
    if (nav.back || nav.pause) { this.sfx("back"); this.go("settings"); return; }
    if (nav.ok) {
      if (this.rbSel < ACTIONS.length) {
        const act = ACTIONS[this.rbSel]; this.listening = true; this.sfx("select");
        this.c.input.capture = (code: string) => {
          if (code === "Escape") { this.listening = false; this.c.input.capture = null; this.c.input.flush(); return true; }
          const old = binds[act];
          for (const o of ACTIONS) if (o !== act && binds[o] === code) binds[o] = old; // swap so no key is ever bound twice
          binds[act] = code; this.c.save(); this.listening = false; this.c.input.capture = null; this.c.input.flush(); this.sfx("fight");
          return true;
        };
      } else if (this.rbSel === ACTIONS.length) { Object.assign(binds, DEFAULT_BINDS[this.rbPlayer]); this.c.save(); this.sfx("heal"); }
      else this.go("settings");
    }
  }

  // --- character select ---
  // the grid shows the portraits at their real size (a 24px crop of the 28px art), so faces stay readable; it scrolls
  static COLS = 7; static CELL = 25; static X0 = 73; static Y0 = 20; static VIS = 5;
  private move(p: number, dx: number, dy: number) {
    const n = this.chars.length, C = Screens.COLS, rows = Math.ceil(n / C);
    let i = this.sel.cur[p], x = i % C, y = Math.floor(i / C);
    x = (x + dx + C) % C; y = (y + dy + rows) % rows;
    i = y * C + x; if (i >= n) i = dy ? (dy > 0 ? x : (rows - 2) * C + x) : n - 1;
    this.sel.cur[p] = Math.min(n - 1, i); this.sel.form[p] = 0; this.sel.focus = p; this.sfx("select");
  }
  private updSelect(dt: number) {
    const inp = this.c.input.inp, S = this.sel, nav = this.c.input.nav, need = this.teamN;
    for (let p = 0; p < this.np; p++) {
      if (this.solo && p >= 1) break;
      if (this.coop && p === 2) continue;
      const e = inp[p].edge, wasReady = S.ready[p];
      if (this.banPhase) {
        if (p > 1) continue;
        const B = this.phase === "protect" ? this.prot[p] : this.bans[p], lim = this.lim;
        if (!this.banDone[p]) {
          if (e.left) this.move(p, -1, 0); if (e.right) this.move(p, 1, 0); if (e.up) this.move(p, 0, -1); if (e.down) this.move(p, 0, 1);
          if (e.blast) { S.cur[p] = Math.floor(Math.random() * this.chars.length); S.focus = p; this.sfx("select"); }
          if (e.punch) {
            // a protected character can never be banned, and nothing can be banned or protected twice
            if (this.isBanned(S.cur[p]) || this.isProtected(S.cur[p])) this.sfx("back");
            else { B.push(S.cur[p]); this.sfx("charge"); if (B.length >= lim) this.banDone[p] = true; }
          }
          if (e.kick && B.length) { B.pop(); this.sfx("back"); }
        } else if (e.kick) { B.pop(); this.banDone[p] = false; this.sfx("back"); }
        continue;
      }
      if (!S.ready[p]) {
        if (e.left) this.move(p, -1, 0); if (e.right) this.move(p, 1, 0); if (e.up) this.move(p, 0, -1); if (e.down) this.move(p, 0, 1);
        if (e.blast) { let ci = Math.floor(Math.random() * this.chars.length), n = 0; while (this.isBanned(ci) && n++ < 50) ci = Math.floor(Math.random() * this.chars.length); S.cur[p] = ci; S.form[p] = Math.floor(Math.random() * this.chars[S.cur[p]].forms.length); S.focus = p; this.sfx("select"); }
        if (e.special && this.chars[S.cur[p]].forms.length > 1) { S.form[p] = (S.form[p] + 1) % this.chars[S.cur[p]].forms.length; this.sfx("charge"); }
        const f = this.formOf(p);
        if (e.punch && S.picks[p].includes(f)) this.sfx("back");
        else if (e.punch && this.isBanned(S.cur[p])) this.sfx("back");
        else if (e.punch && this.draftOn && (p !== this.turn || this.taken(S.cur[p]))) this.sfx("back");
        else if (e.punch) {
          S.picks[p].push(f); this.sfx(S.picks[p].length >= need ? "fight" : "select"); if (S.picks[p].length >= need) S.ready[p] = true;
          if (this.draftOn) { this.draftLog.push(p); const q = 1 - p; if (S.picks[q].length < need) this.turn = q; }
        }
      } else if (e.kick && !this.draftOn) { S.ready[p] = false; S.picks[p].pop(); this.sfx("back"); }
      if (this.draftOn && e.kick) {
        // only the latest pick can be taken back, and only by whoever made it
        if (this.draftLog.length && this.draftLog[this.draftLog.length - 1] === p) { this.draftLog.pop(); S.picks[p].pop(); S.ready[p] = false; this.turn = p; this.sfx("back"); }
        else if (!this.draftLog.length) { this.sfx("back"); this.go("menu"); return; }
        else this.sfx("back");
      } else if (!wasReady && e.kick) {
        if (S.picks[p].length > 0) { S.picks[p].pop(); this.sfx("back"); }
        else if (!S.ready.some((r, i) => r && i !== p && i < this.np)) { this.sfx("back"); this.go("menu"); return; }
      }
    }
    if (this.banPhase && this.banDone[0] && this.banDone[1] && this.phaseI < this.phases.length - 1) { this.phaseI++; this.banDone = [false, false]; this.sfx("fight"); }
    else if (this.banPhase && this.banDone[0] && this.banDone[1]) {
      this.banPhase = false; this.sfx("fight");
      // both cursors start on a character that is still allowed
      for (let p = 0; p < 2; p++) { let i = S.cur[p], n = 0; while (this.isBanned(i) && n++ < this.chars.length) i = (i + 1) % this.chars.length; S.cur[p] = i; }
    }
    if (this.coop && S.ready[0] && S.ready[1] && !S.ready[2]) {
      // the boss is a random fighter; a short roulette like the CPU's in one-player games
      S.roulette += dt; if (Math.floor(S.roulette * 18) !== Math.floor((S.roulette - dt) * 18)) { S.cur[2] = Math.floor(Math.random() * this.chars.length); S.form[2] = 0; this.sfx("select"); }
      if (S.roulette > 1.3) { S.picks[2] = [this.formOf(2)]; S.ready[2] = true; this.sfx("fight"); }
    }
    if (nav.pause) { this.sfx("back"); this.go("menu"); return; }
    // in a one-player game the CPU picks its fighter(s) with a little roulette once you lock yours in
    if (this.solo && S.ready[0] && !S.cpuLocked) {
      S.roulette += dt;
      if (Math.floor(S.roulette * 18) !== Math.floor((S.roulette - dt) * 18)) { for (let p = 1; p < this.np; p++) { S.cur[p] = Math.floor(Math.random() * this.chars.length); S.form[p] = Math.floor(Math.random() * this.chars[S.cur[p]].forms.length); } this.sfx("select"); }
      if (S.roulette > 1.3) {
        const pick = (avoid: number[]) => { let i = Math.floor(Math.random() * this.roster.length); while (avoid.includes(i)) i = Math.floor(Math.random() * this.roster.length); return i; };
        for (let p = 1; p < this.np; p++) { S.picks[p] = [this.formOf(p)]; while (S.picks[p].length < this.teamN) S.picks[p].push(pick(S.picks[p])); S.ready[p] = true; }
        S.cpuLocked = true; this.sfx("fight");
      }
    }
    // the grid follows whoever moved last (a ready player's cursor stops pulling it)
    if (S.ready[S.focus] && !(this.solo && S.focus === 0)) { const nf = [0, 1, 2].find((p) => p < this.np && !S.ready[p]); if (nf !== undefined) S.focus = nf; }
    const row = Math.floor(S.cur[S.focus] / Screens.COLS), rows = Math.ceil(this.chars.length / Screens.COLS);
    let top = Math.round(S.scroll);
    if (row < top) top = row; else if (row > top + Screens.VIS - 1) top = row - Screens.VIS + 1;
    top = Math.max(0, Math.min(Math.max(0, rows - Screens.VIS), top));
    S.scroll += (top - S.scroll) * Math.min(1, dt * 16); if (Math.abs(top - S.scroll) < .02) S.scroll = top;
    if (this.solo && !S.ready[0]) { S.roulette = 0; S.cpuLocked = false; for (let p = 1; p < 3; p++) { S.ready[p] = false; S.picks[p] = []; } }
    if (S.ready.slice(0, this.np).every(Boolean)) {
      S.go += dt;
      if (S.go > .9) {
        // both sides are locked in: now the stage
        if (this.survMode) { this.surv = { ch: this.roster[S.picks[0][0]], streak: 0, base: this.c.settings.difficulty, over: false, best: this.survBest() }; this.survFight(); return; }
        this.stSel = S.stage + 1; this.stDir = null; this.stDirI = -9; this.stRand = 0; this.go("stage");
      }
    } else S.go = 0;
  }
  // ---------------------------------------------------------------- stage select ------------------------------------------------
  /** 0 is RANDOM, i + 1 is stage i. */
  stSel = 0; private stDir: StageDirector | null = null; private stDirI = -9; private stRand = 0;
  private updStage(dt: number) {
    const nav = this.c.input.nav, S = this.sel, n = stageCount() + 1;
    if (nav.left) { this.stSel = (this.stSel + n - 1) % n; this.sfx("select"); }
    if (nav.right) { this.stSel = (this.stSel + 1) % n; this.sfx("select"); }
    if (nav.up) { this.stSel = (this.stSel + n - 8) % n; this.sfx("select"); }
    if (nav.down) { this.stSel = (this.stSel + 8) % n; this.sfx("select"); }
    if (nav.back || nav.pause) { this.sfx("back"); this.go("select"); return; }
    // RANDOM flips through the stages while it is hovered, so it never shows one picture and means another
    this.stRand += dt; const shown = this.stSel === 0 ? Math.floor(this.stRand * 1.4) % stageCount() : this.stSel - 1;
    if (shown !== this.stDirI) { this.stDirI = shown; const def = packStage(shown); this.stDir = def?.anim?.length || def?.events?.length ? new StageDirector(def as StageDef) : null; }
    if (nav.ok) {
      this.sfx("fight"); S.stage = this.stSel - 1;
      const stage = S.stage < 0 ? Math.floor(Math.random() * stageCount()) : S.stage;
      this.c.input.soloMode = this.solo;
      const teams = S.picks.slice(0, this.np).map((ps) => ps.map((i) => this.roster[i]));
      this.c.start(teams.map((t) => t[0]), teams.map((_, p) => this.coop ? p === 2 : p > 0 && this.solo), stage, this.tag ? teams : undefined);
    }
  }
  private drawStage(g: CanvasRenderingContext2D) {
    const n = stageCount(), shown = this.stDirI < 0 ? 0 : this.stDirI, def = packStage(shown), sel = this.stSel;
    // the picture: the stage as it plays, with its looping animation
    const big = stageArt(shown); if (big) g.drawImage(big, 0, 0); else { g.fillStyle = "#120a22"; g.fillRect(0, 0, SW, SH); }
    this.stDir?.drawBack(g, GROUND);
    // top: name, series and the stage's signature trick
    g.fillStyle = "rgba(18,8,40,.78)"; g.fillRect(0, 0, SW, 32);
    textC(g, (sel === 0 ? `RANDOM  ${getStage(shown).name}` : getStage(shown).name).toUpperCase().slice(0, 36), 160, 5, "#fff", 1, INK);
    textC(g, (def?.series ?? "").toUpperCase().slice(0, 40), 160, 14, LILAC, 1, INK);
    if (def?.signature) textC(g, def.signature.toUpperCase().slice(0, 44), 160, 23, MINT, 1, INK);
    // what it does to you
    const evs = [...new Set((def?.events ?? []).map((e) => e.type.toUpperCase()))];
    if (evs.length) { g.fillStyle = "rgba(18,8,40,.7)"; g.fillRect(0, 100, SW, 12); textC(g, ("EVENTS  " + evs.join("  ")).slice(0, 50), 160, 103, GOLD, 1, INK); }
    // bottom: a strip of thumbnails around the cursor
    g.fillStyle = "rgba(18,8,40,.85)"; g.fillRect(0, 118, SW, 62);
    const TW = 40, TH = 23, GAP = 4, vis = 7, y = 130;
    for (let k = -3; k <= 3; k++) {
      const idx = (sel + k + n + 1) % (n + 1), cx = 160 + k * (TW + GAP), x = cx - TW / 2, on = k === 0, w = on ? TW + 8 : TW, h = on ? TH + 5 : TH, xx = cx - w / 2, yy = y + (TH - h) / 2;
      g.fillStyle = on ? PINK : "#3a2d5a"; g.fillRect(xx - 1, yy - 1, w + 2, h + 2);
      if (idx === 0) { g.fillStyle = "#241346"; g.fillRect(xx, yy, w, h); textC(g, "?", cx, yy + h / 2 - 3, GOLD, 1, null); textC(g, "RND", cx, yy + h - 8, LILAC, 1, null); }
      else { const t = stageArt(idx - 1); if (t) g.drawImage(t, 0, 0, 320, 180, xx, yy, w, h); else { g.fillStyle = "#241346"; g.fillRect(xx, yy, w, h); } }
      void x;
    }
    void vis;
    textC(g, `${sel === 0 ? "RANDOM" : sel + " OF " + n}`, 160, 160, "#8a78b8", 1, INK);
    textC(g, "ARROWS CHOOSE  PUNCH FIGHT  KICK BACK", 160, 170, "#8a78b8", 1, INK);
  }

  // --------------------------------------------------------------- draw -----------------------------------------------------
  /** Rolls the menu backdrop on to another fighter's home scene, once the next one has loaded. */
  private updHome(_dt: number) { /* the pack's AI-made house scenes were removed; the backdrop is the stage art until pixel ones exist */ }
  private backdrop(g: CanvasRenderingContext2D, dark = .45) {
    const hc = this.roster[this.home.i], hp = hc?.pack;
    if (hp && hc.slug && drawAnim(g, hc.slug, "home", frameAt(hp.h.ms, (this.home.t * 1000) % animLen(hp.h.ms)), hp.h.c, 160, 90, 0, 0, 2)) {
      const fade = Math.min(1, this.home.t / .4); if (fade < 1) { g.fillStyle = `rgba(18,8,40,${1 - fade})`; g.fillRect(0, 0, SW, SH); }
    } else {
      const a = getStage(this.bgI), b = getStage(this.bgI + 1), k = (this.t % 9) / 9, fade = k > .88 ? (k - .88) / .12 : 0;
      g.drawImage(stageArt(this.bgI % stageCount()) ?? a.img, 0, 0); if (fade > 0) { g.globalAlpha = fade; g.drawImage(stageArt((this.bgI + 1) % stageCount()) ?? b.img, 0, 0); g.globalAlpha = 1; }
    }
    g.fillStyle = `rgba(18,8,40,${dark})`; g.fillRect(0, 0, SW, SH);
    for (const p of this.petals) { g.fillStyle = Math.floor(p.p * 3) % 2 ? "#ffb3d4" : "#ff8fbf"; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); g.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 1, 1, 1); }
  }
  private fighters(g: CanvasRenderingContext2D) {
    const [a, b] = this.pair, ph = Math.floor(this.pairT * 1.2) % 4, st = ["idle", "ki", "idle", "special"][ph] as string, st2 = ["idle", "idle", "punch", "idle"][ph] as string;
    const draw = (ch: Char, x: number, face: number, state: string) => {
      const fr = frameFor(ch, state, this.t, (this.t * 1.6) % 1);
      if (!fr) return;
      g.save(); g.translate(x, GROUND + 14); g.scale(face * 2, 2); g.drawImage(fr, -OX, -OY); g.restore();
    };
    g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(8, GROUND + 14, 80, 3); g.fillRect(232, GROUND + 14, 80, 3);
    draw(a, 46, 1, st); draw(b, 274, -1, st2);
    textC(g, a.name.toUpperCase().slice(0, 12), 46, 36, "#fff", 1, INK); textC(g, b.name.toUpperCase().slice(0, 12), 274, 36, "#fff", 1, INK);
  }
  private logo(g: CanvasRenderingContext2D, y: number, big: boolean) {
    const words: [string, number][] = big ? [["CUPCAKE", 4], ["CLASH", 5]] : [["CUPCAKE CLASH", 3]];
    let yy = y;
    words.forEach(([w, sc], wi) => {
      const total = textW(w, sc), x0 = Math.round(160 - total / 2);
      for (let i = 0; i < w.length; i++) {
        const bob = Math.round(Math.sin(this.t * 3 + i * .7 + wi) * (big ? 2 : 1)), x = x0 + i * 6 * sc, hue = (wi * 40 + i * 14) % 80;
        const col = hue < 30 ? "#ffffff" : hue < 55 ? "#ffd1e6" : "#ffb3d4";
        text(g, w[i], x, yy + bob + 2, "#3a1058", sc, null); text(g, w[i], x, yy + bob, col, sc, PINK);
      }
      yy += 7 * sc + 5;
    });
  }
  private menuList(g: CanvasRenderingContext2D, items: string[], sel: number, y0: number, step: number, sc = 1) {
    items.forEach((it, i) => {
      const y = y0 + i * step, on = i === sel, w = textW(it, sc);
      if (on) { panel(g, 160 - w / 2 - 14, y - 3, w + 28, sc * 7 + 6, "rgba(255,111,174,.35)", GOLD); const bx = Math.round(Math.sin(this.t * 10) * 1.5); text(g, ">", 160 - w / 2 - 11 + bx, y, GOLD, sc, INK); text(g, "<", 160 + w / 2 + 3 - bx, y, GOLD, sc, INK); }
      textC(g, it, 160, y, on ? "#fff" : LILAC, sc, INK);
    });
  }

  draw(g: CanvasRenderingContext2D) {
    g.imageSmoothingEnabled = false;
    switch (this.scr) {
      case "title": {
        this.backdrop(g, .35); this.fighters(g); this.logo(g, 8, true);
        textC(g, "ANIME ARENA FIGHTER", 160, 82, LILAC, 1, INK);
        textC(g, "$ MADE BY JAH $", 160, 98, GOLD, 2, "#7a2a6a");
        textC(g, this.chars.length < this.roster.length ? `${this.chars.length} FIGHTERS  ${this.roster.length} FORMS` : `${this.roster.length} FIGHTERS  2 PLAYERS  ULTIMATES`, 160, 118, "#fff", 1, INK);
        if (Math.floor(this.t * 2.2) % 2 === 0) textC(g, "PRESS ANY KEY", 160, 140, "#fff", 1, "#7a2a6a");
        textC(g, "WASD + FGH  VS  ARROWS + , . /", 160, 170, "#9fb0ff", 1, INK);
        break;
      }
      case "menu": {
        this.backdrop(g, .5); this.logo(g, 10, false);
        this.menuList(g, ["VERSUS  2P", "VS CPU  1P", "TEAM BATTLE  2P", "TEAM VS CPU  1P", "1V1V1  3P", "1V1V1 VS 2 CPU", "TRAINING  1P", "SURVIVAL  1P", "CO-OP BOSS  2P", "ONLINE  2P", "SETTINGS", "HOW TO PLAY"], this.menuSel, 30, 11);
        textC(g, "$ MADE BY JAH $", 160, 168, GOLD, 1, INK);
        break;
      }
      case "how": this.drawHow(g); break;
      case "settings": this.drawSettings(g); break;
      case "rebind": this.drawRebind(g); break;
      case "setup": this.drawSetup(g); break;
      case "select": this.drawSelect(g); break;
      case "stage": this.drawStage(g); break;
      case "result": this.drawResult(g); break;
    }
  }

  private drawHow(g: CanvasRenderingContext2D) {
    this.backdrop(g, .6); textC(g, "HOW TO PLAY", 160, 6, "#fff", 1, "#7a2a6a");
    panel(g, 10, 24, 300, 142);
    const pages: [string, string][][] = [
      [["GOAL", "EMPTY THE OTHER FIGHTER'S LIFE BAR. WIN THE ROUNDS."], ["PUNCH / KICK", "MASH TO STRING A COMBO. EVERY HIT CAN CANCEL INTO THE NEXT."],
        ["BLAST", "FIRE A PROJECTILE. COSTS KI (BLUE BAR)."], ["SPECIALS", "TWO EACH. DOWN OR BACK + SPECIAL FOR THE SECOND. KI."],
        ["ULTIMATE", "FULL PINK BAR. LAND THE OPENING FOR THE FULL ANIMATION."], ["GUARD", "DOWN BLOCKS MID + LOW. HOLDING BACK BLOCKS MID + HIGH."]],
      [["PARRY", "TAP GUARD RIGHT BEFORE A HIT. STUNS THEM, REFLECTS SHOTS."], ["THROW", "PUNCH + KICK UP CLOSE. BEATS GUARD, MISSES A DODGE."],
        ["LAUNCHER", "DOWN + PUNCH THROWS THEM INTO THE AIR. JUMP AFTER THEM."], ["JUMP CANCEL", "TAP UP ON A HIT FOR A HIGH JUMP. UP AGAIN: DOUBLE JUMP."],
        ["SWEEP / SMASH", "DOWN + KICK IS LOW. FORWARD + PUNCH IS A SLOW OVERHEAD."], ["DIVE / SPIKE", "DOWN + KICK OR PUNCH IN THE AIR. THE FLOOR BOUNCES THEM."]],
      [["RUN / DASH", "HOLD FORWARD TO RUN. AFTER ANY ATTACK, HOLD A WAY TO DASH."], ["DODGE", "SIDESTEP. WITH FORWARD, ROLL THROUGH THEM. IN AIR: AIR DASH."],
        ["BLINK", "DODGE + DOWN TELEPORTS BEHIND THEM (25 KI). CANCELS HITS."], ["BREAKER", "DODGE WHILE BEING COMBOED (40 KI) TO BLINK OUT OF IT."],
        ["BURST", "GUARD RIGHT AS A COMBO'S NEXT HIT LANDS TO BREAK IT."], ["BLITZ", "HIT THEM WHILE THEY ARE DOWN (TWICE) TO KEEP IT GOING."]],
      [["WALL BOUNCE", "SLAM THEM INTO THE WALL AT SPEED FOR BONUS DAMAGE."], ["RING OUT", "CLIFF AND LAVA STAGES: KNOCK THEM OFF FOR BIG DAMAGE."],
        ["HAZARDS", "STORMS, GEYSERS, ROCKS AND METEORS HIT BOTH OF YOU."], ["BREAKABLES", "PROPS SMASH. AN ULTIMATE CAN BREAK A CLIFF EDGE OFF."],
        ["TRANSFORM", "GOLD BAR UNDER YOUR FACE FULL: FORM KEY. NEW MOVES."], ["TAG TEAM", "PICK TWO. THE TAG KEY SWAPS IN YOUR PARTNER WITH A KICK."]],
      [["ROMAN CANCEL", "ULT KEY, HALF A BAR: DROP ANY MOVE AT ONCE."], ["EX SPECIAL", "BLAST + SPECIAL, 25 METER: HARDER, ARMORED."],
        ["CANCEL LADDER", "NORMAL, BLAST, SPECIAL, ULT. NEVER BACK DOWN."], ["COUNTER / PUNISH", "HIT MID-SWING OR IN RECOVERY FOR BONUS DAMAGE."],
        ["GUARD METER", "BLOCKING FILLS IT. FULL = GUARD CRUSH. LATE GUARD = INSTANT BLOCK."], ["WAKEUP / TECH", "DOWN: TAP A WAY TO ROLL. PUNCH+KICK TECHS A THROW."]],
    ];
    if (this.howPage < 5) {
      let y = 30;
      for (const [h, d] of pages[this.howPage]) { text(g, h, 18, y, GOLD, 1, INK); const w = wrap(d, 31, 2); w.forEach((l, i) => text(g, l, 100, y + i * 8, "#fff", 1, INK)); y += 8 * Math.max(1, w.length) + 5; }
    } else {
      for (let p = 0; p < 2; p++) {
        const x = p === 0 ? 18 : 168, b = this.c.settings.binds[p];
        text(g, p === 0 ? "PLAYER 1" : "PLAYER 2", x, 30, p === 0 ? PINK : SKY, 1, INK);
        ACTIONS.forEach((a, i) => { const y = 42 + i * 9; text(g, ACTION_LABEL[a].toUpperCase(), x, y, LILAC, 1, INK); text(g, keyName(b[a]), x + 86, y, "#fff", 1, INK); });
      }
      textC(g, "CHANGE THESE IN SETTINGS. CONTROLLERS WORK TOO.", 160, 154, MINT, 1, INK);
    }
    textC(g, `< PAGE ${this.howPage + 1} / 6 >   ANY KEY: BACK`, 160, 170, "#fff", 1, INK);
  }
  private drawSettings(g: CanvasRenderingContext2D) {
    this.backdrop(g, .6); textC(g, "SETTINGS", 160, 4, "#fff", 1, "#7a2a6a");
    const rows = this.rows(), s = this.c.settings as unknown as Record<string, number | boolean>;
    panel(g, 34, 22, 252, 150);
    rows.forEach((r, i) => {
      const y = 28 + i * 11, on = i === this.setSel;
      if (on) { g.fillStyle = "rgba(255,111,174,.4)"; g.fillRect(36, y - 2, 248, 10); }
      text(g, r.label, 44, y, on ? "#fff" : LILAC, 1, INK);
      if (r.kind === "num" && r.key) {
        const v = s[r.key] as number; for (let k = 0; k < 10; k++) { g.fillStyle = k < v ? PINK : "#3a2d5a"; g.fillRect(180 + k * 8, y, 6, 6); } text(g, String(v), 264, y, "#fff", 1, INK);
      } else if ((r.kind === "opt" || r.kind === "bool") && r.key) {
        const v = s[r.key]; const label = r.kind === "bool" ? (v ? "ON" : "OFF") : r.fmt!(v as number);
        text(g, "<", 170, y, on ? GOLD : "#6a5a8a", 1, INK); textC(g, label, 224, y, "#fff", 1, INK); text(g, ">", 272, y, on ? GOLD : "#6a5a8a", 1, INK);
      } else if (on) text(g, ">", 270, y, GOLD, 1, INK);
    });
    textC(g, "UP DOWN SELECT   LEFT RIGHT CHANGE   ESC BACK", 160, 173, LILAC, 1, INK);
  }
  private drawRebind(g: CanvasRenderingContext2D) {
    this.backdrop(g, .65); const p = this.rbPlayer, b = this.c.settings.binds[p];
    textC(g, `PLAYER ${p + 1} CONTROLS`, 160, 6, [PINK, SKY, MINT][p], 1, INK);
    panel(g, 60, 16, 200, 150, "rgba(26,14,52,.88)", p === 0 ? PINK : SKY);
    for (let i = 0; i < ACTIONS.length + 2; i++) {
      const y = 22 + i * 10, on = i === this.rbSel;
      if (on) { g.fillStyle = "rgba(255,111,174,.4)"; g.fillRect(62, y - 2, 196, 10); }
      if (i < ACTIONS.length) {
        const a: Action = ACTIONS[i];
        text(g, ACTION_LABEL[a].toUpperCase(), 72, y, on ? "#fff" : LILAC, 1, INK);
        const listening = on && this.listening, val = listening ? (Math.floor(this.t * 4) % 2 ? "PRESS A KEY" : "...") : keyName(b[a]);
        text(g, val, 244 - textW(val), y, listening ? GOLD : "#fff", 1, INK);
      } else text(g, i === ACTIONS.length ? "RESET TO DEFAULT" : "BACK", 72, y, on ? "#fff" : LILAC, 1, INK);
    }
    textC(g, this.listening ? "PRESS THE NEW KEY  (ESC CANCELS)" : "OK TO REBIND   A USED KEY SWAPS", 160, 172, MINT, 1, INK);
  }

  private drawSelect(g: CanvasRenderingContext2D) {
    const S = this.sel, C = Screens.COLS, CELL = Screens.CELL, L = CELL - 1, X0 = Screens.X0, Y0 = Screens.Y0, VH = Screens.VIS * CELL;
    const rows = Math.ceil(this.chars.length / C), at = (i: number) => ({ x: X0 + (i % C) * CELL, y: Math.round(Y0 + (Math.floor(i / C) - S.scroll) * CELL) });
    this.backdrop(g, .62); textC(g, this.banPhase ? (this.phase === "protect" ? `PROTECT PHASE  ${this.lim} EACH` : `BAN PHASE  ${this.lim} EACH`) : this.draftOn ? `DRAFT  P${this.turn + 1} PICKS  ${this.sel.picks[0].length + this.sel.picks[1].length + 1}/${this.teamN * 2}` : this.tag ? `PICK YOUR TEAM OF ${this.teamN}` : "SELECT FIGHTER", 160, 2, "#fff", 1, "#7a2a6a");
    // the series each cursor is on, so you know where a face is from
    const src0 = shortSrc(this.chars[S.cur[0]].src), src1 = this.solo && !S.ready[0] ? "" : shortSrc(this.chars[S.cur[1]].src);
    text(g, src0, X0, 11, PINK, 1, INK); text(g, src1, X0 + C * CELL - 1 - textW(src1), 11, SKY, 1, INK);
    g.save(); g.beginPath(); g.rect(X0 - 2, Y0 - 1, C * CELL + 3, VH + 1); g.clip();
    this.chars.forEach((c, i) => {
      const { x, y } = at(i);
      if (y < Y0 - CELL || y > Y0 + VH) return;
      const ch = this.roster[c.forms[0]];
      g.fillStyle = "#2a1b4a"; g.fillRect(x, y, L, L);
      const on = [0, 1, 2].find((p) => p < this.np && S.cur[p] === i), shown = on !== undefined ? this.formOf(on) : c.forms[0];
      if (!drawIcon(g, shown, x, y)) g.drawImage(portrait(ch), 2, 0, L, L, x, y, L, L);
      if (c.forms.length > 1) { g.fillStyle = GOLD; g.fillRect(x + L - 4, y, 4, 1); g.fillRect(x + L - 3, y + 1, 3, 1); g.fillRect(x + L - 2, y + 2, 2, 1); g.fillRect(x + L - 1, y + 3, 1, 1); } // has transformations
    });
    // banned characters: dimmed with a cross in the colour of whoever banned them
    const PC = [PINK, SKY, MINT];
    for (let p = 0; p < 2; p++) for (const ci of this.bans[p]) { const { x, y } = at(ci); g.fillStyle = "rgba(10,4,20,.72)"; g.fillRect(x, y, L, L); g.fillStyle = PC[p]; for (let k = 0; k < L; k += 1) { g.fillRect(x + k, y + k, 1, 1); g.fillRect(x + L - 1 - k, y + k, 1, 1); } }
    // protected characters: a shield mark in the corner, in the colour of whoever protected them
    for (let p = 0; p < 2; p++) for (const ci of this.prot[p]) { const { x, y } = at(ci); g.fillStyle = PC[p]; g.fillRect(x, y, 5, 5); g.fillStyle = "#120a22"; g.fillRect(x + 1, y + 1, 3, 3); g.fillStyle = PC[p]; g.fillRect(x + 2, y + 1, 1, 3); }
    // characters already locked in as a team's first pick keep a coloured tint
    for (let p = 0; p < this.np; p++) for (const f of S.picks[p]) { const { x, y } = at(this.roster[f].charIdx ?? f); g.fillStyle = PC[p]; g.globalAlpha = .45; g.fillRect(x, y, L, L); g.globalAlpha = 1; }
    for (let p = 0; p < this.np; p++) {
      const { x, y } = at(S.cur[p]), col = PC[p], blink = Math.floor(this.t * 6) % 2 === 0 || S.ready[p];
      if (!blink) continue;
      const o = [0, 1, 2].filter((q) => q < p && S.cur[q] === S.cur[p]).length; // shared cell: each later cursor sits a pixel in
      g.fillStyle = col;
      g.fillRect(x - 1 + o, y - 1 + o, L + 2, 1); g.fillRect(x - 1 + o, y + L + o, L + 2, 1); g.fillRect(x - 1 + o, y - 1 + o, 1, L + 2); g.fillRect(x + L + o, y - 1 + o, 1, L + 2);
      if (S.ready[p]) { g.globalAlpha = .3; g.fillRect(x, y, L, L); g.globalAlpha = 1; }
    }
    g.restore();
    // a cursor scrolled out of view: a little arrow at the edge, in its colour
    for (let p = 0; p < this.np; p++) {
      const { x, y } = at(S.cur[p]); if (this.solo && p >= 1 && !S.ready[0]) continue;
      g.fillStyle = PC[p]; const ax = x + (L >> 1) - 2 + p;
      if (y < Y0) { g.fillRect(ax + 1, Y0 - 2, 2, 1); g.fillRect(ax, Y0 - 1, 4, 1); }
      else if (y > Y0 + VH - CELL) { g.fillRect(ax, Y0 + VH, 4, 1); g.fillRect(ax + 1, Y0 + VH + 1, 2, 1); }
    }
    // scrollbar
    if (rows > Screens.VIS) {
      const sx = X0 + C * CELL + 1, th = Math.max(8, Math.round(VH * Screens.VIS / rows)), ty = Y0 + Math.round((VH - th) * S.scroll / (rows - Screens.VIS));
      g.fillStyle = "#2a1b4a"; g.fillRect(sx, Y0, 2, VH); g.fillStyle = LILAC; g.fillRect(sx, ty, 2, th);
    }
    this.drawSide(g, 0, 1); this.drawSide(g, 1, 253);
    if (this.three) {
      // no room for a third side panel: player 3's pick reads on one line under the grid
      const ch = this.roster[this.formOf(2)], who = this.coop ? "BOSS" : this.solo ? "CPU" : "P3", line = `${who} ${ch.name.toUpperCase()}${S.ready[2] ? "  READY" : ""}`.slice(0, 30);
      if (!this.solo && (!this.coop || S.ready[1]) || this.solo && S.ready[0]) textC(g, line, 160, 157, MINT, 1, INK);
    } else if (this.banPhase) textC(g, this.phase === "protect" ? `P1 PROTECTS ${this.prot[0].length}/${this.lim}   P2 ${this.prot[1].length}/${this.lim}` : `P1 BANS ${this.bans[0].length}/${this.lim}   P2 BANS ${this.bans[1].length}/${this.lim}`, 160, 148, GOLD, 1, INK);
    else textC(g, "SPECIAL FORM  THEN PICK A STAGE", 160, 157, "#8a78b8", 1, INK);
    textC(g, this.banPhase ? (this.phase === "protect" ? "PUNCH PROTECT  KICK UNDO  BLAST RND" : "PUNCH BAN  KICK UNDO  BLAST RND") : "PUNCH OK  KICK BACK  BLAST RND", 160, 166, "#8a78b8", 1, INK);
    if (S.ready.slice(0, this.np).every(Boolean)) { const s = "GET READY!"; g.fillStyle = "rgba(18,8,40,.7)"; g.fillRect(0, 76, SW, 28); textC(g, s, 160, 83, GOLD, 2, "#7a2a6a"); }
  }
  private drawSide(g: CanvasRenderingContext2D, p: 0 | 1, x0: number) {
    const S = this.sel, c = this.chars[S.cur[p]], ch = this.roster[this.formOf(p)], W = 66, col = p === 0 ? PINK : SKY;
    panel(g, x0, 20, W, 158, "rgba(26,14,52,.85)", col);
    const cx = x0 + W / 2, fr = frameFor(ch, S.ready[p] ? "win" : "idle", this.t);
    if (fr) { g.save(); g.translate(Math.round(cx), 16 + OY); g.scale(p === 0 ? 1 : -1, 1); g.drawImage(fr, -OX, -OY); g.restore(); }
    text(g, (p === 0 ? "P1" : this.solo ? "CPU" : "P2") + (this.tag && !S.ready[p] ? ` ${S.picks[p].length + 1}/${this.teamN}` : ""), x0 + 3, 23, col, 1, INK);
    // the team so far: a strip of small faces, six to a row
    if (this.tag) S.picks[p].forEach((fi, k) => { const px = x0 + 2 + (k % 6) * 11, py = 31 + Math.floor(k / 6) * 11; g.fillStyle = INK; g.fillRect(px, py, 11, 11); g.drawImage(portrait(this.roster[fi]), 0, 0, 28, 28, px + 1, py + 1, 9, 9); });
    if (S.ready[p]) text(g, "READY", x0 + W - 33, 23, GOLD, 1, INK);
    const nm = wrap(ch.name, 10, 2), el = `hsl(${ch.elem.hue},${Math.round(ch.elem.sat * 100)}%,70%)`;
    nm.forEach((l, i) => textC(g, l, cx, 84 + i * 8, "#fff", 1, INK));
    const fy = 84 + nm.length * 8 + 1;
    if (ch.form) wrap(ch.form, 10, 2).forEach((l, i) => textC(g, l, cx, fy + i * 8, GOLD, 1, INK));
    textC(g, c.forms.length > 1 ? `FORM ${(S.form[p] % c.forms.length) + 1}/${c.forms.length}` : ARCH_NAME[ch.arch].slice(0, 10), cx, 118, c.forms.length > 1 ? LILAC : el, 1, INK);
    const stat = (label: string, v: number, y: number, c: string) => { text(g, label, x0 + 4, y, LILAC, 1, INK); g.fillStyle = "#120a22"; g.fillRect(x0 + 24, y, 38, 6); g.fillStyle = c; g.fillRect(x0 + 25, y + 1, Math.round(36 * Math.max(.05, Math.min(1, v))), 4); };
    stat("HP", (ch.hp - 85) / 40, 127, "#58d68d"); stat("SPD", (ch.speed - .8) / .45, 135, "#4aa8ff"); stat("POW", (ch.power - .8) / .45, 143, "#ff6f8a");
    textC(g, ch.special.slice(0, 10), cx, 152, "#9fe8ff", 1, INK);
    wrap(ch.ult, 10, 2).forEach((l, i) => textC(g, l, cx, 160 + i * 8, GOLD, 1, INK));
  }

  private drawResult(g: CanvasRenderingContext2D) {
    const r = this.result; this.backdrop(g, .55);
    if (!r) return;
    const w = r.winner, ch = r.winner >= 0 ? (r.star ?? r.chars[r.winner]) : null;
    const who = w < 0 ? "DRAW" : r.cpu[w] ? "CPU WINS" : `PLAYER ${w + 1} WINS`;
    textC(g, who, 160, 8, [PINK, SKY, MINT][w] ?? PINK, 2, INK);
    if (ch) {
      const fr = frameFor(ch, "win", this.t);
      g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(36, GROUND + 6, 90, 3);
      if (fr) { g.save(); g.translate(80, GROUND + 6); g.scale(2, 2); g.drawImage(fr, -OX, -OY); g.restore(); }
      textC(g, ch.name.toUpperCase(), 80, 30, "#fff", 1, INK);
      panel(g, 140, 40, 172, 40, "rgba(26,14,52,.8)", GOLD);
      wrap(`"${ch.quote}"`, 26, 3).forEach((l, i) => text(g, l, 146, 46 + i * 9, "#fff", 1, INK));
    }
    textC(g, `ROUNDS  ${r.rounds.join(" - ")}`, 226, 90, LILAC, 1, INK);
    if (this.surv) {
      const sv = this.surv;
      textC(g, sv.over ? `GAME OVER  STREAK ${sv.streak}` : `STREAK ${sv.streak}  NEXT IS TOUGHER`, 226, 98, sv.over ? "#ff6f8a" : GOLD, 1, INK); textC(g, `BEST ${sv.best}`, 226, 106, LILAC, 1, INK);
      this.menuList(g, [sv.over ? "TRY AGAIN" : "NEXT FIGHT", "MAIN MENU"], this.resSel, 122, 18); return;
    }
    this.menuList(g, ["REMATCH", "CHARACTER SELECT", "SAVE REPLAY", "MAIN MENU"], this.resSel, 100, 16);
    if (this.saved) textC(g, this.saved > 0 ? "REPLAY SAVED" : "NO REPLAY TO SAVE", 226, 168, this.saved > 0 ? MINT : "#ff6f8a", 1, INK);
  }
}
void SH;
/** A series name short enough for the select screen, in characters the pixel font has. */
function shortSrc(s: string): string {
  let t = (s || "").replace(/\s*\(.*?\)/g, "").split(":")[0].replace(/×/g, "X").replace(/[’‘]/g, "'").replace(/[^\x20-\x7e]/g, "").toUpperCase().trim();
  if (t.length > 15) { const cut = t.slice(0, 16).lastIndexOf(" "); t = cut > 5 ? t.slice(0, cut) : t.slice(0, 15); }
  return t;
}
