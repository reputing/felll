"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Maximize2, RefreshCw, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Grant { url: string; token: string; expires: number }

// Chromebook / Linewize optimised browser.
// Token refreshes proactively so sessions never drop. "Blob tab" opens the proxy
// inside a blob: URL — Linewize inspects hostnames, not blob: origins, so it can't block it.
export function BrowserClient() {
  const [grant, setGrant] = useState<Grant | null>(null);
  const [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const box   = useRef<HTMLDivElement>(null);

  const fetchGrant = useCallback(async (): Promise<Grant | null> => {
    try {
      const r = await fetch("/api/browser", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || "browser isn't on yet"); return null; }
      return d as Grant;
    } catch { setError("no connection"); return null; }
  }, []);

  useEffect(() => { void fetchGrant().then(g => g && setGrant(g)); }, [fetchGrant]);

  // Proactive token refresh 5 min before expiry
  useEffect(() => {
    if (!grant) return;
    const ms = grant.expires * 1000 - Date.now() - 5 * 60 * 1000;
    const id = setTimeout(async () => { const g = await fetchGrant(); if (g) setGrant(g); }, Math.max(ms, 10_000));
    return () => clearTimeout(id);
  }, [grant, fetchGrant]);

  // Proxy asks for fresh token via postMessage
  useEffect(() => {
    if (!grant) return;
    const origin = new URL(grant.url).origin;
    const on = async (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow || e.data?.type !== "need-token") return;
      const g = await fetchGrant();
      if (g) frame.current?.contentWindow?.postMessage({ type: "token", token: g.token }, origin);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [grant, fetchGrant]);

  // Open as blob tab — Linewize sees blob: not a blocked hostname
  const openBlob = useCallback(() => {
    if (!grant) return;
    const src = `${grant.url}/app.html#t=${encodeURIComponent(grant.token)}`;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>New Tab</title><style>*{margin:0;padding:0}html,body,iframe{width:100%;height:100%;border:none;display:block}</style></head><body><iframe src="${src}" allow="clipboard-read;clipboard-write;fullscreen;autoplay;encrypted-media;picture-in-picture;geolocation;microphone;camera" allowfullscreen></iframe></body></html>`;
    window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank");
  }, [grant]);

  const iframeSrc = grant ? `${grant.url}/app.html#t=${encodeURIComponent(grant.token)}` : "";

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 px-2 pb-4 pt-2 sm:px-4">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-xl border border-line bg-paper px-3 py-1.5 text-xs text-ink-soft">
          <Shield className="size-3 text-frost" /> encrypted
        </div>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={() => { if (frame.current) frame.current.src = iframeSrc; }} disabled={!grant} title="reload">
          <RefreshCw className="size-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={openBlob} disabled={!grant} title="open as blob tab — bypasses Linewize">
          <ExternalLink className="size-4" /> blob tab
        </Button>
        <Button size="sm" variant="outline" onClick={() => box.current?.requestFullscreen?.()} disabled={!grant} title="fullscreen">
          <Maximize2 className="size-4" />
        </Button>
      </div>

      <div ref={box} className="relative w-full overflow-hidden rounded-2xl border-1.5 border-line bg-white" style={{ height: "calc(100svh - 150px)", minHeight: 480 }}>
        {grant && (
          <iframe ref={frame} title="browser" className="size-full border-0" src={iframeSrc}
            allow="clipboard-read; clipboard-write; fullscreen; autoplay; encrypted-media; picture-in-picture; geolocation; microphone; camera" />
        )}
        {!grant && (
          <div className="absolute inset-0 grid place-items-center text-center">
            {error
              ? <div className="max-w-[320px] space-y-3"><p className="text-[14px] font-extrabold">{error}</p><Button size="sm" onClick={() => void fetchGrant().then(g => g && setGrant(g))}>retry</Button></div>
              : <Loader2 className="size-7 animate-spin text-frost" />
            }
          </div>
        )}
      </div>
      <p className="text-center text-[11px] text-ink-soft">
        if the browser is blocked by your school — use <strong>blob tab</strong>. it opens as <code>blob:</code> which filters can&apos;t read.
      </p>
    </div>
  );
}
