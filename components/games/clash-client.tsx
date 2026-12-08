"use client";
import { useEffect, useRef } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// The game is plain canvas code (lib/games/clash): it draws a 320x180 picture that this component scales up with crisp pixels.
// Nothing is downloaded from anywhere else; the art is generated in the browser and the sound is synthesised.
export function ClashClient() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let handle: { destroy(): void } | null = null, gone = false;
    void import("@/lib/games/clash/engine").then(({ startClash }) => {
      if (gone || !canvas.current) return;
      handle = startClash(canvas.current);
    });
    return () => { gone = true; handle?.destroy(); };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-3 px-3 py-4">
      <div ref={box} className="group relative w-full bg-black" style={{ maxWidth: "min(100%, calc((100vh - 190px) * 16 / 9))", aspectRatio: "16 / 9" }}>
        <canvas ref={canvas} className="block h-full w-full" style={{ imageRendering: "pixelated" }} />
        <Button variant="soft" size="sm" className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}>
          <Maximize2 className="size-4" /> fullscreen
        </Button>
      </div>
      <p className="max-w-[900px] text-center text-xs text-ink-soft">
        two players on one keyboard: p1 uses wasd + f g h r t, p2 uses the arrow keys + , . / ; &apos; (all rebindable in settings). controllers work too. tap guard right as a hit lands to parry.
      </p>
      <p className="text-xs font-bold text-ink-soft">made by jah ♡</p>
    </div>
  );
}
