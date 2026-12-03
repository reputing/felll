// yout server: a tiny job queue around yt-dlp. cupcake's /api/yout is the only
// caller (the container-worker checks the shared key), and it tells us which
// member each request is for in x-yout-user, so people only see their own jobs.
//
//   GET    /info?url=            title, uploader, duration, thumbnail (no download)
//   GET    /playlist?url=        the videos in a playlist (flat, capped), no download
//   POST   /jobs  {url,kind,q}   start a download; returns the job. {items:[...]} queues several (a playlist)
//   GET    /jobs                 this member's jobs, newest first
//   GET    /jobs/:id             one job (poll this for progress)
//   GET    /file/:id             the finished file, with Range support
//   DELETE /jobs/:id             remove the job and its file
//
// A finished file is handed to cupcake (CALLBACK_URL), which copies it into R2 (the library)
// and then deletes it here. Files that never get archived sit on this container's disk
// (DATA_DIR) and are deleted after FILE_TTL_HOURS. Zero npm deps on purpose, like the other servers here.
import http from "node:http";
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.PORT || 8000);
const DATA = process.env.DATA_DIR || "/data";
const TTL_MS = Number(process.env.FILE_TTL_HOURS || 24) * 3600_000;
const MAX_SECONDS = Number(process.env.MAX_SECONDS || 3 * 3600); // refuse anything longer than this
const MAX_RUNNING = 2;
const MAX_JOBS_PER_USER = 150; // transient: finished files leave for the library
const MAX_PLAYLIST = 100;
const CALLBACK_URL = process.env.CALLBACK_URL || "";
const CALLBACK_KEY = process.env.YOUT_KEY || "";
const MAX_BYTES = 2 * 1024 ** 3; // yt-dlp --max-filesize
const COOKIES = join(DATA, "cookies.txt");

/** @type {Map<string, any>} */
const jobs = new Map();
let running = 0;
const queue = [];

// Only YouTube. This is a YouTube downloader, not a fetch-anything proxy, so a
// stray url can never make this box call arbitrary hosts.
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"]);
function cleanUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  if (u.hostname.includes("youtu.be")) { const id = u.pathname.slice(1).split("/")[0]; return /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null; }
  const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/);
  const id = m ? m[1] : u.pathname === "/watch" ? u.searchParams.get("v") : null;
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null; // playlist params are dropped on purpose
}

// A playlist link: any youtube url carrying list=. Mix/radio lists (RD...) are endless, so refuse them.
function cleanPlaylist(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if ((u.protocol !== "https:" && u.protocol !== "http:") || !HOSTS.has(u.hostname.toLowerCase())) return null;
  const id = u.searchParams.get("list") || "";
  if (!/^[\w-]{10,64}$/.test(id) || /^(RD|UL|LL|WL)/.test(id)) return null;
  return { id, url: `https://www.youtube.com/playlist?list=${id}` };
}

function ytdlp(args, onLine) {
  return new Promise((resolve) => {
    const base = ["--js-runtimes", "node", "--no-playlist", "--no-warnings", "--ignore-config"];
    if (process.env.YT_COOKIES) base.push("--cookies", COOKIES);
    const p = spawn("yt-dlp", [...base, ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    const feed = (buf, isErr) => {
      const s = buf.toString();
      if (isErr) err += s; else out += s;
      if (onLine) for (const l of s.split(/\r?\n/)) if (l) onLine(l);
    };
    p.stdout.on("data", (b) => feed(b, false));
    p.stderr.on("data", (b) => feed(b, true));
    p.on("error", (e) => resolve({ code: -1, out, err: String(e) }));
    p.on("close", (code) => resolve({ code, out, err }));
  });
}

// yt-dlp's messages are long; members get one plain sentence.
function plainError(err) {
  if (/confirm you.re not a bot|sign in to confirm/i.test(err)) return "youtube is blocking this server right now (bot check). an admin needs to add cookies.";
  if (/private video|members-only|join this channel/i.test(err)) return "that video is private or members-only.";
  if (/age/i.test(err) && /confirm|restricted/i.test(err)) return "that video is age-restricted.";
  if (/not available|unavailable|removed|copyright/i.test(err)) return "that video isn't available.";
  if (/max-filesize|larger than/i.test(err)) return "that video is too big (2 GB limit).";
  if (/403/.test(err)) return "youtube refused the download (403).";
  return "couldn't download that one.";
}

const pub = (j) => ({ id: j.id, vid: j.vid, playlist: j.playlist, pos: j.pos, url: j.url, title: j.title, uploader: j.uploader, duration: j.duration, thumbnail: j.thumbnail, kind: j.kind, quality: j.quality, status: j.status, percent: j.percent, error: j.error, size: j.size, filename: j.filename, createdAt: j.createdAt });

async function save(j) { await writeFile(join(DATA, j.id, "job.json"), JSON.stringify(j)).catch(() => {}); }

async function runJob(j) {
  j.status = "downloading"; await save(j);
  const dir = join(DATA, j.id);
  const args = ["--max-filesize", String(MAX_BYTES), "--newline", "--progress", "--no-mtime", "-o", join(dir, "%(id)s.%(ext)s")];
  if (j.kind === "audio") args.push("-x", "--audio-format", "mp3", "--audio-quality", "0");
  else {
    const h = j.quality === "best" ? "" : `[height<=${Number(j.quality)}]`;
    // Prefer a ready-made mp4; otherwise merge the best streams into mp4.
    args.push("-f", `b${h}[ext=mp4]/bv*${h}+ba/b${h}`, "--merge-output-format", "mp4");
  }
  args.push("--", j.url);
  const r = await ytdlp(args, (l) => {
    const m = l.match(/\[download\]\s+([\d.]+)%/);
    if (m) j.percent = Math.min(99, Math.round(Number(m[1])));
  });
  const files = (await readdir(dir).catch(() => [])).filter((f) => f !== "job.json" && !f.endsWith(".part") && !f.endsWith(".ytdl"));
  if (r.code !== 0 || !files.length) {
    j.status = "error"; j.error = plainError(r.err); console.error("job", j.id, r.err.slice(-400));
  } else {
    // The biggest file is the result (a leftover thumbnail or fragment can sit beside it).
    let best = files[0], bs = 0;
    for (const f of files) { const s = (await stat(join(dir, f))).size; if (s > bs) { best = f; bs = s; } }
    j.file = best; j.size = bs; j.percent = 100; j.status = "done";
    j.filename = `${(j.title || j.vid).replace(/[\\/:*?"<>|\x00-\x1f]/g, "").trim().slice(0, 120) || j.vid}.${best.split(".").pop()}`;
  }
  await save(j);
  if (j.status === "done") notify(j);
}

// Tell cupcake the file is ready so it can copy it into the library. Retries, because
// cupcake can be mid-deploy; the page also has a button for the leftovers.
function notify(j, attempt = 0) {
  if (!CALLBACK_URL || !CALLBACK_KEY) return;
  fetch(CALLBACK_URL, { method: "POST", headers: { "content-type": "application/json", "x-yout-key": CALLBACK_KEY }, body: JSON.stringify({ id: j.id, user: j.owner }), signal: AbortSignal.timeout(15 * 60_000) })
    .then((r) => { if (!r.ok) throw new Error(`callback ${r.status}`); })
    .catch((e) => { console.error("archive callback", j.id, String(e)); if (attempt < 3 && jobs.has(j.id)) setTimeout(() => notify(j, attempt + 1), [5_000, 30_000, 120_000][attempt]).unref?.(); });
}

function pump() {
  while (running < MAX_RUNNING && queue.length) {
    const j = queue.shift();
    running++;
    runJob(j).catch((e) => { j.status = "error"; j.error = "couldn't download that one."; console.error(e); }).finally(() => { running--; pump(); });
  }
}

const send = (res, code, body) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((ok) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 200_000) req.destroy(); }); req.on("end", () => ok(s)); });

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://x");
    const user = String(req.headers["x-yout-user"] || "").slice(0, 64);
    if (u.pathname === "/health") return send(res, 200, { ok: true, running, queued: queue.length });
    if (!user) return send(res, 400, { error: "no user" });
    const own = (id) => { const j = jobs.get(id); return j && j.owner === user ? j : null; };

    if (req.method === "GET" && u.pathname === "/info") {
      const url = cleanUrl(u.searchParams.get("url") || "");
      if (!url) return send(res, 400, { error: "that doesn't look like a youtube link." });
      const r = await ytdlp(["-J", "--skip-download", "--", url]);
      if (r.code !== 0) return send(res, 502, { error: plainError(r.err) });
      const d = JSON.parse(r.out);
      if (d.is_live) return send(res, 400, { error: "live streams can't be downloaded." });
      if (d.duration > MAX_SECONDS) return send(res, 400, { error: `that one is too long (${Math.round(MAX_SECONDS / 3600)} hour limit).` });
      const heights = [...new Set((d.formats || []).map((f) => f.height).filter((h) => h && h >= 144))].sort((a, b) => b - a);
      return send(res, 200, { url, id: d.id, title: d.title, uploader: d.uploader || d.channel, duration: d.duration, thumbnail: d.thumbnail, heights });
    }

    if (req.method === "GET" && u.pathname === "/playlist") {
      const pl = cleanPlaylist(u.searchParams.get("url") || "");
      if (!pl) return send(res, 400, { error: "that doesn't look like a youtube playlist link." });
      const r = await ytdlp(["--flat-playlist", "--yes-playlist", "-J", "--playlist-end", String(MAX_PLAYLIST + 1), "--", pl.url]);
      if (r.code !== 0) return send(res, 502, { error: plainError(r.err) });
      const d = JSON.parse(r.out);
      const all = (d.entries || []).filter((e) => e && /^[\w-]{11}$/.test(e.id || "") && !/^\[(private|deleted)/i.test(e.title || ""));
      const entries = all.slice(0, MAX_PLAYLIST).map((e) => ({ url: `https://www.youtube.com/watch?v=${e.id}`, id: e.id, title: e.title || e.id, uploader: e.uploader || e.channel || "", duration: e.duration || null, thumbnail: e.thumbnails?.length ? e.thumbnails[e.thumbnails.length - 1].url : `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` }));
      if (!entries.length) return send(res, 400, { error: "nothing downloadable in that playlist." });
      return send(res, 200, { id: pl.id, title: d.title || "playlist", uploader: d.uploader || d.channel || "", truncated: all.length > MAX_PLAYLIST, entries });
    }

    if (req.method === "POST" && u.pathname === "/jobs") {
      let b; try { b = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: "bad json" }); }
      const kind = b.kind === "audio" ? "audio" : "video";
      const quality = ["best", "1080", "720", "480", "360"].includes(String(b.quality)) ? String(b.quality) : "720";
      // One video ({url,...}) or a playlist's worth ({items:[{url,...}]}); same checks either way.
      const items = (Array.isArray(b.items) ? b.items.slice(0, MAX_PLAYLIST) : [b]).map((i) => ({ ...i, url: cleanUrl(i?.url || "") })).filter((i) => i.url);
      if (!items.length) return send(res, 400, { error: "that doesn't look like a youtube link." });
      const mine = [...jobs.values()].filter((j) => j.owner === user);
      if (mine.length + items.length > MAX_JOBS_PER_USER) return send(res, 429, { error: "too many in the queue. let some finish first." });
      if (!Array.isArray(b.items) && mine.filter((j) => j.status === "queued" || j.status === "downloading").length >= 3) return send(res, 429, { error: "3 at a time, wait for one to finish." });
      const made = [];
      for (const i of items) {
        const id = randomBytes(9).toString("base64url");
        const vid = i.url.split("v=")[1];
        // Title and thumbnail come from the caller's /info or /playlist answer, so the list reads well while it queues.
        const j = { id, owner: user, url: i.url, vid, kind, quality, status: "queued", percent: 0, title: String(i.title || vid).slice(0, 200), uploader: String(i.uploader || "").slice(0, 100), playlist: String(b.playlist || "").slice(0, 120), pos: Number.isInteger(i.pos) && i.pos >= 0 ? i.pos : null, duration: Number(i.duration) || null, thumbnail: typeof i.thumbnail === "string" && i.thumbnail.startsWith("https://") ? i.thumbnail : null, createdAt: Date.now() };
        await mkdir(join(DATA, id), { recursive: true });
        jobs.set(id, j); queue.push(j); await save(j); made.push(j);
      }
      pump();
      return send(res, 200, { job: pub(made[0]), jobs: made.map(pub) });
    }

    if (req.method === "GET" && u.pathname === "/jobs") {
      return send(res, 200, { jobs: [...jobs.values()].filter((j) => j.owner === user).sort((a, b) => b.createdAt - a.createdAt).map(pub) });
    }
    const m = u.pathname.match(/^\/(jobs|file)\/([\w-]+)$/);
    if (m) {
      const j = own(m[2]);
      if (!j) return send(res, 404, { error: "not found" });
      if (m[1] === "jobs" && req.method === "GET") return send(res, 200, { job: pub(j) });
      if (m[1] === "jobs" && req.method === "DELETE") { jobs.delete(j.id); const qi = queue.indexOf(j); if (qi >= 0) queue.splice(qi, 1); await rm(join(DATA, j.id), { recursive: true, force: true }); return send(res, 200, { ok: true }); }
      if (m[1] === "file" && req.method === "GET") {
        if (j.status !== "done") return send(res, 409, { error: "not ready" });
        const path = join(DATA, j.id, j.file), size = j.size;
        const type = j.file.endsWith(".mp3") ? "audio/mpeg" : j.file.endsWith(".mp4") ? "video/mp4" : "application/octet-stream";
        const head = { "content-type": type, "accept-ranges": "bytes", "content-disposition": `${u.searchParams.has("dl") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(j.filename)}` };
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
        if (rg && (rg[1] || rg[2])) {
          let s = rg[1] ? Number(rg[1]) : size - Number(rg[2]);
          let e = rg[1] && rg[2] ? Number(rg[2]) : size - 1;
          if (s > e || s >= size) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
          e = Math.min(e, size - 1);
          res.writeHead(206, { ...head, "content-range": `bytes ${s}-${e}/${size}`, "content-length": e - s + 1 });
          return createReadStream(path, { start: s, end: e }).pipe(res);
        }
        res.writeHead(200, { ...head, "content-length": size });
        return createReadStream(path).pipe(res);
      }
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: "server error" });
  }
});

// On boot, pick up what's on disk (the process can restart while the disk survives),
// and drop anything that was mid-download.
await mkdir(DATA, { recursive: true });
if (process.env.YT_COOKIES) await writeFile(COOKIES, process.env.YT_COOKIES, { mode: 0o600 });
for (const id of await readdir(DATA).catch(() => [])) {
  try {
    const j = JSON.parse(await readFile(join(DATA, id, "job.json"), "utf8"));
    if (j.status === "done") jobs.set(j.id, j); else await rm(join(DATA, id), { recursive: true, force: true });
  } catch { /* not a job dir */ }
}
// Expire old files hourly.
setInterval(async () => {
  for (const j of [...jobs.values()]) if (j.status !== "queued" && j.status !== "downloading" && Date.now() - j.createdAt > TTL_MS) {
    jobs.delete(j.id); await rm(join(DATA, j.id), { recursive: true, force: true }).catch(() => {});
  }
}, 3600_000).unref();

server.listen(PORT, () => console.log("yout on", PORT));
