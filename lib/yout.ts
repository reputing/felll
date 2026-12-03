// The /yout downloader (hidden beta). The yout container (yout-server/) runs yt-dlp; a finished file is copied from it
// into the YOUT_LIB R2 bucket and listed in the yout_library table, which is the member's library.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { all, first, now, run } from "@/lib/db";

// Per member. Keeps one person from filling the bucket by queueing playlists forever.
export const LIB_MAX_BYTES = 20 * 1024 ** 3;

export interface LibItem { position: number | null; saved_by: string; user_id: string; id: string; vid: string; title: string; uploader: string; playlist: string; duration: number | null; thumbnail: string | null; kind: string; quality: string; size: number; created_at: number }

async function cfEnv() {
  let e: Record<string, unknown> = {};
  try { e = (await getCloudflareContext({ async: true })).env as unknown as Record<string, unknown>; } catch { /* dev */ }
  return e as { YOUT_API_URL?: string; YOUT_KEY?: string; YOUT_LIB?: R2Bucket };
}

export async function youtConf() {
  const e = await cfEnv();
  const base = e.YOUT_API_URL || process.env.YOUT_API_URL, key = e.YOUT_KEY || process.env.YOUT_KEY;
  return base && key ? { base: base.replace(/\/+$/, ""), key, lib: e.YOUT_LIB ?? null } : null;
}

/** Ask the container something on a member's behalf. */
export async function call(path: string, user: string, init: RequestInit = {}, timeoutMs = 60_000): Promise<Response> {
  const c = await youtConf();
  if (!c) return Response.json({ error: "yout isn't switched on yet." }, { status: 503 });
  try {
    return await fetch(`${c.base}${path}`, { ...init, headers: { ...(init.headers as object), "x-yout-key": c.key, "x-yout-user": user }, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return Response.json({ error: "the download server didn't answer. try again in a minute." }, { status: 504 });
  }
}

// The library is global: every member sees and plays everything saved. Only the saver (or an admin) can delete.
export const listLibrary = () =>
  all<LibItem>("select l.id, l.user_id, u.handle as saved_by, l.vid, l.title, l.uploader, l.playlist, l.duration, l.thumbnail, l.kind, l.quality, l.size, l.position, l.created_at from yout_library l join users u on u.id = l.user_id order by l.created_at desc");

/**
 * Copy a finished download from the container into R2, list it, then remove it from the container.
 * Safe to run twice for the same job (the container's callback retries, and the page has a button).
 */
export async function archiveJob(user: string, jobId: string): Promise<{ ok: true } | { error: string; status: number }> {
  const c = await youtConf();
  if (!c?.lib) return { error: "the library isn't switched on yet.", status: 503 };
  if (await first("select 1 as x from yout_library where id = ? and user_id = ?", jobId, user)) {
    await call(`/jobs/${jobId}`, user, { method: "DELETE" }); // an earlier run got as far as the row; just tidy up
    return { ok: true };
  }
  const jr = await call(`/jobs/${jobId}`, user);
  // Same video, kind and quality already saved by anyone: don't store it twice.
  const dupe = async (v: string, k: string, q: string) => !!(await first("select 1 as x from yout_library where vid = ? and kind = ? and (kind = 'audio' or quality = ?)", v, k, q));
  const j = ((await jr.json().catch(() => ({}))) as { job?: { status: string; vid: string; title: string; uploader?: string; playlist?: string; pos?: number | null; duration?: number | null; thumbnail?: string | null; kind: string; quality: string; size?: number; filename?: string } }).job;
  if (!jr.ok || !j) return { error: "that download isn't on the server any more.", status: 404 };
  if (j.status !== "done" || !j.size || !j.filename) return { error: "that download isn't finished.", status: 409 };
  if (await dupe(j.vid, j.kind, j.quality)) { await call(`/jobs/${jobId}`, user, { method: "DELETE" }); return { ok: true }; }

  const used = (await first<{ n: number | null }>("select sum(size) as n from yout_library where user_id = ?", user))?.n ?? 0;
  if (used + j.size > LIB_MAX_BYTES) return { error: "your library is full. delete something first.", status: 413 };

  const fr = await call(`/file/${jobId}`, user, {}, 15 * 60_000);
  if (!fr.ok || !fr.body) return { error: "couldn't read the file from the download server.", status: 502 };
  const ext = j.filename.split(".").pop() || "bin";
  const key = `${user}/${jobId}.${ext}`;
  // R2 wants the length up front for a streamed body, so pipe through a fixed-length stream (no buffering of the file).
  const fixed = new FixedLengthStream(j.size);
  const piping = fr.body.pipeTo(fixed.writable);
  await Promise.all([c.lib.put(key, fixed.readable, { httpMetadata: { contentType: fr.headers.get("content-type") || "application/octet-stream" } }), piping]);

  await run(
    "insert or ignore into yout_library (id, user_id, vid, title, uploader, playlist, position, duration, thumbnail, kind, quality, size, r2_key, filename, created_at) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    jobId, user, j.vid, j.title, j.uploader ?? "", j.playlist ?? "", j.pos ?? null, j.duration ?? null, j.thumbnail ?? null, j.kind, j.quality, j.size, key, j.filename, now(),
  );
  await call(`/jobs/${jobId}`, user, { method: "DELETE" });
  return { ok: true };
}
