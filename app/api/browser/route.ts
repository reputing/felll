import { getCloudflareContext } from "@opennextjs/cloudflare";
import { memberOr401 } from "@/lib/auth";

// cupcake.gg/browser: the page runs a proxy browser (proxy-browser/) in the visitor's own tab. The only thing the server does for
// a member is hand out a short-lived signed token, which the proxy's relay checks before it makes any request for them.
// token = `${userId}.${expiresAtSeconds}.${hmac}`, signed with PROXY_KEY, the same secret the proxy Worker holds.
//
//   GET   { url, token, expires }   or  { error } with a non-2xx

const TTL = 6 * 3600;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function GET() {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  let e: { BROWSER_PROXY_URL?: string; PROXY_KEY?: string } = {};
  try { e = (await getCloudflareContext({ async: true })).env as unknown as typeof e; } catch { /* dev */ }
  e = { BROWSER_PROXY_URL: e.BROWSER_PROXY_URL || process.env.BROWSER_PROXY_URL, PROXY_KEY: e.PROXY_KEY || process.env.PROXY_KEY };
  if (!e.BROWSER_PROXY_URL || !e.PROXY_KEY) return Response.json({ error: "the browser isn't switched on yet" }, { status: 503 });
  const expires = Math.floor(Date.now() / 1000) + TTL;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(e.PROXY_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${me.id}.${expires}`)));
  return Response.json({ url: e.BROWSER_PROXY_URL, token: `${me.id}.${expires}.${sig}`, expires }, { headers: { "cache-control": "no-store" } });
}
