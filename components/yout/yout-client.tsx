"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Trash2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/store";

interface Info { url: string; title: string; uploader?: string; duration?: number; thumbnail?: string; heights: number[] }
interface Job { id: string; title: string; uploader?: string; duration?: number | null; thumbnail?: string | null; kind: "video" | "audio"; quality: string; status: "queued" | "downloading" | "done" | "error"; percent: number; error?: string; size?: number; filename?: string }

const clock = (s?: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "");
const mb = (n?: number) => (n ? (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.round(n / 1e6)} MB`) : "");

// Always read the body, even on a non-2xx: the server's `error` is the only explanation the member gets.
async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, init);
    const data = (await r.json().catch(() => ({}))) as T & { error?: string };
    return { ok: r.ok, data };
  } catch { return { ok: false, data: { error: "no connection." } as T & { error?: string } }; }
}

export function YoutClient() {
  const [link, setLink] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [kind, setKind] = useState<"video" | "audio">("video");
  const [quality, setQuality] = useState("720");
  const [busy, setBusy] = useState<"" | "fetch" | "start">("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const live = useRef(false);

  const refresh = useCallback(async () => {
    const { ok, data } = await api<{ jobs: Job[] }>("/api/yout");
    if (ok && data.jobs) { setJobs(data.jobs); live.current = data.jobs.some((j) => j.status === "queued" || j.status === "downloading"); }
  }, []);
  useEffect(() => { void refresh(); const t = setInterval(() => { if (live.current) void refresh(); }, 2000); return () => clearInterval(t); }, [refresh]);

  async function fetchInfo(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim()) return;
    setBusy("fetch"); setInfo(null);
    const { ok, data } = await api<Info>(`/api/yout?url=${encodeURIComponent(link.trim())}`);
    setBusy("");
    if (!ok) return toast(data.error || "couldn't read that link");
    setInfo(data);
  }

  async function start() {
    if (!info) return;
    setBusy("start");
    const { ok, data } = await api<{ job: Job }>("/api/yout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: info.url, kind, quality, title: info.title, uploader: info.uploader, duration: info.duration, thumbnail: info.thumbnail }) });
    setBusy("");
    if (!ok) return toast(data.error || "couldn't start that");
    setInfo(null); setLink(""); live.current = true; void refresh();
  }

  async function remove(id: string) {
    if (playing === id) setPlaying(null);
    const { ok, data } = await api(`/api/yout?id=${id}`, { method: "DELETE" });
    if (!ok) return toast(data.error || "couldn't delete that");
    void refresh();
  }

  const heights = info ? info.heights.filter((h) => h >= 360) : [];

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={fetchInfo} className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-4 sm:flex-row">
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtube.com/watch?v=…" aria-label="youtube link" inputMode="url" autoComplete="off" />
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
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={kind === "video" ? "default" : "outline"} onClick={() => setKind("video")}>video</Button>
              <Button size="sm" variant={kind === "audio" ? "default" : "outline"} onClick={() => setKind("audio")}>audio (mp3)</Button>
            </div>
            {kind === "video" && (
              <div className="flex flex-wrap gap-2">
                {["best", ...["1080", "720", "480", "360"].filter((q) => heights.some((h) => h >= Number(q)))].map((q) => (
                  <Button key={q} size="sm" variant={quality === q ? "soft" : "ghost"} onClick={() => setQuality(q)}>{q === "best" ? "best" : `${q}p`}</Button>
                ))}
              </div>
            )}
            <div><Button onClick={start} disabled={busy !== ""}>{busy === "start" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}download to cupcake</Button></div>
          </div>
        </div>
      )}

      <section aria-label="your downloads" className="flex flex-col gap-2">
        <div className="eyebrow px-1">on the server{jobs.length ? ` · ${jobs.length}` : ""}</div>
        {jobs.length === 0 && <p className="rounded-3xl border-1.5 border-dashed border-line bg-cream-card p-8 text-center text-[13.5px] font-semibold text-plum-muted">nothing here yet. downloads are kept for a day, then cleared.</p>}
        {jobs.map((j) => (
          <div key={j.id} className="flex flex-col gap-3 rounded-3xl border-1.5 border-line bg-cream-card p-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {j.thumbnail && <img src={j.thumbnail} alt="" referrerPolicy="no-referrer" className="aspect-video w-[96px] flex-none rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-extrabold">{j.title}</div>
                <div className="text-[12px] font-semibold text-plum-muted">
                  {j.status === "error" ? j.error : j.status === "done" ? [j.kind === "audio" ? "mp3" : j.quality === "best" ? "best" : `${j.quality}p`, mb(j.size), clock(j.duration)].filter(Boolean).join(" · ") : j.status === "queued" ? "waiting for a slot…" : `downloading ${j.percent}%`}
                </div>
                {(j.status === "queued" || j.status === "downloading") && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full bg-frost transition-[width]" style={{ width: `${Math.max(4, j.percent)}%` }} /></div>
                )}
              </div>
              <div className="flex flex-none gap-1.5">
                {j.status === "done" && (<>
                  <Button size="icon" variant="soft" aria-label="play" onClick={() => setPlaying(playing === j.id ? null : j.id)}><Play className="size-4" /></Button>
                  <Button size="icon" variant="soft" aria-label="save to your device" asChild><a href={`/api/yout?id=${j.id}&file=1&dl=1`}><Download className="size-4" /></a></Button>
                </>)}
                <Button size="icon" variant="ghost" aria-label="delete" onClick={() => remove(j.id)}><Trash2 className="size-4" /></Button>
              </div>
            </div>
            {playing === j.id && (j.kind === "audio"
              ? <audio controls autoPlay src={`/api/yout?id=${j.id}&file=1`} className="w-full" />
              : <video controls autoPlay playsInline src={`/api/yout?id=${j.id}&file=1`} className="aspect-video w-full rounded-2xl bg-black" />)}
          </div>
        ))}
      </section>
    </div>
  );
}
