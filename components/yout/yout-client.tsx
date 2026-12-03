"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, Trash2, Play, ListVideo, RotateCw, Shuffle, Repeat, Repeat1, SkipBack, SkipForward, ChevronUp, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/ui/confirm";
import { toast } from "@/lib/store";

interface Info { url: string; title: string; uploader?: string; duration?: number; thumbnail?: string; heights: number[] }
interface Entry { url: string; id: string; title: string; uploader?: string; duration?: number | null; thumbnail?: string | null }
interface Playlist { id: string; title: string; uploader?: string; truncated?: boolean; entries: Entry[] }
interface Job { id: string; vid: string; playlist?: string; title: string; thumbnail?: string | null; kind: "video" | "audio"; quality: string; status: "queued" | "downloading" | "done" | "error"; percent: number; error?: string }
interface Item { id: string; vid: string; title: string; uploader: string; playlist: string; duration: number | null; thumbnail: string | null; kind: "video" | "audio"; quality: string; size: number; created_at: number; saved_by: string; mine: boolean; position: number | null }

const clock = (s?: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "");
const mb = (n?: number) => (n ? (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`) : "");
const qlabel = (kind: string, q: string) => (kind === "audio" ? "mp3" : q === "best" ? "best" : `${q}p`);

// Always read the body, even on a non-2xx: the server's `error` is the only explanation the member gets.
async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, init);
    const data = (await r.json().catch(() => ({}))) as T & { error?: string };
    return { ok: r.ok, data };
  } catch { return { ok: false, data: { error: "no connection." } as T & { error?: string } }; }
}

// A link with list= and no v= is a playlist on its own; with both it is one video that happens to sit in a playlist.
function linkKind(raw: string): { playlist: boolean; hasList: boolean } {
  try {
    const u = new URL(raw.trim());
    const hasList = u.searchParams.has("list");
    return { playlist: hasList && !u.searchParams.get("v") && !/youtu\.be$/.test(u.hostname), hasList };
  } catch { return { playlist: false, hasList: false }; }
}

export function YoutClient() {
  const [link, setLink] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [pl, setPl] = useState<Playlist | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [kind, setKind] = useState<"video" | "audio">("video");
  const [quality, setQuality] = useState("720");
  const [busy, setBusy] = useState<"" | "fetch" | "start">("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [lib, setLib] = useState<Item[]>([]);
  // The player: an ordered queue like youtube's playlist side panel. `queue` is what plays, in the order you set.
  const [queue, setQueue] = useState<Item[]>([]);
  const [idx, setIdx] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [list, setList] = useState<string>("all"); // library filter: all | singles | a playlist's name
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"new" | "old" | "title" | "size">("new");
  const live = useRef(false);

  const refreshLib = useCallback(async () => {
    const { ok, data } = await api<{ items: Item[] }>("/api/yout?lib=1");
    if (ok && data.items) setLib(data.items);
  }, []);
  const refresh = useCallback(async () => {
    const { ok, data } = await api<{ jobs: Job[] }>("/api/yout");
    if (!ok || !data.jobs) return;
    setJobs((prev) => {
      // A job that just left the container went into the library: pull the library when that happens.
      if (prev.length > data.jobs.length) void refreshLib();
      return data.jobs;
    });
    live.current = data.jobs.length > 0;
  }, [refreshLib]);
  useEffect(() => { void refresh(); void refreshLib(); const t = setInterval(() => { if (live.current) void refresh(); }, 2500); return () => clearInterval(t); }, [refresh, refreshLib]);

  const saved = useMemo(() => new Set(lib.map((i) => `${i.vid}:${i.kind}:${i.kind === "audio" ? "" : i.quality}`)), [lib]);
  const have = (vid: string) => saved.has(`${vid}:${kind}:${kind === "audio" ? "" : quality}`);

  async function fetchLink(e: React.FormEvent) {
    e.preventDefault();
    const v = link.trim();
    if (!v) return;
    setBusy("fetch"); setInfo(null); setPl(null);
    if (linkKind(v).playlist) await loadPlaylist(v); else {
      const { ok, data } = await api<Info>(`/api/yout?url=${encodeURIComponent(v)}`);
      if (!ok) toast(data.error || "couldn't read that link"); else setInfo(data);
    }
    setBusy("");
  }

  async function loadPlaylist(v: string) {
    setBusy("fetch");
    const { ok, data } = await api<Playlist>(`/api/yout?playlist=${encodeURIComponent(v)}`);
    setBusy("");
    if (!ok) return toast(data.error || "couldn't read that playlist");
    setInfo(null); setPl(data);
    setPicked(new Set(data.entries.map((x) => x.id)));
    if (data.truncated) toast("only the first 100 videos are shown");
  }

  async function start(body: object) {
    setBusy("start");
    const { ok, data } = await api<{ jobs: Job[] }>("/api/yout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, quality, ...body }) });
    setBusy("");
    if (!ok) return toast(data.error || "couldn't start that");
    setInfo(null); setPl(null); setLink(""); live.current = true; void refresh();
    toast(data.jobs?.length > 1 ? `queued ${data.jobs.length} videos` : "queued");
  }

  const startOne = () => info && start({ url: info.url, title: info.title, uploader: info.uploader, duration: info.duration, thumbnail: info.thumbnail });
  const startMany = () => {
    if (!pl) return;
    const items = pl.entries.map((x, pos) => ({ ...x, pos })).filter((x) => picked.has(x.id) && !have(x.id));
    if (!items.length) return toast("nothing new to queue");
    void start({ items, playlist: pl.title });
  };

  async function del(url: string, after: () => void) {
    const { ok, data } = await api(url, { method: "DELETE" });
    if (!ok) return toast(data.error || "couldn't delete that");
    after();
  }
  async function retrySave(id: string) {
    const { ok, data } = await api(`/api/yout?archive=${id}`, { method: "POST" });
    if (!ok) return toast(data.error || "couldn't save that");
    void refresh(); void refreshLib();
  }

  const playlists = useMemo(() => [...new Set(lib.map((i) => i.playlist).filter(Boolean))].sort(), [lib]);
  // A playlist plays in its own order (the position it had on youtube), then any order you saved by moving things around.
  const orderKey = (name: string) => `yout-order:${name}`;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    let rows = lib.filter((i) => (!t || `${i.title} ${i.uploader} ${i.playlist}`.toLowerCase().includes(t)) && (list === "all" || (list === "singles" ? !i.playlist : i.playlist === list)));
    if (list !== "all" && list !== "singles") {
      let saved: string[] = [];
      try { saved = JSON.parse(localStorage.getItem(orderKey(list)) || "[]"); } catch { /* none */ }
      const at = (i: Item) => { const k = saved.indexOf(i.id); return k >= 0 ? k : 1e6 + (i.position ?? 1e5) + i.created_at / 1e12; };
      return [...rows].sort((a, b) => at(a) - at(b));
    }
    const by = { new: (a: Item, b: Item) => b.created_at - a.created_at, old: (a: Item, b: Item) => a.created_at - b.created_at, title: (a: Item, b: Item) => a.title.localeCompare(b.title), size: (a: Item, b: Item) => b.size - a.size }[sort];
    rows = [...rows].sort(by);
    return rows;
  }, [lib, q, sort, list]);
  const total = lib.reduce((n, i) => n + i.size, 0);

  const cur = idx >= 0 ? queue[idx] : null;
  function playFrom(items: Item[], at: number, shuf = shuffle) {
    let qq = items;
    let i = at;
    if (shuf) { const first = items[at]; const rest = items.filter((_, k) => k !== at).sort(() => Math.random() - 0.5); qq = first ? [first, ...rest] : rest; i = 0; }
    setShuffle(shuf); setQueue(qq); setIdx(i);
  }
  function step(d: 1 | -1, ended = false) {
    if (!queue.length) return;
    if (ended && repeat === "one") { setIdx((n) => n); const el = document.getElementById("yout-player") as HTMLMediaElement | null; if (el) { el.currentTime = 0; void el.play(); } return; }
    const n = idx + d;
    if (n >= 0 && n < queue.length) setIdx(n);
    else if (repeat === "all") setIdx(d === 1 ? 0 : queue.length - 1);
    else if (ended) setIdx(-1);
  }
  function move(k: number, d: -1 | 1) {
    const j = k + d;
    if (j < 0 || j >= queue.length) return;
    const qq = [...queue]; [qq[k], qq[j]] = [qq[j], qq[k]];
    setQueue(qq); setIdx(idx === k ? j : idx === j ? k : idx);
    const name = qq[0]?.playlist;
    if (name && qq.every((x) => x.playlist === name) && !shuffle) { try { localStorage.setItem(orderKey(name), JSON.stringify(qq.map((x) => x.id))); } catch { /* private mode */ } }
  }
  function unshuffle() { // back to the playlist's own order
    setShuffle(false);
    if (cur) { const base = shown.filter((x) => queue.some((y) => y.id === x.id)); playFrom(base, Math.max(0, base.findIndex((x) => x.id === cur.id)), false); }
  }

  const heights = info ? info.heights.filter((h) => h >= 360) : [];
  const picker = (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={kind === "video" ? "default" : "outline"} onClick={() => setKind("video")}>video</Button>
        <Button size="sm" variant={kind === "audio" ? "default" : "outline"} onClick={() => setKind("audio")}>audio (mp3)</Button>
      </div>
      {kind === "video" && (
        <div className="flex flex-wrap gap-2">
          {["best", "1080", "720", "480", "360"].filter((x) => !info || x === "best" || heights.some((h) => h >= Number(x))).map((x) => (
            <Button key={x} size="sm" variant={quality === x ? "soft" : "ghost"} onClick={() => setQuality(x)}>{x === "best" ? "best" : `${x}p`}</Button>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={fetchLink} className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-4 sm:flex-row">
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="a youtube video or playlist link" aria-label="youtube link" inputMode="url" autoComplete="off" />
        <Button type="submit" disabled={busy !== "" || !link.trim()}>{busy === "fetch" ? <Loader2 className="size-4 animate-spin" /> : null}fetch</Button>
      </form>

      {info && (
        <div className="flex flex-col gap-4 rounded-3xl border-1.5 border-line bg-cream-card p-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {info.thumbnail && <img src={info.thumbnail} alt="" referrerPolicy="no-referrer" className="aspect-video w-full rounded-2xl object-cover sm:w-[240px]" />}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <div className="line-clamp-2 text-[16px] font-extrabold">{info.title}</div>
              <div className="text-[12.5px] font-semibold text-plum-muted">{[info.uploader, clock(info.duration)].filter(Boolean).join(" · ")}</div>
            </div>
            {picker}
            <div className="flex flex-wrap gap-2">
              <Button onClick={startOne} disabled={busy !== ""}>{busy === "start" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}save to the library</Button>
              {linkKind(link).hasList && <Button variant="outline" onClick={() => loadPlaylist(link.trim())} disabled={busy !== ""}><ListVideo className="size-4" />it's in a playlist, load that</Button>}
            </div>
          </div>
        </div>
      )}

      {pl && (
        <div className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-4">
          <div>
            <div className="eyebrow">playlist · {pl.entries.length} videos</div>
            <div className="line-clamp-2 text-[16px] font-extrabold">{pl.title}</div>
            {pl.uploader && <div className="text-[12.5px] font-semibold text-plum-muted">{pl.uploader}</div>}
          </div>
          {picker}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setPicked(new Set(pl.entries.map((x) => x.id)))}>all</Button>
            <Button size="sm" variant="outline" onClick={() => setPicked(new Set())}>none</Button>
            <span className="text-[12.5px] font-semibold text-plum-muted">{picked.size} picked</span>
          </div>
          <ul className="flex max-h-[360px] flex-col gap-1 overflow-y-auto rounded-2xl border-1.5 border-line-soft bg-paper p-1.5">
            {pl.entries.map((x) => {
              const dup = have(x.id);
              return (
                <li key={x.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1 hover:bg-cream-tint">
                    <input type="checkbox" className="size-4 accent-[var(--frost,#ff7ab8)]" checked={picked.has(x.id) && !dup} disabled={dup} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(x.id); else n.delete(x.id); return n; })} />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold">{x.title}</span>
                    <span className="flex-none text-[12px] font-semibold text-plum-muted">{dup ? "in library" : clock(x.duration)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div><Button onClick={startMany} disabled={busy !== "" || picked.size === 0}>{busy === "start" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}queue {picked.size} for the library</Button></div>
        </div>
      )}

      {jobs.length > 0 && (
        <section aria-label="downloading" className="flex flex-col gap-2">
          <div className="eyebrow px-1">downloading · {jobs.length}</div>
          {jobs.map((j) => (
            <div key={j.id} className="flex items-center gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {j.thumbnail && <img src={j.thumbnail} alt="" referrerPolicy="no-referrer" className="aspect-video w-[80px] flex-none rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-extrabold">{j.title}</div>
                <div className="text-[12px] font-semibold text-plum-muted">
                  {j.status === "error" ? j.error : j.status === "done" ? "saving to your library…" : j.status === "queued" ? `waiting · ${qlabel(j.kind, j.quality)}` : `downloading ${j.percent}% · ${qlabel(j.kind, j.quality)}`}
                </div>
                {(j.status === "queued" || j.status === "downloading") && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full bg-frost transition-[width]" style={{ width: `${Math.max(4, j.percent)}%` }} /></div>
                )}
              </div>
              {j.status === "done" && <Button size="icon" variant="soft" aria-label="save to library now" onClick={() => retrySave(j.id)}><RotateCw className="size-4" /></Button>}
              <Button size="icon" variant="ghost" aria-label="remove" onClick={() => del(`/api/yout?id=${j.id}`, refresh)}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </section>
      )}

      {cur && (
        <section aria-label="player" className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-3">
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
            <div className="flex min-w-0 flex-col gap-2">
              {cur.kind === "audio"
                ? <audio id="yout-player" key={cur.id} controls autoPlay src={`/api/yout?lib=${cur.id}&file=1`} onEnded={() => step(1, true)} className="w-full" />
                : <video id="yout-player" key={cur.id} controls autoPlay playsInline src={`/api/yout?lib=${cur.id}&file=1`} onEnded={() => step(1, true)} className="aspect-video w-full rounded-2xl bg-black" />}
              <div className="px-1">
                <div className="truncate text-[15px] font-extrabold">{cur.title}</div>
                <div className="truncate text-[12px] font-semibold text-plum-muted">{[cur.uploader, cur.playlist, `${idx + 1} of ${queue.length}`].filter(Boolean).join(" · ")}</div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="icon" variant="soft" aria-label="previous" onClick={() => step(-1)}><SkipBack className="size-4" /></Button>
                <Button size="icon" variant="soft" aria-label="next" onClick={() => step(1)}><SkipForward className="size-4" /></Button>
                <Button size="sm" variant={shuffle ? "default" : "outline"} aria-pressed={shuffle} onClick={() => { if (shuffle) unshuffle(); else { setShuffle(true); if (cur) playFrom(queue, idx, true); } }}><Shuffle className="size-4" />shuffle</Button>
                <Button size="sm" variant={repeat !== "off" ? "default" : "outline"} onClick={() => setRepeat(repeat === "off" ? "all" : repeat === "all" ? "one" : "off")}>{repeat === "one" ? <Repeat1 className="size-4" /> : <Repeat className="size-4" />}{repeat === "off" ? "repeat off" : repeat === "all" ? "repeat all" : "repeat one"}</Button>
                <Button size="icon" variant="ghost" aria-label="close player" onClick={() => { setIdx(-1); setQueue([]); }}><X className="size-4" /></Button>
              </div>
            </div>
            <div className="flex max-h-[420px] min-w-0 flex-col gap-1 overflow-y-auto rounded-2xl border-1.5 border-line-soft bg-paper p-1.5">
              <div className="eyebrow px-2 py-1">up next · {queue.length}</div>
              {queue.map((x, k) => (
                <div key={x.id} className={`flex items-center gap-1.5 rounded-xl px-1.5 py-1 ${k === idx ? "bg-cream-blush" : "hover:bg-cream-tint"}`}>
                  <button type="button" onClick={() => setIdx(k)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                    <span className="w-5 flex-none text-center font-mono text-[11px] text-plum-faint">{k === idx ? "▶" : k + 1}</span>
                    <span className="truncate text-[12.5px] font-bold">{x.title}</span>
                  </button>
                  <Button size="icon" variant="ghost" aria-label="move up" disabled={k === 0} onClick={() => move(k, -1)} className="size-8"><ChevronUp className="size-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="move down" disabled={k === queue.length - 1} onClick={() => move(k, 1)} className="size-8"><ChevronDown className="size-4" /></Button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section aria-label="library" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="eyebrow">library · everyone's{lib.length ? ` · ${lib.length} · ${mb(total)}` : ""}</div>
          {lib.length > 1 && (
            <div className="flex items-center gap-2">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search" aria-label="search library" className="h-9 w-[160px] text-[13px]" />
              {list === "all" && <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="sort library" className="h-9 rounded-full border-1.5 border-line bg-paper px-3 text-[12.5px] font-bold">
                <option value="new">newest</option><option value="old">oldest</option><option value="title">title</option><option value="size">biggest</option>
              </select>}
            </div>
          )}
        </div>
        {playlists.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {["all", ...playlists, "singles"].map((n) => (
              <Button key={n} size="sm" variant={list === n ? "soft" : "ghost"} onClick={() => setList(n)}>{n === "all" ? "everything" : n === "singles" ? "singles" : <><ListVideo className="size-3.5" />{n}</>}</Button>
            ))}
          </div>
        )}
        {list !== "all" && list !== "singles" && shown.length > 0 && (
          <div className="flex flex-wrap gap-2 px-1">
            <Button size="sm" onClick={() => playFrom(shown, 0, false)}><Play className="size-4" />play all in order</Button>
            <Button size="sm" variant="outline" onClick={() => { setShuffle(true); playFrom(shown, Math.floor(Math.random() * shown.length), true); }}><Shuffle className="size-4" />shuffle</Button>
          </div>
        )}
        {lib.length === 0 && <p className="rounded-3xl border-1.5 border-dashed border-line bg-cream-card p-8 text-center text-[13.5px] font-semibold text-plum-muted">nothing saved yet. everything anyone downloads lands here and stays, for everyone.</p>}
        {shown.map((i, k) => (
          <div key={i.id} className={`flex items-center gap-3 rounded-3xl border-1.5 bg-cream-card p-3 ${cur?.id === i.id ? "border-frost" : "border-line"}`}>
            {list !== "all" && list !== "singles" && <span className="w-6 flex-none text-center font-mono text-[12px] text-plum-faint">{k + 1}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {i.thumbnail && <img src={i.thumbnail} alt="" referrerPolicy="no-referrer" className="aspect-video w-[96px] flex-none rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-extrabold">{i.title}</div>
              <div className="truncate text-[12px] font-semibold text-plum-muted">{[i.uploader, qlabel(i.kind, i.quality), mb(i.size), clock(i.duration), i.playlist && list === "all" && `from ${i.playlist}`, `saved by @${i.saved_by}`].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="flex flex-none gap-1.5">
              <Button size="icon" variant="soft" aria-label="play" onClick={() => playFrom(shown, k, false) }><Play className="size-4" /></Button>
              <Button size="icon" variant="soft" aria-label="save to your device" asChild><a href={`/api/yout?lib=${i.id}&file=1&dl=1`}><Download className="size-4" /></a></Button>
              {i.mine && <Confirm title="delete from the library?" body={i.title} action="delete" onConfirm={() => del(`/api/yout?lib=${i.id}`, () => { setQueue((qq) => qq.filter((x) => x.id !== i.id)); void refreshLib(); })}><Button size="icon" variant="ghost" aria-label="delete from library"><Trash2 className="size-4" /></Button></Confirm>}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
