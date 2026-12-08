// The transport Ultraviolet sends every network request through (bare-mux loads this inside its shared worker).
// A request is posted to /relay on this origin, where the Worker makes the real fetch. Framing, both directions:
// [4 bytes big-endian length][JSON][raw bytes]. The JSON is the request line + headers going out, and the status + headers
// coming back; the raw bytes are the body, streamed so large downloads and media don't wait for the whole thing.
const FORBID = new Set(["content-length", "host", "connection", "transfer-encoding"]);

function frame(meta, payload) {
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const head = new Uint8Array(4 + json.length);
  new DataView(head.buffer).setUint32(0, json.length);
  head.set(json, 4);
  return payload ? new Blob([head, payload]) : new Blob([head]);
}

export default class RelayTransport {
  ready = false;
  constructor(opts = {}) { this.token = opts.token || ""; this.base = opts.base || self.location.origin; }
  async init() { this.ready = true; }
  meta() { return {}; }

  async request(remote, method, body, headers, signal) {
    const pairs = [];
    for (const [k, v] of Object.entries(headers || {})) {
      if (FORBID.has(k.toLowerCase())) continue;
      for (const one of Array.isArray(v) ? v : [v]) pairs.push([k, String(one)]);
    }
    const payload = body && !["GET", "HEAD"].includes(method) ? await new Response(body).arrayBuffer() : null;
    const res = await fetch(`${this.base}/relay`, {
      method: "POST", signal, cache: "no-store",
      headers: { "x-relay-token": this.token, "content-type": "application/octet-stream" },
      body: frame({ url: remote.href, method, headers: pairs }, payload && payload.byteLength ? payload : null),
    });
    if (!res.ok && !res.body) throw new Error(`relay ${res.status}`);
    if (res.headers.get("x-relay-error")) throw new Error(decodeURIComponent(res.headers.get("x-relay-error")));
    if (!res.ok) throw new Error(`relay ${res.status}`);
    // Read the length-prefixed header block off the front of the stream, hand the rest on as the body.
    const reader = res.body.getReader();
    let buf = new Uint8Array(0);
    const need = async (n) => { while (buf.length < n) { const { done, value } = await reader.read(); if (done) throw new Error("relay closed early"); const m = new Uint8Array(buf.length + value.length); m.set(buf); m.set(value, buf.length); buf = m; } };
    await need(4);
    const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0);
    await need(4 + len);
    const meta = JSON.parse(new TextDecoder().decode(buf.slice(4, 4 + len)));
    const rest = buf.slice(4 + len);
    const out = {};
    for (const [k, v] of meta.headers) { const key = k.toLowerCase(); out[key] = key in out ? [].concat(out[key], v) : v; }
    if (out["set-cookie"] && !Array.isArray(out["set-cookie"])) out["set-cookie"] = [out["set-cookie"]];
    const nullBody = [101, 204, 205, 304].includes(meta.status) || method === "HEAD";
    const stream = nullBody ? null : new ReadableStream({
      start(c) { if (rest.length) c.enqueue(rest); },
      async pull(c) { const { done, value } = await reader.read(); if (done) c.close(); else c.enqueue(value); },
      cancel() { return reader.cancel(); },
    });
    if (nullBody) reader.cancel().catch(() => {});
    return { body: stream, headers: out, status: meta.status, statusText: meta.statusText || "" };
  }

  connect(url, protocols, requestHeaders, onopen, onmessage, onclose, onerror) {
    const h = [];
    for (const [k, v] of Object.entries(requestHeaders || {})) for (const one of Array.isArray(v) ? v : [v]) h.push([k, String(one)]);
    const q = new URLSearchParams({ t: this.token, u: url.href, p: (protocols || []).join(","), h: btoa(unescape(encodeURIComponent(JSON.stringify(h)))) });
    const ws = new WebSocket(`${this.base.replace(/^http/, "ws")}/relay-ws?${q}`);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => onopen(ws.protocol);
    ws.onmessage = (e) => onmessage(e.data);
    ws.onclose = (e) => onclose(e.code, e.reason);
    ws.onerror = () => onerror("websocket failed");
    return [(data) => ws.send(data), (code, reason) => ws.close(code, reason)];
  }
}
