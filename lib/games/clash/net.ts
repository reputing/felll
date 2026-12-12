// Online play: a socket to the match room, and the lockstep that keeps two copies of the same fight identical.
// Nothing about the fight itself crosses the wire. Each side sends only what its player pressed, tagged with the frame it is for.
// A press is applied DELAY frames after it is made on both machines, so the other player's press has time to arrive; if it has not
// (a slow connection) the fight waits for it instead of guessing. Both sides start from the same seed, so they stay the same.
import { ACTIONS } from "./settings";
import { BUFFER, type Inp } from "./input";

export const DELAY = 4;
export interface Msg { t: string; [k: string]: unknown }

/** The code alphabet leaves out lookalikes (0/O, 1/I/L). */
export const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

export class Link {
  ws: WebSocket | null = null; slot = -1; peer: string | null = null; state: "connecting" | "open" | "closed" = "connecting"; err = "";
  constructor(code: string, role: "host" | "join", private onMsg: (m: Msg) => void) {
    try {
      const u = new URL("/api/clash/ws", location.href); u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
      u.searchParams.set("code", code); u.searchParams.set("role", role);
      const ws = this.ws = new WebSocket(u.toString());
      ws.onopen = () => { this.state = "open"; };
      ws.onmessage = (e) => {
        let m: Msg; try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.t === "hello") this.slot = Number(m.slot); else if (m.t === "peer") this.peer = String(m.name || "player");
        else if (m.t === "left") this.peer = null; else if (m.t === "err") this.err = String(m.why);
        this.onMsg(m);
      };
      ws.onclose = () => { if (this.state !== "closed") { this.state = "closed"; this.onMsg({ t: "closed" }); } };
      ws.onerror = () => { if (!this.err) this.err = "connect"; };
    } catch { this.state = "closed"; this.err = "connect"; }
  }
  send(m: Msg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.state = "closed"; try { this.ws?.close(); } catch { /* gone */ } }
}

const mask = (r: Record<string, boolean>) => ACTIONS.reduce((n, a, i) => (r[a] ? n | (1 << i) : n), 0);

/** The two players' inputs frame by frame. Side 0 is the host and side 1 the guest, on both machines. */
export class Lockstep {
  fr = 0; stall = 0; private ls = DELAY; private pend = 0;
  private mine = new Map<number, [number, number]>(); private theirs = new Map<number, [number, number]>();
  readonly inp: [Inp, Inp];
  constructor(private slot: number, private link: Link, inp: [Inp, Inp]) {
    this.inp = inp;
    for (let f = 0; f < DELAY; f++) { this.mine.set(f, [0, 0]); this.theirs.set(f, [0, 0]); }
  }
  remote(f: number, h: number, e: number) { this.theirs.set(f, [h, e]); }
  /** Read this tick's local keys and queue them for a later frame. Taps that land while stalled are kept for the next frame. */
  sample(held: Record<string, boolean>, edge: Record<string, boolean>) {
    this.pend |= mask(edge);
    if (this.ls <= this.fr + DELAY) {
      const h = mask(held), e = this.pend; this.pend = 0;
      this.mine.set(this.ls, [h, e]); this.link.send({ t: "in", f: this.ls, h, e }); this.ls++;
    }
  }
  /** Load this frame's inputs into the two Inp objects. False when the other player's has not arrived yet. */
  ready(): boolean { return this.theirs.has(this.fr) && this.mine.has(this.fr); }
  apply(dt: number) {
    const a = this.mine.get(this.fr)!, b = this.theirs.get(this.fr)!;
    const set = (p: Inp, [h, e]: [number, number]) => ACTIONS.forEach((k, i) => {
      p.held[k] = !!((h >> i) & 1); p.edge[k] = !!((e >> i) & 1); p.buf[k] = p.edge[k] ? BUFFER : Math.max(0, p.buf[k] - dt);
    });
    set(this.inp[this.slot], a); set(this.inp[1 - this.slot], b);
    this.mine.delete(this.fr - 8); this.theirs.delete(this.fr - 8);
  }
}
