// One online Clash match, backed by a Durable Object named after the match code. It does no game logic: it seats two
// players (the first in is the host, slot 0; the second is the guest, slot 1) and relays each one's messages to the
// other. Both browsers run the same deterministic fight from the same seed. See lib/games/clash/net.ts.
// Uses the WebSocket Hibernation API like chat-room.ts; worker.ts authenticates and forwards the upgrade.
import { DurableObject } from "cloudflare:workers";

interface Seat { slot: 0 | 1; id: string; name: string }
const send = (ws: WebSocket, m: unknown) => { try { ws.send(JSON.stringify(m)); } catch { /* gone */ } };

export class ClashRoom extends DurableObject<CloudflareEnv> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const q = new URL(request.url).searchParams;
    let user: { id: string; display_name?: string; handle?: string } | null = null;
    try { user = JSON.parse(q.get("u") || "null"); } catch { /* bad meta */ }
    if (!user?.id) return new Response("unauthorized", { status: 401 });
    const role = q.get("role") === "join" ? "join" : "host";
    const live = this.ctx.getWebSockets();
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    const name = String(user.display_name || user.handle || "player").slice(0, 24);
    // a code with nobody in it can only be joined, never made by joining; a full one turns people away
    if (role === "join" && live.length === 0) { send(server, { t: "err", why: "nohost" }); server.close(1000, "nohost"); return new Response(null, { status: 101, webSocket: client }); }
    if (live.length >= 2 || (role === "host" && live.length > 0)) { send(server, { t: "err", why: live.length >= 2 ? "full" : "taken" }); server.close(1000, "full"); return new Response(null, { status: 101, webSocket: client }); }
    const seat: Seat = { slot: live.length === 0 ? 0 : 1, id: user.id, name };
    server.serializeAttachment(seat);
    send(server, { t: "hello", slot: seat.slot });
    for (const w of live) {
      const o = w.deserializeAttachment() as Seat | null;
      if (o) { send(w, { t: "peer", name, id: seat.id }); send(server, { t: "peer", name: o.name, id: o.id }); }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string" || message.length > 4096) return;
    for (const w of this.ctx.getWebSockets()) if (w !== ws) { try { w.send(message); } catch { /* gone */ } }
  }

  async webSocketClose(ws: WebSocket): Promise<void> { this.left(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { this.left(ws); }
  private left(ws: WebSocket) {
    for (const w of this.ctx.getWebSockets()) if (w !== ws) send(w, { t: "left" });
    try { ws.close(1000, "bye"); } catch { /* already closed */ }
  }
}
