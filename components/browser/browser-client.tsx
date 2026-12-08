"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Grant { url: string; token: string; expires: number }

// The browser itself is a page on its own origin (proxy-browser/), shown in this frame. It runs entirely in this tab: pages are
// rewritten here and only the network requests go out through a relay, so there is no server-side browser to start or pay for.
// That page lives on a different origin on purpose, so a website opened inside it can never touch cupcake.gg's login or storage.
export function BrowserClient() {
  const [grant, setGrant] = useState<Grant | null>(null);
  const [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const fetchGrant = useCallback(async (): Promise<Grant | null> => {
    try {
      const r = await fetch("/api/browser", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || "couldn't start the browser"); return null; }
      return d as Grant;
    } catch { setError("no connection."); return null; }
  }, []);

  useEffect(() => { void fetchGrant().then((g) => g && setGrant(g)); }, [fetchGrant]);

  // The proxy asks for a fresh token before its current one runs out. Only its own origin is answered.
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

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 px-2 pb-4 pt-2 sm:px-4">
      <div ref={box} className="relative w-full overflow-hidden rounded-2xl border-1.5 border-line bg-white" style={{ height: "calc(100svh - 150px)", minHeight: 480 }}>
        {grant && (
          // The token goes in the fragment: it is never sent to a server and the proxy page wipes it from the address bar at once.
          <iframe ref={frame} title="browser" className="size-full border-0" src={`${grant.url}/app.html#t=${encodeURIComponent(grant.token)}`}
            allow="clipboard-read; clipboard-write; fullscreen; autoplay; encrypted-media; picture-in-picture; geolocation; microphone; camera" />
        )}
        {!grant && (
          <div className="absolute inset-0 grid place-items-center text-center">
            {error ? <div className="max-w-[320px] text-[14px] font-extrabold">{error}</div> : <Loader2 className="size-7 animate-spin text-frost" />}
          </div>
        )}
        <div className="absolute bottom-3 right-3 flex gap-1.5">
          {grant && <Button size="sm" variant="outline" className="bg-cream-card/90" onClick={() => window.open(`${grant.url}/app.html#t=${encodeURIComponent(grant.token)}`, "_blank", "noopener")} title="some browsers only run it in a tab of its own"><ExternalLink className="size-4" />own tab</Button>}
          <Button size="sm" variant="outline" className="bg-cream-card/90" onClick={() => box.current?.requestFullscreen?.()} aria-label="fullscreen"><Maximize2 className="size-4" /></Button>
        </div>
      </div>
    </div>
  );
}
