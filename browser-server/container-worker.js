// Fronts the browser containers. Only cupcake calls this, so every request must carry the shared key; without it the
// worker answers 401 and never wakes a container. Each member gets their OWN container (named by their id), so cookies,
// logins and history are never shared between members, and it sleeps when they stop using it.
//
//   /stream/...        the KasmVNC web client and its WebSocket (port 6901)
//   /ctl/status        { state }  plus cookie counts when it is up
//   /ctl/wake          start it (does not wait), so the page can open instantly
//   /ctl/cookies       POST a list / DELETE them (port 6902)
//   /ctl/stop          shut this member's browser down (a fresh one next time)
import { Container, getContainer, switchPort } from "@cloudflare/containers";

export class BrowserContainer extends Container {
  constructor(ctx, env) {
    super(ctx, env);
    this.defaultPort = 6901;
    this.requiredPorts = [6901];
    // Long enough that stepping away to read something does not cost the open tabs; the stream's own traffic keeps it awake.
    this.sleepAfter = "30m";
  }
}

function sameKey(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(request, env, ctx) {
    if (!sameKey(request.headers.get("x-browser-key") || "", env.BROWSER_KEY || "")) return new Response("unauthorized", { status: 401 });
    const user = (request.headers.get("x-browser-user") || "").slice(0, 64);
    if (!user) return new Response("no user", { status: 400 });
    const c = getContainer(env.BROWSER_CONTAINER, user);
    const url = new URL(request.url);

    if (url.pathname.startsWith("/stream")) {
      const inner = new URL(request.url);
      inner.pathname = url.pathname.slice("/stream".length) || "/";
      return c.fetch(new Request(inner, request));
    }
    if (url.pathname === "/ctl/wake") {
      // start() returns as soon as the container is booting (it does not wait for the browser to be ready), so the page can
      // open at once and show progress while it comes up. A fetch kicked off in the background was cancelled mid-start and
      // left the recorded state wrong, so do not use one here.
      const st = (await c.getState()).status;
      if (st !== "running" && st !== "healthy") await c.start();
      return json({ state: (await c.getState()).status });
    }
    if (url.pathname === "/ctl/status") {
      const state = (await c.getState()).status;
      let cookies = null;
      if (state === "healthy" || state === "running") {
        try { const r = await c.fetch(switchPort(new Request("http://container/", { signal: AbortSignal.timeout(2500) }), 6902)); cookies = await r.json(); } catch { /* not up yet */ }
      }
      return json({ state, cookies });
    }
    if (url.pathname === "/ctl/cookies") {
      // Never start a browser just to hold cookies: a sync from the extension while it is asleep waits for the next start.
      const st = (await c.getState()).status;
      if (st !== "running" && st !== "healthy") return json({ error: "the browser isn't running" }, 503);
      const body = request.method === "POST" ? await request.arrayBuffer() : undefined;
      try {
        const r = await c.fetch(switchPort(new Request("http://container/cookies", { method: request.method, body, headers: { "content-type": "application/json" } }), 6902));
        return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
      } catch { return json({ error: "the browser isn't up yet" }, 503); }
    }
    if (url.pathname === "/ctl/stop") { await c.destroy(); return json({ ok: true }); }
    return new Response("not found", { status: 404 });
  },
};
