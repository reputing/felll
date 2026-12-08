"use client";
import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// A proxied game runs in a sandboxed frame: it can't see cupcake.gg's cookies or storage. It gets a stand-in localStorage that
// starts from the save kept here (passed in the frame's name) and posts every change back, so games still remember their progress.
export function FrameClient({ id, src, name, controls, license, source }: { id: string; src: string; name: string; controls: string; license: string; source: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [seed] = useState(() => { try { return "cupcake-ls:" + (localStorage.getItem("cupcake.save." + id) || "{}"); } catch { return "cupcake-ls:{}"; } });

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "cupcake-ls" || typeof e.data.data !== "object") return;
      try { const s = JSON.stringify(e.data.data); if (s.length < 1_000_000) localStorage.setItem("cupcake.save." + id, s); } catch { /* storage full or blocked */ }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [id]);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-3 px-3 py-4">
      <div ref={box} className="group relative w-full bg-black" style={{ maxWidth: "min(100%, calc((100vh - 190px) * 16 / 9))", aspectRatio: "16 / 9" }}>
        <iframe ref={frame} title={name} src={src} name={seed} className="block h-full w-full border-0 bg-white" sandbox="allow-scripts allow-pointer-lock allow-forms allow-popups" allow="fullscreen; autoplay; gamepad" />
        <Button variant="soft" size="sm" className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}>
          <Maximize2 className="size-4" /> fullscreen
        </Button>
      </div>
      <p className="text-xs text-ink-soft">{controls} · open source ({license}) · <span className="font-semibold">{source}</span></p>
    </div>
  );
}
