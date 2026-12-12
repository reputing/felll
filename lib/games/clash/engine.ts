// Glue: owns the canvas, the 60 Hz loop, the input listeners and which screen or fight is showing. `startClash(canvas)` is the whole public API.
import { SW, SH, getStage } from "./gfx";
import { loadSettings, saveSettings } from "./settings";
import { Audio8 } from "./audio";
import { Input } from "./input";
import { Screens } from "./screens";
import { Match, ULT_SPEED, USE_FILMS } from "./fight";
import { ultFilm } from "./variant";
import { textC, text, textW } from "./font";
import { loadPack, type Char } from "./roster";
import { loadIcons, loadDrafts, img, lateLoads } from "./assets";
import { Perf } from "./perf";
import { Online } from "./online";

const DT = 1 / 60;
export interface ClashHandle { destroy(): void; /** the live game object, for tests */ inspect(): unknown }

class Clash {
  settings = loadSettings(); audio = new Audio8(); input = new Input(() => this.settings);
  g: CanvasRenderingContext2D; screens: Screens | null = null; match: Match | null = null;
  /** the next match is a practice room */
  training = false;
  paused = false; pauseSel = 0; last: { chars: Char[]; cpu: boolean[]; stage: number; teams?: Char[][] } | null = null;
  /** the knockout film, a real video element over the canvas so it plays at full resolution, not through the 320x180 picture */
  private film: HTMLVideoElement | null = null; private filmAt = 0;
  perf = new Perf();
  private raf = 0; private acc = 0; private prev = 0; private t = 0; private dead = false; private unlocked = false;
  constructor(private canvas: HTMLCanvasElement, private onFullscreen: () => void) {
    canvas.width = SW; canvas.height = SH; this.g = canvas.getContext("2d", { alpha: false })!; this.g.imageSmoothingEnabled = false;
    this.audio.setVolumes(this.settings.master, this.settings.music, this.settings.sfx);
    // the roster (and every fighter's art) comes from /clash/roster.json; the screens are built once it is in
    loadIcons(); loadDrafts(); img("fx.png"); img("portraits.png");
    void loadPack().then(() => { if (!this.dead) this.screens = new Screens({ setTraining: (on: boolean) => { this.training = on; }, setCoop: (on: boolean) => { this.coop = on; }, saveReplay: () => this.saveReplay(), online: () => this.openOnline(), input: this.input, audio: this.audio, settings: this.settings, save: () => saveSettings(this.settings), start: (c, cpu, s, t) => this.startMatch(c, cpu, s, t), fullscreen: onFullscreen }); const j = /[?&]join=([A-Za-z0-9]{4,8})/.exec(location.search)?.[1]; if (j && !this.dead) { this.screens?.go("menu"); this.openOnline(j); } });
    window.addEventListener("keydown", this.kd); window.addEventListener("keyup", this.ku); window.addEventListener("blur", this.blur);
    document.addEventListener("visibilitychange", this.vis); canvas.addEventListener("pointerdown", this.pd);
    this.prev = performance.now(); this.raf = requestAnimationFrame(this.frame);
  }
  private unlock() { if (!this.unlocked) { this.unlocked = true; this.audio.unlock(); this.audio.playMusic(7); } }
  private kd = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return; if (this.match && this.training && !e.repeat) { if (e.code === "KeyV") this.match.trainKey("v"); else if (e.code === "KeyN") this.match.trainKey("n"); else if (e.code === "KeyC") this.match.trainKey("c"); else if (e.code === "KeyX") this.match.trainKey("x"); } if (e.code === "F3" && !e.repeat) { this.perf.toggle(); e.preventDefault(); return; } this.unlock(); if (this.input.keydown(e)) e.preventDefault(); };
  private ku = (e: KeyboardEvent) => this.input.keyup(e);
  private blur = () => { this.input.blur(); if (this.match && this.match.phase !== "done") this.paused = true; };
  private vis = () => { if (document.hidden) this.blur(); };
  private pd = () => { this.unlock(); if (this.screens?.scr === "title") this.screens.go("menu"); };

  private coop = false;
  /** Replays: the canvas is recorded to a video while a match runs (no sound), kept after it ends and saved from the result screen. */
  private recorder: MediaRecorder | null = null; private chunks: Blob[] = []; private clip: Blob | null = null;
  private startRecording() {
    this.stopRecording(); this.clip = null; this.chunks = [];
    try {
      if (typeof MediaRecorder === "undefined" || !this.canvas.captureStream) return;
      const type = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)); if (!type) return;
      const r = new MediaRecorder(this.canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 2_500_000 });
      r.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      r.onstop = () => { this.clip = this.chunks.length ? new Blob(this.chunks, { type: "video/webm" }) : null; };
      r.start(1000); this.recorder = r;
    } catch { this.recorder = null; }
  }
  private stopRecording() { try { if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop(); } catch { /* ignore */ } this.recorder = null; }
  /** Download the last match as a video. False when nothing was recorded. */
  saveReplay(): boolean {
    this.stopRecording();
    if (!this.clip) return false;
    const a = document.createElement("a"); a.href = URL.createObjectURL(this.clip); a.download = `cupcake-clash-${Date.now()}.webm`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true;
  }
  private startMatch(chars: Char[], cpu: boolean[], stage: number, teams?: Char[][]) {
    this.last = { chars, cpu, stage, teams }; this.paused = false; this.pauseSel = 0;
    this.input.soloMode = cpu[1]; this.input.flush();
    this.match = new Match({
      filmReady: (src) => { const v = this.films.get(src); return !!v && v.readyState >= 3; },
      training: this.training, coop: this.coop && chars.length === 3, chars, teams, cpu, stage, settings: this.settings, audio: this.audio, input: this.input,
      onEnd: (winner) => {
        const m = this.match; this.match = null; this.stopRecording(); lateLoads.watch = false; this.perf.rec = false;
        if (!this.screens) return;
        this.screens.result = { winner, chars, cpu, stage, teams, star: m && winner >= 0 ? m.fs[winner].ch : undefined, rounds: m ? [...m.wins] : chars.map(() => 0) };
        this.screens.go("result");
      },
    });
    this.audio.playMusic(getStage(stage).music); if (!this.training && !/[?&]norec\b/.test(location.search)) this.startRecording();
    this.perf.rec = !!this.recorder; lateLoads.n = 0; lateLoads.paths.length = 0; lateLoads.watch = true;
    // fetch each fighter's knockout film up front so it starts the instant it is earned
    // a 10v10 team match used to queue up to 20 full-size videos at once; the first three of each side are enough, anyone else's film starts fetching when their ultimate begins (syncFilm)
    if (USE_FILMS) for (const c of [...chars, ...(teams ?? []).flatMap((t) => t.slice(0, 3))]) { if (c.pack?.uv) this.filmFor(ultFilm(c.slug!, 1, 1)); else if (c.pack?.ko) this.filmFor(`/clash/film/${c.slug}.mp4`); }
  }
  /** One video element per film, made on first need and kept (hidden) so a second ultimate is instant. */
  private films = new Map<string, HTMLVideoElement>();
  private filmFor(src: string) {
    let v = this.films.get(src);
    if (v) return v;
    v = document.createElement("video");
    v.playsInline = true; v.preload = "auto"; v.hidden = true; v.src = src;
    v.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;pointer-events:none;image-rendering:auto";
    // a film that cannot play is dropped and the pixel ultimate runs in its place
    v.onerror = () => { const c = this.match?.cine; if (c?.film === src) c.film = undefined; };
    this.canvas.parentElement?.appendChild(v); this.films.set(src, v);
    return v;
  }
  /** Show, pause and hide the film with the fight, and hold the fight's clock to the film's so the knockout lands as it ends. */
  private syncFilm() {
    const c = this.match?.cine, src = c?.film;
    // the ultimate's opening is the warning: start fetching this fighter's film now if it was not already
    if (c && !src && c.kind === "cut") {
      if (!USE_FILMS) { /* films are off */ } else if (c.f.ch.pack?.uv) this.filmFor(ultFilm(c.f.ch.slug!, c.f.ultN, c.f.ultVar));
      else if (c.f.ch.pack?.ko) this.filmFor(`/clash/film/${c.f.ch.slug}.mp4`);
    }
    if (!c || !src) {
      if (this.film && !this.film.hidden) { this.film.pause(); this.film.hidden = true; if (this.match) this.audio.playMusic(getStage(this.match.o.stage).music); }
      return;
    }
    const v = this.film = this.filmFor(src);
    if (v.hidden) {
      v.hidden = false; v.currentTime = 0; v.playbackRate = ULT_SPEED; v.muted = false; v.volume = Math.min(1, this.settings.master / 10); this.filmAt = performance.now();
      this.audio.stopMusic();
      v.play().catch(() => { v.muted = true; v.play().catch(() => { c.film = undefined; }); });
    }
    // never leave the player looking at a frozen or black frame: if it has not really started within a second and a half, drop it
    if (!this.paused && !v.ended && performance.now() - this.filmAt > 1500 && v.currentTime < .3) { c.film = undefined; return; }
    if (this.paused) { if (!v.paused) v.pause(); return; }
    if (v.paused && !v.ended) v.play().catch(() => {});
    // a slow connection stalls the film, not the fight forever: past a few seconds late the fight goes on without it
    if (!v.ended && performance.now() - this.filmAt < (c.dur + 4) * 1000) c.t = Math.min(c.t, v.currentTime / ULT_SPEED);
  }

  online: Online | null = null;
  private openOnline(join?: string) {
    this.online = new Online({ input: this.input, audio: this.audio, settings: this.settings, exit: () => { this.online = null; this.input.flush(); this.screens?.go("menu"); } }, join);
    this.input.flush();
  }
  private tick() {
    this.input.tick(DT);
    const nav = this.input.nav;
    if (this.online) this.online.update();
    else if (this.match) {
      if (nav.pause && this.match.phase !== "done") { this.paused = !this.paused; this.pauseSel = 0; this.audio.sfx(this.paused ? "back" : "select"); this.input.flush(); }
      else if (this.paused) this.tickPause();
      else this.match.update(DT);
    } else this.screens?.update(DT);
    this.input.endTick();
  }
  private tickPause() {
    const nav = this.input.nav, n = 4;
    if (nav.up) { this.pauseSel = (this.pauseSel + n - 1) % n; this.audio.sfx("select"); }
    if (nav.down) { this.pauseSel = (this.pauseSel + 1) % n; this.audio.sfx("select"); }
    if (!nav.ok) return;
    this.audio.sfx("select");
    if (this.pauseSel === 0) this.paused = false;
    else if (this.pauseSel === 1 && this.last) this.startMatch(this.last.chars, this.last.cpu, this.last.stage, this.last.teams);
    else if (this.pauseSel === 2) { const solo = this.last?.cpu[1] ?? false; this.match = null; this.paused = false; this.screens?.startSelect(solo, !!this.last?.teams, this.last?.chars.length === 3); }
    else { this.match = null; this.paused = false; this.screens?.go("menu"); }
  }

  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    this.acc += Math.min(.1, (now - this.prev) / 1000); this.prev = now; this.t += 0;
    this.perf.frame(now);
    let n = 0;
    while (this.acc >= DT && n < 6) { const t0 = this.perf.on ? performance.now() : 0; this.tick(); if (t0) this.perf.step(performance.now() - t0); this.acc -= DT; n++; }
    if (n === 6) this.acc = 0;
    const g = this.g;
    this.syncFilm();
    // The game steps at a fixed 60 Hz and draws no in-between frames, so on a 120/144 Hz screen every refresh that ran no step would repaint the exact same picture. Skip those (the loading text is the only thing that animates by wall clock).
    if (n === 0 && (this.match || this.screens)) return;
    const d0 = this.perf.on ? performance.now() : 0; this.perf.late = lateLoads.n; this.perf.latePaths = lateLoads.paths;
    if (this.online) this.online.draw(g);
    else if (this.match) {
      this.match.draw(g); if (this.paused) this.drawPause(g);
    } else if (this.screens) this.screens.draw(g);
    else { g.fillStyle = "#120a22"; g.fillRect(0, 0, SW, SH); textC(g, "LOADING FIGHTERS" + ".".repeat(Math.floor(now / 300) % 4), 160, 86, "#ffc2dd", 1, "#120a22"); }
    if (d0) this.perf.drew(performance.now() - d0); this.perf.draw(g);
  };
  private drawPause(g: CanvasRenderingContext2D) {
    g.fillStyle = "rgba(10,4,26,.72)"; g.fillRect(0, 0, SW, SH);
    textC(g, "PAUSED", 160, 24, "#fff", 2, "#7a2a6a");
    ["RESUME", "RESTART MATCH", "CHARACTER SELECT", "QUIT TO MENU"].forEach((it, i) => {
      const y = 70 + i * 18, on = i === this.pauseSel;
      if (on) { g.fillStyle = "rgba(255,111,174,.4)"; g.fillRect(90, y - 4, 140, 16); text(g, ">", 94, y, "#ffd86b", 1, "#120a22"); }
      textC(g, it, 160, y, on ? "#fff" : "#c9b8ff", 1, "#120a22");
    });
    const s = "ESC TO RESUME"; text(g, s, 160 - textW(s) / 2, 160, "#8a78b8", 1, "#120a22");
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); for (const v of this.films.values()) { v.pause(); v.remove(); }
    window.removeEventListener("keydown", this.kd); window.removeEventListener("keyup", this.ku); window.removeEventListener("blur", this.blur);
    document.removeEventListener("visibilitychange", this.vis); this.canvas.removeEventListener("pointerdown", this.pd);
    this.audio.stopMusic(); void this.audio.ctx?.close();
  }
}

export function startClash(canvas: HTMLCanvasElement, onFullscreen: () => void = () => {}): ClashHandle { const c = new Clash(canvas, onFullscreen); return { destroy: () => c.destroy(), inspect: () => c }; }
