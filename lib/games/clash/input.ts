// Keyboard and gamepad input for up to three players. Each player has held / edge / buffered state per action, so a tap that lands
// during a recovery still registers a moment later (the buffer), which is what makes the game feel fair at 60 Hz.
import { ACTIONS, type Action, type Settings } from "./settings";

export interface Inp { held: Record<Action, boolean>; edge: Record<Action, boolean>; buf: Record<Action, number> }
const rec = <T,>(v: T) => Object.fromEntries(ACTIONS.map((a) => [a, v])) as Record<Action, T>;
export const newInp = (): Inp => ({ held: rec(false), edge: rec(false), buf: rec(0) });
export const BUFFER = 0.14;

export interface Nav { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean; pause: boolean; any: boolean }

export class Input {
  keys = new Set<string>();
  private down = new Set<string>(); // pressed since the last tick, so a very short tap is never lost
  inp: Inp[] = [newInp(), newInp(), newInp()];
  nav: Nav = { up: false, down: false, left: false, right: false, ok: false, back: false, pause: false, any: false };
  /** While set, the next key press goes here (key rebinding). Return true to consume it. */
  capture: ((code: string) => boolean) | null = null;
  /** In a one-player match the first player may use either set of keys. */
  soloMode = false;
  /** Letters, digits and Backspace (\b), Enter (\n) and Escape (\e) pressed since the last tick, for typing a match code. */
  typed: string[] = [];
  private padPrev: boolean[] = [false, false, false];
  constructor(private settings: () => Settings) {}

  keydown(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (this.capture) { if (e.repeat || this.capture(e.code)) return true; }
    if (!e.repeat) { this.down.add(e.code); const k = /^Key([A-Z])$|^Digit(\d)$/.exec(e.code); if (k) this.typed.push(k[1] ?? k[2]); else if (e.code === "Backspace") this.typed.push("\b"); else if (e.code === "Enter" || e.code === "NumpadEnter") this.typed.push("\n"); else if (e.code === "Escape") this.typed.push("\e"); }
    this.keys.add(e.code);
    return true; // the page should not scroll or navigate on game keys
  }
  keyup(e: KeyboardEvent) { this.keys.delete(e.code); }
  blur() { this.keys.clear(); this.down.clear(); }

  private pad(i: number): Record<Action, boolean> | null {
    const list = typeof navigator !== "undefined" && navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p) : [];
    const gp = list[i];
    if (!gp) return null;
    const b = (n: number) => !!gp.buttons[n]?.pressed, ax = gp.axes;
    return {
      left: (ax[0] ?? 0) < -.5 || b(14), right: (ax[0] ?? 0) > .5 || b(15), up: (ax[1] ?? 0) < -.5 || b(12), down: (ax[1] ?? 0) > .5 || b(13),
      punch: b(2), kick: b(0), blast: b(1), special: b(3), ult: b(6), form: b(7) || b(11), dodge: b(4), tag: b(5),
    };
  }
  private padStart(): boolean {
    let on = false;
    const list = typeof navigator !== "undefined" && navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    for (let i = 0; i < 3; i++) { const gp = list[i]; const now = !!gp?.buttons[9]?.pressed; if (now && !this.padPrev[i]) on = true; this.padPrev[i] = now; }
    return on;
  }

  /** Call once at the start of every simulation tick. */
  tick(dt: number) {
    const s = this.settings();
    for (let pl = 0; pl < 3; pl++) {
      const me = this.inp[pl], binds = s.binds[pl], alt = this.soloMode && pl === 0 ? s.binds[1] : null, pad = this.pad(pl);
      for (const a of ACTIONS) {
        const was = me.held[a];
        const code = binds[a], acode = alt ? alt[a] : null;
        const h = this.keys.has(code) || (acode ? this.keys.has(acode) : false) || (pad ? pad[a] : false);
        const tapped = this.down.has(code) || (acode ? this.down.has(acode) : false);
        me.held[a] = h; me.edge[a] = (h && !was) || tapped;
        me.buf[a] = me.edge[a] ? BUFFER : Math.max(0, me.buf[a] - dt);
      }
    }
    const d = this.down, e = (...c: string[]) => c.some((k) => d.has(k)), a = this.inp;
    const n = this.nav;
    n.up = e("ArrowUp", "KeyW") || a[0].edge.up || a[1].edge.up;
    n.down = e("ArrowDown", "KeyS") || a[0].edge.down || a[1].edge.down;
    n.left = e("ArrowLeft", "KeyA") || a[0].edge.left || a[1].edge.left;
    n.right = e("ArrowRight", "KeyD") || a[0].edge.right || a[1].edge.right;
    n.ok = e("Enter", "Space", "NumpadEnter") || a[0].edge.punch || a[1].edge.punch;
    n.back = e("Escape", "Backspace") || a[0].edge.kick || a[1].edge.kick;
    n.pause = e("Escape", "KeyP") || this.padStart();
    n.any = d.size > 0 || ACTIONS.some((x) => a.some((p) => p.edge[x]));
  }
  /** Call once after the tick has run, so edges last exactly one tick. */
  endTick() { this.down.clear(); this.typed.length = 0; }
  /** Forget everything pressed so far (used when a screen changes so one key press does not fall through two screens). */
  flush() { this.down.clear(); for (const p of this.inp) for (const a of ACTIONS) { p.edge[a] = false; p.buf[a] = 0; } const n = this.nav; n.up = n.down = n.left = n.right = n.ok = n.back = n.pause = n.any = false; }
}
