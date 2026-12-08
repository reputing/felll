"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Cookie, Code2, Crosshair, Terminal, Maximize2, Power, Loader2, Download, Trash2, Upload, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/store";

interface Status { on?: boolean; state?: string; error?: string; cookies?: { held: number; injected: number; failed: number; browser: boolean } | null; vault?: { count: number; sites: number; at: number } | null }

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, init);
    return { ok: r.ok, data: (await r.json().catch(() => ({}))) as T & { error?: string } };
  } catch { return { ok: false, data: { error: "no connection." } as T & { error?: string } }; }
}

// ---- keys for the toolbar: sent into the stream as the keyboard events the stream's own client already listens for ---------------
const KEYS: Record<string, { key: string; code: string; keyCode: number }> = {
  F12: { key: "F12", code: "F12", keyCode: 123 }, C: { key: "C", code: "KeyC", keyCode: 67 }, J: { key: "J", code: "KeyJ", keyCode: 74 }, L: { key: "l", code: "KeyL", keyCode: 76 },
  Control: { key: "Control", code: "ControlLeft", keyCode: 17 }, Shift: { key: "Shift", code: "ShiftLeft", keyCode: 16 },
};
async function press(frame: HTMLIFrameElement | null, main: keyof typeof KEYS, mods: ("Control" | "Shift")[] = []) {
  const w = frame?.contentWindow, d = frame?.contentDocument;
  if (!w || !d) return;
  w.focus();
  const target = d.activeElement ?? d.body;
  const flags = { ctrlKey: mods.includes("Control"), shiftKey: mods.includes("Shift") };
  const fire = (type: "keydown" | "keyup", k: (typeof KEYS)[string], extra = {}) => target.dispatchEvent(new (w as unknown as typeof window).KeyboardEvent(type, { key: k.key, code: k.code, keyCode: k.keyCode, which: k.keyCode, bubbles: true, cancelable: true, ...flags, ...extra }));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const m of mods) { fire("keydown", KEYS[m]); await wait(25); }
  fire("keydown", KEYS[main]); await wait(80); fire("keyup", KEYS[main]);
  for (const m of [...mods].reverse()) { await wait(25); fire("keyup", KEYS[m], { ctrlKey: false, shiftKey: false }); }
}

// ---- reading a cookie export the member already has (cookies.txt from a "get cookies.txt" extension, or Cookie-Editor JSON) -----
function parseCookies(text: string): unknown[] {
  const t = text.trim();
  if (t.startsWith("[") || t.startsWith("{")) { const j = JSON.parse(t); return Array.isArray(j) ? j : j.cookies ?? []; }
  const out: unknown[] = [];
  for (const raw of t.split(/\r?\n/)) {
    let line = raw.trim(), httpOnly = false;
    if (line.startsWith("#HttpOnly_")) { httpOnly = true; line = line.slice(10); }
    else if (!line || line.startsWith("#")) continue;
    const f = line.split("\t");
    if (f.length < 7) continue;
    const exp = Number(f[4]);
    out.push({ domain: f[0], hostOnly: f[1] !== "TRUE", path: f[2], secure: f[3] === "TRUE", expirationDate: exp > 0 ? exp : undefined, session: !(exp > 0), name: f[5], value: f.slice(6).join("\t"), httpOnly });
  }
  return out;
}

const ago = (t: number) => { const s = Math.max(0, Math.floor(Date.now() / 1000 - t)); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} days ago`; };

export function BrowserClient() {
  const [st, setSt] = useState<Status>({});
  const [ready, setReady] = useState(false);       // the container answers, so the stream can be opened
  const [shown, setShown] = useState(false);       // the stream has drawn
  const [panel, setPanel] = useState(false);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const poll = useCallback(async () => {
    const { data } = await api<Status>("/api/browser");
    setSt(data);
    if (data.cookies) setReady(true);
    return data;
  }, []);

  // Wake it the moment the page opens (the container starts while the page is still drawing), then watch until it answers.
  useEffect(() => {
    let alive = true;
    void api("/api/browser?op=wake", { method: "POST" });
    const tick = async () => { if (!alive) return; await poll(); if (alive) setTimeout(tick, document.hidden ? 8000 : 1500); };
    void tick();
    return () => { alive = false; };
  }, [poll]);

  async function restart() {
    setBusy(true); setReady(false); setShown(false);
    await api("/api/browser?op=stop", { method: "POST" });
    await api("/api/browser?op=wake", { method: "POST" });
    setBusy(false); void poll();
  }
  async function forget() {
    const { ok, data } = await api("/api/browser", { method: "DELETE" });
    toast(ok ? "synced cookies forgotten" : data.error || "couldn't do that"); void poll();
  }
  async function upload(f: File | undefined) {
    if (!f) return;
    let list: unknown[];
    try { list = parseCookies(await f.text()); } catch { return toast("couldn't read that file"); }
    if (!list.length) return toast("no cookies found in that file");
    const { ok, data } = await api<{ count: number; sites: number }>("/api/browser?op=cookies", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(list) });
    toast(ok ? `synced ${data.count} cookies from ${data.sites} sites` : data.error || "couldn't sync those"); void poll();
    if (file.current) file.current.value = "";
  }

  const src = "/browser-stream/index.html?autoconnect=1&resize=remote&reconnect=1&path=browser-stream/websockify&show_dot=0";
  const label = !st.on && st.on !== undefined ? "the browser isn't switched on yet" : st.error ? st.error : !ready ? (st.state === "running" || st.state === "healthy" ? "starting chrome…" : "waking your browser…") : !shown ? "connecting…" : st.cookies?.browser ? "ready" : "starting chrome…";
  const vault = st.vault;

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-2 px-2 pb-4 pt-2 sm:px-4">
      <div ref={box} className="flex flex-col gap-2 bg-[var(--bg,transparent)]">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border-1.5 border-line bg-cream-card p-1.5">
          <span className="flex items-center gap-2 px-2.5 text-[12.5px] font-extrabold"><span className={`size-2 rounded-full ${shown ? "bg-emerald-400" : "animate-pulse bg-amber-400"}`} />{label}</span>
          <span className="mx-1 hidden h-5 w-px bg-line-soft sm:block" />
          <Button size="sm" variant="soft" disabled={!shown} onClick={() => press(frame.current, "F12")} title="open Chrome's DevTools (F12)"><Code2 className="size-4" />devtools</Button>
          <Button size="sm" variant="soft" disabled={!shown} onClick={() => press(frame.current, "C", ["Control", "Shift"])} title="pick an element on the page (Ctrl+Shift+C)"><Crosshair className="size-4" />inspect</Button>
          <Button size="sm" variant="soft" disabled={!shown} onClick={() => press(frame.current, "J", ["Control", "Shift"])} title="DevTools console (Ctrl+Shift+J)"><Terminal className="size-4" />console</Button>
          <Button size="sm" variant="ghost" disabled={!shown} onClick={() => press(frame.current, "L", ["Control"])} title="jump to the address bar (Ctrl+L)">address bar</Button>
          <span className="flex-1" />
          <Button size="sm" variant={panel ? "default" : "outline"} onClick={() => setPanel(!panel)}><Cookie className="size-4" />{vault ? `${vault.count} cookies` : "sync cookies"}</Button>
          <Button size="sm" variant="outline" onClick={() => box.current?.requestFullscreen?.()} aria-label="fullscreen"><Maximize2 className="size-4" /></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={restart} title="close this browser and start a fresh one"><Power className="size-4" />restart</Button>
        </div>

        {panel && (
          <div className="grid gap-4 rounded-2xl border-1.5 border-line bg-cream-card p-4 text-[13px] font-semibold md:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[14px] font-extrabold"><ShieldCheck className="size-4 text-frost-hot" />be signed in everywhere you already are</div>
              <p className="text-plum-muted">a website can&apos;t read your other logins, so a small extension sends your browser&apos;s cookies here. this browser then opens already signed in to the same things.</p>
              <ol className="list-decimal space-y-1 pl-5 text-plum-muted">
                <li><a className="font-extrabold text-frost-text underline" href="/cupcake-cookie-sync.zip" download>download the extension</a> and unzip it</li>
                <li>open <code className="rounded bg-cream-tint px-1">chrome://extensions</code>, turn on developer mode, press <b>load unpacked</b> and pick the folder</li>
                <li>that&apos;s it. it syncs by itself when you install it, when you sign in somewhere, and every 15 minutes. sign in to cupcake.gg in that browser once so it can send</li>
              </ol>
              <p className="text-[12px] text-plum-muted">your cookies are stored encrypted, only this account can use them, and the browser only ever has them in its own memory and disk. delete them any time.</p>
            </div>
            <div className="flex flex-col gap-2 rounded-xl bg-paper p-3">
              <div className="text-[12px] font-extrabold uppercase tracking-[.1em] text-plum-muted">right now</div>
              <div>{vault ? <>{vault.count} cookies from {vault.sites} sites, synced {ago(vault.at)}</> : "nothing synced yet"}</div>
              <div className="text-plum-muted">{st.cookies ? `this browser holds ${st.cookies.held}${st.cookies.failed ? `, ${st.cookies.failed} couldn't be set` : ""}` : "the browser isn't running"}</div>
              <div className="mt-1 flex flex-wrap gap-2">
                <input ref={file} type="file" accept=".txt,.json,text/plain,application/json" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                <Button size="sm" variant="outline" onClick={() => file.current?.click()}><Upload className="size-4" />import cookies.txt / json</Button>
                {vault && <Button size="sm" variant="ghost" onClick={forget}><Trash2 className="size-4" />forget my cookies</Button>}
              </div>
              <a href="/cupcake-cookie-sync.zip" download className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-frost-text"><Download className="size-3.5" />extension (.zip)</a>
            </div>
          </div>
        )}

        <div className="relative w-full overflow-hidden rounded-2xl border-1.5 border-line bg-black" style={{ height: "calc(100svh - 200px)", minHeight: 480 }}>
          {ready && <iframe ref={frame} src={src} title="browser" allow="clipboard-read; clipboard-write; fullscreen; autoplay" className="size-full border-0" onLoad={() => { setTimeout(() => { setShown(true); frame.current?.contentWindow?.focus(); }, 900); }} />}
          {!shown && (
            <div className="absolute inset-0 grid place-items-center bg-black/90 text-center text-white">
              <div className="flex flex-col items-center gap-3"><Loader2 className="size-7 animate-spin text-frost" /><div className="text-[14px] font-extrabold">{label}</div>
                {!ready && <div className="max-w-[320px] text-[12px] font-semibold text-white/60">your own private browser is starting. it stays warm for a while after you leave, so coming back is instant.</div>}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
