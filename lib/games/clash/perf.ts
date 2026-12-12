// Optional frame-time readout for Clash. Off by default; F3 toggles it (or open the page with ?perf). It costs one performance.now() pair
// per frame while collecting and nothing while off. Numbers are per second: display fps (rAF), game steps, ms spent in update and in draw,
// the worst frame gap, long frames (over 25 ms), and images that began loading after the match started (the mid-fight stalls).
import { text } from "./font";

export class Perf {
  on = false;
  private frames = 0; private steps = 0; private draws = 0; private updMs = 0; private drawMs = 0; private worst = 0; private long = 0; private lastNow = 0; private since = 0;
  private shown = { fps: 0, steps: 0, upd: 0, draw: 0, worst: 0, long: 0 };
  /** how many images started loading while a match was running, set by the engine */
  late = 0; rec = false; /** the paths behind `late`, for the console (inspect().perf.latePaths) */ latePaths: string[] = [];
  constructor() { try { this.on = /[?&]perf\b/.test(location.search); } catch { /* not in a browser */ } }
  toggle() { this.on = !this.on; this.reset(); }
  private reset() { this.frames = this.steps = this.draws = this.long = 0; this.updMs = this.drawMs = this.worst = 0; this.since = 0; this.lastNow = 0; }
  /** call at the top of each requestAnimationFrame callback */
  frame(now: number) {
    if (!this.on) return;
    if (this.lastNow) { const d = now - this.lastNow; this.frames++; if (d > this.worst) this.worst = d; if (d > 25) this.long++; this.since += d; }
    this.lastNow = now;
    if (this.since >= 1000) {
      const s = this.since / 1000;
      this.shown = { fps: this.frames / s, steps: this.steps / s, upd: this.steps ? this.updMs / this.steps : 0, draw: this.draws ? this.drawMs / this.draws : 0, worst: this.worst, long: this.long };
      this.frames = this.steps = this.draws = this.long = 0; this.updMs = this.drawMs = this.worst = 0; this.since = 0;
    }
  }
  step(ms: number) { if (this.on) { this.steps++; this.updMs += ms; } }
  drew(ms: number) { if (this.on) { this.draws++; this.drawMs += ms; } }
  draw(g: CanvasRenderingContext2D) {
    if (!this.on) return;
    const s = this.shown, f = (n: number) => n.toFixed(1);
    const lines = [`fps ${Math.round(s.fps)}  steps ${Math.round(s.steps)}`, `upd ${f(s.upd)}ms  draw ${f(s.draw)}ms`, `worst ${Math.round(s.worst)}ms  long ${s.long}`, `late img ${this.late}  rec ${this.rec ? "on" : "off"}`];
    g.fillStyle = "rgba(10,4,26,.78)"; g.fillRect(2, 2, 116, 4 + lines.length * 9);
    lines.forEach((l, i) => text(g, l, 5, 5 + i * 9, s.worst > 25 ? "#ffb3b3" : "#9dffb0", 1));
  }
}
