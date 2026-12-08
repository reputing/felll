// cupcake.gg/browser: each member gets a real Chromium in their own container (browser-server/), streamed to the page. This is the
// server half: talking to that container's Worker, and the cookie vault. The vault holds the cookies a member chose to sync from
// their own browser (so the remote one is already signed in to their things), encrypted at rest with BROWSER_COOKIE_KEY, in R2,
// readable only by that member's session, and deletable by them at any time.
import { getCloudflareContext } from "@opennextjs/cloudflare";

async function cfEnv() {
  let e: Record<string, unknown> = {};
  try { e = (await getCloudflareContext({ async: true })).env as unknown as Record<string, unknown>; } catch { /* dev */ }
  return e as { BROWSER_API_URL?: string; BROWSER_KEY?: string; BROWSER_COOKIE_KEY?: string; YOUT_LIB?: R2Bucket };
}

export async function browserConf() {
  const e = await cfEnv();
  const base = e.BROWSER_API_URL || process.env.BROWSER_API_URL, key = e.BROWSER_KEY || process.env.BROWSER_KEY;
  return base && key ? { base: base.replace(/\/+$/, ""), key, vault: e.YOUT_LIB ?? null, secret: e.BROWSER_COOKIE_KEY || "" } : null;
}

/** Ask this member's browser container's Worker something. */
export async function bcall(path: string, user: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<Response> {
  const c = await browserConf();
  if (!c) return Response.json({ error: "the browser isn't switched on yet." }, { status: 503 });
  try {
    return await fetch(`${c.base}${path}`, { ...init, headers: { ...(init.headers as object), "x-browser-key": c.key, "x-browser-user": user }, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return Response.json({ error: "the browser didn't answer. try again in a moment." }, { status: 504 });
  }
}

// ---- the cookie vault ------------------------------------------------------------------------------------------------

export interface SyncedCookie { name: string; value: string; domain: string; path?: string; secure?: boolean; httpOnly?: boolean; sameSite?: string; session?: boolean; expirationDate?: number; hostOnly?: boolean }
export interface VaultMeta { count: number; sites: number; at: number }

const vaultKey = (user: string) => `browser-cookies/${user}`;

async function aesKey(secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`cupcake-browser-cookies:${secret}`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const bytes = (b: ArrayBuffer | Uint8Array) => (b instanceof Uint8Array ? b : new Uint8Array(b));
async function gzip(data: Uint8Array, dir: "compress" | "decompress") {
  const s = new Blob([data as BlobPart]).stream().pipeThrough(dir === "compress" ? new CompressionStream("gzip") : new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** Keep only the fields a cookie needs, and only well-formed ones. Whatever arrives from a client is checked here. */
export function cleanCookies(input: unknown): SyncedCookie[] {
  if (!Array.isArray(input)) return [];
  const out: SyncedCookie[] = [];
  for (const c of input.slice(0, 20_000)) {
    if (!c || typeof c !== "object") continue;
    const x = c as Record<string, unknown>;
    if (typeof x.name !== "string" || !x.name || typeof x.domain !== "string" || !x.domain || typeof x.value !== "string") continue;
    if (x.name.length > 512 || x.value.length > 8192 || x.domain.length > 255) continue;
    out.push({
      name: x.name, value: x.value, domain: x.domain, path: typeof x.path === "string" ? x.path.slice(0, 1024) : "/",
      secure: !!x.secure, httpOnly: !!x.httpOnly, hostOnly: !!x.hostOnly, session: !!x.session,
      sameSite: typeof x.sameSite === "string" ? x.sameSite.slice(0, 20) : undefined,
      expirationDate: typeof x.expirationDate === "number" && Number.isFinite(x.expirationDate) ? x.expirationDate : undefined,
    });
  }
  return out;
}

export async function saveVault(user: string, cookies: SyncedCookie[]): Promise<VaultMeta | { error: string }> {
  const c = await browserConf();
  if (!c?.vault || !c.secret) return { error: "cookie sync isn't switched on yet." };
  const meta: VaultMeta = { count: cookies.length, sites: new Set(cookies.map((k) => k.domain.replace(/^\./, ""))).size, at: Math.floor(Date.now() / 1000) };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = await gzip(new TextEncoder().encode(JSON.stringify(cookies)), "compress");
  const ct = bytes(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(c.secret), packed as BufferSource));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  await c.vault.put(vaultKey(user), out.buffer as ArrayBuffer, { customMetadata: { count: String(meta.count), sites: String(meta.sites), at: String(meta.at) } });
  return meta;
}

export async function vaultMeta(user: string): Promise<VaultMeta | null> {
  const c = await browserConf();
  const h = await c?.vault?.head(vaultKey(user));
  if (!h?.customMetadata) return null;
  return { count: Number(h.customMetadata.count) || 0, sites: Number(h.customMetadata.sites) || 0, at: Number(h.customMetadata.at) || 0 };
}

export async function loadVault(user: string): Promise<SyncedCookie[] | null> {
  const c = await browserConf();
  if (!c?.vault || !c.secret) return null;
  const o = await c.vault.get(vaultKey(user));
  if (!o) return null;
  try {
    const buf = bytes(await o.arrayBuffer());
    const plain = bytes(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, await aesKey(c.secret), buf.slice(12) as BufferSource));
    return JSON.parse(new TextDecoder().decode(await gzip(plain, "decompress"))) as SyncedCookie[];
  } catch { return null; } // a changed secret or damaged object reads as "nothing synced"
}

export async function deleteVault(user: string) { await (await browserConf())?.vault?.delete(vaultKey(user)); }

/** Give the member's container their synced cookies if it is up and holds none yet. Returns what the container now holds. */
export async function pushCookies(user: string, held: number): Promise<number> {
  if (held > 0) return held;
  const cookies = await loadVault(user);
  if (!cookies?.length) return 0;
  const r = await bcall("/ctl/cookies", user, { method: "POST", body: JSON.stringify(cookies), headers: { "content-type": "application/json" } }, 30_000);
  if (!r.ok) return 0;
  return ((await r.json().catch(() => ({}))) as { held?: number }).held ?? 0;
}
