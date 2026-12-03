"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Play, ListVideo, Shuffle, Repeat, Repeat1, SkipBack, SkipForward, ChevronUp, ChevronDown, ArrowLeft, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/ui/confirm";

export interface Item { id: string; vid: string; title: string; uploader: string; playlist: string; duration: number | null; thumbnail: string | null; kind: "video" | "audio"; quality: string; size: number; created_at: number; saved_by: string; mine: boolean; position: number | null }

const clock = (s?: number | null) => {
  if (!s) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
const qlabel = (i: Item) => (i.kind === "audio" ? "mp3" : i.quality === "best" ? "best" : `${i.quality}p`);
const ago = (t: number) => { const d = Math.max(1, Math.floor((Date.now() / 1000 - t) / 86400)); return d < 1 ? "today" : d === 1 ? "today" : d < 30 ? `${d} days ago` : `${Math.floor(d / 30)} mo ago`; };

// Where you stopped in each video, kept on this device only. { id: [seconds, duration] }
const PROG = "yout-progress";
function readProg(): Record<string, [number, number]> { try { return JSON.parse(localStorage.getItem(PROG) || "{}"); } catch { return {}; } }
function writeProg(p: Record<string, [number, number]>) { try { localStorage.setItem(PROG, JSON.stringify(p)); } catch { /* private mode */ } }
const orderKey = (name: string) => `yout-order:${name}`;

function Card({ i, prog, onPlay, wide }: { i: Item; prog?: [number, number]; onPlay: () => void; wide?: boolean }) {
  const pct = prog && prog[1] ? Math.min(100, Math.round((prog[0] / prog[1]) * 100)) : 0;
  return (
    <button type="button" onClick={onPlay} className={`group flex min-w-0 flex-col gap-2 text-left ${wide ? "w-[250px] flex-none" : ""}`}>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border-1.5 border-line bg-cream-tint">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {i.thumbnail && <img src={i.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />}
        {i.duration ? <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">{clock(i.duration)}</span> : null}
        {i.kind === "audio" && <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10.5px] font-extrabold text-white">mp3</span>}
        {pct > 0 && pct < 96 && <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40"><div className="h-full bg-frost" style={{ width: `${pct}%` }} /></div>}
      </div>
      <div className="min-w-0 px-0.5">
        <div className="line-clamp-2 text-[13.5px] font-extrabold leading-snug">{i.title}</div>
        <div className="mt-0.5 truncate text-[12px] font-semibold text-plum-muted">{[i.uploader, ago(i.created_at)].filter(Boolean).join(" · ")}</div>
      </div>
    </button>
  );
}

export function Library({ lib, onDelete }: { lib: Item[]; onDelete: (i: Item) => Promise<void> }) {
  const [queue, setQueue] = useState<Item[]>([]);
  const [idx, setIdx] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [autoplay, setAutoplay] = useState(true);
  const [chip, setChip] = useState<string>("all"); // all | singles | pl:<name> | by:<uploader>
  const [q, setQ] = useState("");
  const [prog, setProg] = useState<Record<string, [number, number]>>({});
  const lastSave = useRef(0);
  useEffect(() => { setProg(readProg()); }, []);

  const cur = idx >= 0 ? queue[idx] : null;
  const byId = useMemo(() => new Map(lib.map((i) => [i.id, i])), [lib]);

  // If something in the queue was deleted (by anyone), drop it.
  useEffect(() => { if (queue.some((x) => !byId.has(x.id))) { const cid = cur?.id; const qq = queue.filter((x) => byId.has(x.id)); setQueue(qq); setIdx(cid ? qq.findIndex((x) => x.id === cid) : -1); } }, [byId]); // eslint-disable-line react-hooks/exhaustive-deps

  const playlists = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of lib) if (i.playlist) m.set(i.playlist, [...(m.get(i.playlist) ?? []), i]);
    return [...m.entries()].map(([name, items]) => {
      let saved: string[] = [];
      try { saved = JSON.parse(localStorage.getItem(orderKey(name)) || "[]"); } catch { /* none */ }
      const at = (i: Item) => { const k = saved.indexOf(i.id); return k >= 0 ? k : 1e6 + (i.position ?? 1e5) + i.created_at / 1e12; };
      return { name, items: [...items].sort((a, b) => at(a) - at(b)) };
    }).sort((a, b) => b.items[0].created_at - a.items[0].created_at);
  }, [lib, queue]); // eslint-disable-line react-hooks/exhaustive-deps
  const uploaders = useMemo(() => [...new Set(lib.map((i) => i.uploader).filter(Boolean))].sort(), [lib]);

  function playFrom(items: Item[], at: number, shuf = false) {
    let qq = items, i = at;
    if (shuf) { const f = items[at]; qq = f ? [f, ...items.filter((_, k) => k !== at).sort(() => Math.random() - 0.5)] : items; i = 0; }
    setShuffle(shuf); setQueue(qq); setIdx(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  // Watching something from a playlist queues the playlist from that video on, like youtube. Anything else queues what is
  // recommended after it.
  function open(i: Item) {
    const pl = i.playlist ? playlists.find((p) => p.name === i.playlist)?.items : null;
    if (pl && pl.length > 1) return playFrom(pl, pl.findIndex((x) => x.id === i.id));
    playFrom([i, ...recommend(i, [i.id]).slice(0, 10)], 0);
  }
  function step(d: 1 | -1, ended = false) {
    if (!queue.length) return;
    if (ended && repeat === "one") { const el = document.getElementById("yout-player") as HTMLMediaElement | null; if (el) { el.currentTime = 0; void el.play(); } return; }
    if (ended && !autoplay) return;
    const n = idx + d;
    if (n >= 0 && n < queue.length) setIdx(n);
    else if (repeat === "all") setIdx(d === 1 ? 0 : queue.length - 1);
  }
  function move(k: number, d: -1 | 1) {
    const j = k + d;
    if (j < 0 || j >= queue.length) return;
    const qq = [...queue]; [qq[k], qq[j]] = [qq[j], qq[k]];
    setQueue(qq); setIdx(idx === k ? j : idx === j ? k : idx);
    const name = qq[0]?.playlist;
    if (name && !shuffle && qq.every((x) => x.playlist === name)) { try { localStorage.setItem(orderKey(name), JSON.stringify(qq.map((x) => x.id))); } catch { /* private mode */ } }
  }
  function toggleShuffle() {
    if (!cur) return;
    if (shuffle) { const base = (cur.playlist ? playlists.find((p) => p.name === cur.playlist)?.items : null) ?? queue; playFrom(base, Math.max(0, base.findIndex((x) => x.id === cur.id))); }
    else playFrom(queue, idx, true);
  }

  // Recommended: what shares a playlist or an uploader with what you're watching, newest first, and what you haven't
  // finished ranks above what you have. No server involved; it's all the library you can already see.
  function recommend(from: Item, skip: string[]): Item[] {
    const done = (i: Item) => { const p = prog[i.id]; return !!p && p[1] > 0 && p[0] / p[1] > 0.95; };
    return lib.filter((i) => !skip.includes(i.id))
      .map((i) => ({ i, s: (from.playlist && i.playlist === from.playlist ? 6 : 0) + (from.uploader && i.uploader === from.uploader ? 4 : 0) + (done(i) ? -3 : 0) + i.created_at / 1e11 }))
      .sort((a, b) => b.s - a.s).map((x) => x.i);
  }

  function saveProg(t: number, d: number, finished = false) {
    if (!cur || !d) return;
    const p = { ...readProg() };
    if (finished) delete p[cur.id]; else p[cur.id] = [t, d];
    writeProg(p);
    if (finished || Date.now() - lastSave.current > 8000) { lastSave.current = Date.now(); setProg(p); }
  }

  // ---- watch page -------------------------------------------------------------------------------------------------
  if (cur) {
    const inQueue = new Set(queue.map((x) => x.id));
    const recs = recommend(cur, [...inQueue]).slice(0, 12);
    const src = `/api/yout?lib=${cur.id}&file=1`;
    const resume = prog[cur.id];
    const seek = (el: HTMLMediaElement) => { if (resume && resume[0] > 5 && resume[0] < (el.duration || resume[1]) - 10) el.currentTime = resume[0]; };
    const events = {
      onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => seek(e.currentTarget),
      onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => saveProg(e.currentTarget.currentTime, e.currentTarget.duration),
      onEnded: () => { saveProg(0, 1, true); step(1, true); },
    };
    return (
      <div className="flex flex-col gap-4">
        <div><Button variant="ghost" size="sm" onClick={() => { setIdx(-1); setQueue([]); }}><ArrowLeft className="size-4" />back to library</Button></div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-3">
            {cur.kind === "audio"
              ? <div className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-4">{/* eslint-disable-next-line @next/next/no-img-element */}{cur.thumbnail && <img src={cur.thumbnail} alt="" referrerPolicy="no-referrer" className="aspect-video w-full rounded-2xl object-cover" />}<audio id="yout-player" key={cur.id} controls autoPlay src={src} {...events} className="w-full" /></div>
              : <video id="yout-player" key={cur.id} controls autoPlay playsInline src={src} {...events} className="aspect-video w-full rounded-3xl border-1.5 border-line bg-black" />}
            <div className="px-1">
              <h2 className="text-[20px] font-extrabold leading-snug tracking-[-0.4px]">{cur.title}</h2>
              <div className="mt-1 text-[13px] font-semibold text-plum-muted">{[cur.uploader, `${qlabel(cur)} · ${mb(cur.size)}`, `saved by @${cur.saved_by} ${ago(cur.created_at)}`].filter(Boolean).join(" · ")}</div>
              {cur.playlist && <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-cream-blush px-3 py-1 text-[12px] font-extrabold text-frost-deep"><ListVideo className="size-3.5" />{cur.playlist}</div>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="soft" onClick={() => step(-1)} aria-label="previous"><SkipBack className="size-4" />prev</Button>
              <Button size="sm" variant="soft" onClick={() => step(1)} aria-label="next"><SkipForward className="size-4" />next</Button>
              <Button size="sm" variant={shuffle ? "default" : "outline"} aria-pressed={shuffle} onClick={toggleShuffle}><Shuffle className="size-4" />shuffle</Button>
              <Button size="sm" variant={repeat !== "off" ? "default" : "outline"} onClick={() => setRepeat(repeat === "off" ? "all" : repeat === "all" ? "one" : "off")}>{repeat === "one" ? <Repeat1 className="size-4" /> : <Repeat className="size-4" />}{repeat === "off" ? "repeat off" : repeat === "all" ? "repeat all" : "repeat one"}</Button>
              <Button size="sm" variant={autoplay ? "default" : "outline"} aria-pressed={autoplay} onClick={() => setAutoplay(!autoplay)}>autoplay {autoplay ? "on" : "off"}</Button>
              <Button size="sm" variant="outline" asChild><a href={`${src}&dl=1`}><Download className="size-4" />save to device</a></Button>
              {cur.mine && <Confirm title="delete from the library?" body={cur.title} action="delete" onConfirm={() => onDelete(cur)}><Button size="sm" variant="ghost"><Trash2 className="size-4" />delete</Button></Confirm>}
            </div>
          </div>

          <aside className="flex min-w-0 flex-col gap-4">
            <div className="flex max-h-[440px] flex-col gap-1 overflow-y-auto rounded-3xl border-1.5 border-line bg-cream-card p-2">
              <div className="eyebrow px-2 py-1.5">{cur.playlist && !shuffle ? cur.playlist : "up next"} · {idx + 1}/{queue.length}</div>
              {queue.map((x, k) => (
                <div key={x.id} className={`flex items-center gap-1 rounded-2xl p-1 ${k === idx ? "bg-cream-blush" : "hover:bg-cream-tint"}`}>
                  <button type="button" onClick={() => setIdx(k)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                    <span className="w-5 flex-none text-center font-mono text-[11px] text-plum-faint">{k === idx ? "▶" : k + 1}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {x.thumbnail && <img src={x.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-video w-[64px] flex-none rounded-lg object-cover" />}
                    <span className="line-clamp-2 text-[12.5px] font-bold leading-snug">{x.title}</span>
                  </button>
                  <Button size="icon" variant="ghost" aria-label="move up" disabled={k === 0} onClick={() => move(k, -1)} className="size-8"><ChevronUp className="size-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="move down" disabled={k === queue.length - 1} onClick={() => move(k, 1)} className="size-8"><ChevronDown className="size-4" /></Button>
                </div>
              ))}
            </div>
            {recs.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="eyebrow px-1">recommended</div>
                {recs.map((i) => (
                  <button key={i.id} type="button" onClick={() => open(i)} className="group flex gap-2.5 text-left">
                    <div className="relative aspect-video w-[148px] flex-none overflow-hidden rounded-xl border-1.5 border-line bg-cream-tint">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {i.thumbnail && <img src={i.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.05]" />}
                      {i.duration ? <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 font-mono text-[10.5px] font-bold text-white">{clock(i.duration)}</span> : null}
                    </div>
                    <div className="min-w-0"><div className="line-clamp-2 text-[13px] font-extrabold leading-snug">{i.title}</div><div className="mt-0.5 truncate text-[11.5px] font-semibold text-plum-muted">{[i.uploader, i.playlist].filter(Boolean).join(" · ")}</div></div>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  // ---- home -------------------------------------------------------------------------------------------------------
  const t = q.trim().toLowerCase();
  const matches = (i: Item) => !t || `${i.title} ${i.uploader} ${i.playlist}`.toLowerCase().includes(t);
  const inChip = (i: Item) => chip === "all" || (chip === "singles" ? !i.playlist : chip.startsWith("pl:") ? i.playlist === chip.slice(3) : i.uploader === chip.slice(3));
  const grid = lib.filter((i) => matches(i) && inChip(i));
  const continuing = lib.filter((i) => { const p = prog[i.id]; return p && p[1] > 0 && p[0] > 5 && p[0] / p[1] < 0.95; }).sort((a, b) => (prog[b.id]?.[0] ?? 0) - (prog[a.id]?.[0] ?? 0)).slice(0, 12);
  const fresh = [...lib].slice(0, 12); // lib arrives newest first
  const plChip = chip.startsWith("pl:") ? playlists.find((p) => p.name === chip.slice(3)) : null;
  const browsing = t || chip !== "all";

  if (lib.length === 0) return <p className="rounded-3xl border-1.5 border-dashed border-line bg-cream-card p-10 text-center text-[13.5px] font-semibold text-plum-muted">nothing saved yet. everything anyone downloads lands here and stays, for everyone.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-plum-faint" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`search ${lib.length} videos`} aria-label="search library" className="pl-10" /></div>
        <span className="text-[12.5px] font-semibold text-plum-muted">{lib.length} videos · {mb(lib.reduce((n, i) => n + i.size, 0))}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[["all", "everything"], ...playlists.map((p) => [`pl:${p.name}`, p.name]), ...uploaders.map((u) => [`by:${u}`, u]), ["singles", "singles"]].map(([id, label]) => (
          <Button key={id} size="sm" variant={chip === id ? "default" : "outline"} onClick={() => setChip(id)}>{id.startsWith("pl:") && <ListVideo className="size-3.5" />}{label}</Button>
        ))}
      </div>

      {!browsing && continuing.length > 0 && (
        <section className="flex flex-col gap-2.5"><div className="eyebrow px-1">continue watching</div>
          <div className="flex gap-4 overflow-x-auto pb-2">{continuing.map((i) => <Card key={i.id} i={i} wide prog={prog[i.id]} onPlay={() => open(i)} />)}</div></section>
      )}
      {!browsing && playlists.length > 0 && (
        <section className="flex flex-col gap-2.5"><div className="eyebrow px-1">playlists</div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {playlists.map((p) => (
              <button key={p.name} type="button" onClick={() => setChip(`pl:${p.name}`)} className="group flex w-[250px] flex-none flex-col gap-2 text-left">
                <div className="relative aspect-video overflow-hidden rounded-2xl border-1.5 border-line bg-cream-tint">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.items[0].thumbnail && <img src={p.items[0].thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />}
                  <span className="absolute inset-y-0 right-0 flex w-[34%] flex-col items-center justify-center gap-1 bg-black/70 text-white"><ListVideo className="size-5" /><span className="text-[13px] font-extrabold">{p.items.length}</span></span>
                </div>
                <div className="min-w-0 px-0.5"><div className="truncate text-[13.5px] font-extrabold">{p.name}</div><div className="text-[12px] font-semibold text-plum-muted">{clock(p.items.reduce((n, i) => n + (i.duration ?? 0), 0))} total</div></div>
              </button>
            ))}
          </div></section>
      )}
      {!browsing && (
        <section className="flex flex-col gap-2.5"><div className="eyebrow px-1">recently added</div>
          <div className="flex gap-4 overflow-x-auto pb-2">{fresh.map((i) => <Card key={i.id} i={i} wide prog={prog[i.id]} onPlay={() => open(i)} />)}</div></section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="eyebrow">{browsing ? `${grid.length} result${grid.length === 1 ? "" : "s"}` : "all videos"}</div>
          {plChip && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => playFrom(plChip.items, 0)}><Play className="size-4" />play all in order</Button>
              <Button size="sm" variant="outline" onClick={() => playFrom(plChip.items, Math.floor(Math.random() * plChip.items.length), true)}><Shuffle className="size-4" />shuffle</Button>
            </div>
          )}
        </div>
        {grid.length === 0 ? <p className="rounded-3xl border-1.5 border-dashed border-line bg-cream-card p-8 text-center text-[13.5px] font-semibold text-plum-muted">nothing matches.</p> : (
          <div className="grid grid-cols-1 gap-x-4 gap-y-6 min-[520px]:grid-cols-2 lg:grid-cols-3">
            {(plChip ? plChip.items.filter(matches) : grid).map((i, k) => (
              <div key={i.id} className="relative">
                {plChip && <span className="absolute left-2 top-2 z-10 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">{k + 1}</span>}
                <Card i={i} prog={prog[i.id]} onPlay={() => open(i)} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
