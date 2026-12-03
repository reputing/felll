import { getCloudflareContext } from "@opennextjs/cloudflare";
import { memberOr401 } from "@/lib/auth";

// cupcake.gg/yout (hidden beta): this is the members-only door to the yout container, which runs yt-dlp and keeps the
// files on its own disk. The container only trusts our shared key, and we tell it which member is asking so people
// only ever see their own downloads. Every rejection is `{ error }` with a non-2xx.
async function conf() {
  let e: Record<string, string | undefined> = {};
  try { e = (await getCloudflareContext({ async: true })).env as unknown as Record<string, string | undefined>; } catch { /* dev */ }
  const base = e.YOUT_API_URL || process.env.YOUT_API_URL, key = e.YOUT_KEY || process.env.YOUT_KEY;
  return base && key ? { base: base.replace(/\/+$/, ""), key } : null;
}

async function call(path: string, user: string, init: RequestInit = {}): Promise<Response> {
  const c = await conf();
  if (!c) return Response.json({ error: "yout isn't switched on yet." }, { status: 503 });
  try {
    return await fetch(`${c.base}${path}`, { ...init, headers: { ...(init.headers as object), "x-yout-key": c.key, "x-yout-user": user }, signal: AbortSignal.timeout(init.method === "GET" || !init.method ? 60_000 : 30_000) });
  } catch {
    return Response.json({ error: "the download server didn't answer. try again in a minute." }, { status: 504 });
  }
}

const ID = /^[\w-]{1,32}$/;

export async function GET(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const q = new URL(req.url).searchParams;
  const id = q.get("id") || "";
  if (q.get("url")) return passJson(await call(`/info?url=${encodeURIComponent(q.get("url")!)}`, me.id));
  if (id) {
    if (!ID.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
    if (q.has("file")) {
      // Stream the file straight through, Range included, so the <video> tag can seek.
      const r = await call(`/file/${id}${q.has("dl") ? "?dl=1" : ""}`, me.id, { headers: req.headers.get("range") ? { range: req.headers.get("range")! } : {} });
      const h = new Headers();
      for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"]) { const v = r.headers.get(k); if (v) h.set(k, v); }
      h.set("cache-control", "private, no-store");
      return new Response(r.body, { status: r.status, headers: h });
    }
    return passJson(await call(`/jobs/${id}`, me.id));
  }
  return passJson(await call("/jobs", me.id));
}

export async function POST(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const text = await req.text();
  if (text.length > 4000) return Response.json({ error: "too large" }, { status: 413 });
  return passJson(await call("/jobs", me.id, { method: "POST", body: text, headers: { "content-type": "application/json" } }));
}

export async function DELETE(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!ID.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  return passJson(await call(`/jobs/${id}`, me.id, { method: "DELETE" }));
}

// Always forward the container's JSON body, even on a non-2xx, so the reason reaches the page.
async function passJson(r: Response) {
  const body = await r.text();
  return new Response(body, { status: r.status, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
}
