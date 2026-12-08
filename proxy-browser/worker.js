// Relay for the /browser proxy. The visitor's own browser does all the rendering and rewriting (Ultraviolet, in a service
// worker); this only makes the network requests the page itself can't (cross-origin, any site) and hands the bytes back.
// Every call needs a token that cupcake.gg minted for a signed-in member.

const MAX_BODY = 25_000_000;
// Dropped before the request goes out: they'd tell the site who we are (the platform adds its own) or break the fetch.
const DROP_REQ = /^(host|content-length|connection|transfer-encoding|accept-encoding|upgrade|expect|forwarded|x-forwarded-.*|x-real-ip|true-client-ip|cdn-loop|via|cf-.*)$/i;
const DROP_RES = /^(content-encoding|content-length|transfer-encoding|connection|keep-alive)$/i;

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(key, text) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

/** token = `${userId}.${expiresAtSeconds}.${hmac}`; minted by felll's /api/browser. */
async function who(env, token) {
  if (!env.PROXY_KEY || !token) return null;
  const [user, exp, sig] = String(token).split(".");
  if (!user || !exp || !sig || Number(exp) < Date.now() / 1000) return null;
  return same(await hmac(env.PROXY_KEY, `${user}.${exp}`), sig) ? user : null;
}

function allowed(raw, selfHost) {
  let u; try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (u.hostname === selfHost || (u.hostname.endsWith(".workers.dev") && u.hostname.startsWith("browser-proxy"))) return null; // never relay to ourselves
  return u;
}

function cleanHeaders(pairs) {
  const h = new Headers();
  for (const [k, v] of pairs || []) { if (!DROP_REQ.test(k)) { try { h.append(k, v); } catch { /* bad header: skip */ } } }
  return h;
}

async function relay(request, env, ctx) {
  const user = await who(env, request.headers.get("x-relay-token"));
  if (!user) return new Response("sign in again", { status: 401 });
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length > MAX_BODY) return new Response("too big", { status: 413 });
  const len = new DataView(buf.buffer).getUint32(0);
  let meta; try { meta = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))); } catch { return new Response("bad request", { status: 400 }); }
  const url = allowed(meta.url, new URL(request.url).hostname);
  if (!url) return fail("that address can't be opened");
  const method = String(meta.method || "GET").toUpperCase();
  const payload = buf.subarray(4 + len);
  let up;
  try {
    up = await fetch(url, { method, headers: cleanHeaders(meta.headers), body: ["GET", "HEAD"].includes(method) || !payload.length ? undefined : payload, redirect: "manual" });
  } catch (e) { return fail(`couldn't reach ${url.hostname}`); }
  const headers = [];
  for (const [k, v] of up.headers) { if (k === "set-cookie" || DROP_RES.test(k)) continue; headers.push([k, v]); }
  for (const c of up.headers.getSetCookie?.() || []) headers.push(["set-cookie", c]);
  const json = enc.encode(JSON.stringify({ status: up.status, statusText: up.statusText, headers }));
  const head = new Uint8Array(4 + json.length);
  new DataView(head.buffer).setUint32(0, json.length);
  head.set(json, 4);
  const { readable, writable } = new TransformStream();
  ctx.waitUntil((async () => {
    const w = writable.getWriter();
    try { await w.write(head); w.releaseLock(); if (up.body) await up.body.pipeTo(writable); else await writable.close(); }
    catch { try { await writable.abort(); } catch { /* client left */ } }
  })());
  return new Response(readable, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
}

const fail = (msg) => new Response("", { status: 502, headers: { "x-relay-error": encodeURIComponent(msg), "cache-control": "no-store" } });

async function relayWs(request, env) {
  if (request.headers.get("upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
  const q = new URL(request.url).searchParams;
  if (!(await who(env, q.get("t")))) return new Response("sign in again", { status: 401 });
  const url = allowed(String(q.get("u") || "").replace(/^ws/i, "http"), new URL(request.url).hostname); // fetch() opens websockets over http(s) urls
  if (!url) return new Response("bad address", { status: 400 });
  let pairs = []; try { pairs = JSON.parse(decodeURIComponent(escape(atob(q.get("h") || "")))); } catch { /* none */ }
  const headers = cleanHeaders(pairs);
  headers.set("Upgrade", "websocket");
  const protocols = (q.get("p") || "").split(",").filter(Boolean);
  if (protocols.length) headers.set("Sec-WebSocket-Protocol", protocols.join(", "));
  let up;
  try { up = await fetch(url, { headers }); } catch { return new Response("couldn't connect", { status: 502 }); }
  const upstream = up.webSocket;
  if (!upstream) return new Response("that site didn't accept a websocket", { status: 502 });
  upstream.accept();
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  // Both ends pass messages straight across. Close codes 1005/1006 can't be sent, so they become 1000.
  const safe = (c) => (c && c >= 1000 && c < 5000 && c !== 1005 && c !== 1006 && c !== 1015 ? c : 1000);
  server.addEventListener("message", (e) => { try { upstream.send(e.data); } catch { /* gone */ } });
  upstream.addEventListener("message", (e) => { try { server.send(e.data); } catch { /* gone */ } });
  server.addEventListener("close", (e) => { try { upstream.close(safe(e.code), e.reason); } catch { /* gone */ } });
  upstream.addEventListener("close", (e) => { try { server.close(safe(e.code), e.reason); } catch { /* gone */ } });
  upstream.addEventListener("error", () => { try { server.close(1011, "upstream error"); } catch { /* gone */ } });
  return new Response(null, { status: 101, webSocket: client, headers: up.headers.get("sec-websocket-protocol") ? { "sec-websocket-protocol": up.headers.get("sec-websocket-protocol") } : {} });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/relay" && request.method === "POST") return relay(request, env, ctx);
    if (pathname === "/relay-ws") return relayWs(request, env);
    return env.ASSETS.fetch(request);
  },
};
