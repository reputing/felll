import { isAdmin, memberOr401 } from "@/lib/auth";
import { first, run } from "@/lib/db";
import { archiveJob, call, listLibrary, youtConf } from "@/lib/yout";

// cupcake.gg/yout (hidden beta): this is the members-only door to the yout container (yt-dlp, in-flight downloads) and to the
// member's library (finished files in R2). The container only trusts our shared key, and we tell it which member is asking
// so people only ever see their own. Every rejection is `{ error }` with a non-2xx.
//
//   GET    ?url=        a video's details          GET ?playlist=   a playlist's videos
//   GET    ?lib=1       the global library                GET ?lib=<id>&file=1[&dl=1]   a saved file (Range ok)
//   GET    (nothing)    downloads in progress      GET ?id=<job>    one of them
//   POST   {url|items}  queue downloads            POST ?archive=<job>   retry saving one to the library
//   DELETE ?id=<job>    cancel / drop one          DELETE ?lib=<id>      remove from the library
const ID = /^[\w-]{1,32}$/;

export async function GET(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const q = new URL(req.url).searchParams;
  if (q.get("url")) return passJson(await call(`/info?url=${encodeURIComponent(q.get("url")!)}`, me.id));
  if (q.get("playlist")) return passJson(await call(`/playlist?url=${encodeURIComponent(q.get("playlist")!)}`, me.id, {}, 90_000));

  const lib = q.get("lib");
  if (lib === "1") return Response.json({ items: (await listLibrary()).map(({ user_id, ...i }) => ({ ...i, mine: user_id === me.id })) }, { headers: { "cache-control": "private, no-store" } });
  if (lib) return libraryFile(req, lib, q.has("dl"));

  const id = q.get("id") || "";
  if (id) {
    if (!ID.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
    return passJson(await call(`/jobs/${id}`, me.id));
  }
  return passJson(await call("/jobs", me.id));
}

// A saved file straight out of R2, Range included so the <video> tag can seek.
async function libraryFile(req: Request, id: string, download: boolean) {
  if (!ID.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  const c = await youtConf();
  if (!c?.lib) return Response.json({ error: "the library isn't switched on yet." }, { status: 503 });
  const row = await first<{ r2_key: string; filename: string; kind: string; size: number }>("select r2_key, filename, kind, size from yout_library where id = ?", id);
  if (!row) return Response.json({ error: "not found" }, { status: 404 });
  const ranged = !!req.headers.get("range");
  const obj = await c.lib.get(row.r2_key, ranged ? { range: req.headers } : undefined);
  if (!obj) return Response.json({ error: "the file is gone." }, { status: 404 });
  const h = new Headers({
    "content-type": row.kind === "audio" ? "audio/mpeg" : "video/mp4",
    "accept-ranges": "bytes",
    "content-disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
    "cache-control": "private, no-store",
  });
  if (ranged && obj.range) {
    h.set("content-range", `bytes ${obj.range.offset}-${obj.range.offset + obj.range.length - 1}/${row.size}`);
    h.set("content-length", String(obj.range.length));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set("content-length", String(row.size));
  return new Response(obj.body, { status: 200, headers: h });
}

export async function POST(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const q = new URL(req.url).searchParams;
  const archive = q.get("archive");
  if (archive) {
    if (!ID.test(archive)) return Response.json({ error: "bad id" }, { status: 400 });
    const r = await archiveJob(me.id, archive);
    return "ok" in r ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: r.status });
  }
  const text = await req.text();
  if (text.length > 60_000) return Response.json({ error: "too large" }, { status: 413 });
  return passJson(await call("/jobs", me.id, { method: "POST", body: text, headers: { "content-type": "application/json" } }));
}

export async function DELETE(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const q = new URL(req.url).searchParams;
  const lib = q.get("lib");
  if (lib) {
    if (!ID.test(lib)) return Response.json({ error: "bad id" }, { status: 400 });
    const row = await first<{ r2_key: string; user_id: string }>("select r2_key, user_id from yout_library where id = ?", lib);
    if (!row) return Response.json({ error: "not found" }, { status: 404 });
    if (row.user_id !== me.id && !(await isAdmin(me))) return Response.json({ error: "only whoever saved it (or an admin) can delete it." }, { status: 403 });
    const c = await youtConf();
    await c?.lib?.delete(row.r2_key);
    await run("delete from yout_library where id = ?", lib);
    return Response.json({ ok: true });
  }
  const id = q.get("id") || "";
  if (!ID.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  return passJson(await call(`/jobs/${id}`, me.id, { method: "DELETE" }));
}

// Always forward the container's JSON body, even on a non-2xx, so the reason reaches the page.
async function passJson(r: Response) {
  const body = await r.text();
  return new Response(body, { status: r.status, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
}
