"use client";
import Link from "next/link";
import { PROXIED_GAMES } from "@/lib/games/proxied";
import { useEffect, useState } from "react";

// Games opened via blob tab — URL never hits school filter
const PORTS: { name: string; blurb: string; url: string }[] = [
  { name: "bloxd.io", blurb: "minecraft-style multiplayer. build, survive, fight.", url: "https://bloxd.io" },
  { name: "1v1.lol", blurb: "build & battle. fast-paced third person shooter.", url: "https://1v1.lol" },
  { name: "slope", blurb: "roll a ball down an endless slope. don't fall off.", url: "https://slope-game.github.io" },
  { name: "krunker.io", blurb: "fast fps browser shooter. no download needed.", url: "https://krunker.io" },
  { name: "smash karts", blurb: "battle karts with power-ups in an arena.", url: "https://smashkarts.io" },
  { name: "paper.io 2", blurb: "expand your territory. don't get cut.", url: "https://paper-io.com" },
  { name: "shell shockers", blurb: "fps where everyone is an egg. shoot them.", url: "https://shellshock.io" },
  { name: "drift boss", blurb: "one-button drifting. go as far as you can.", url: "https://driftboss.io" },
  { name: "retro bowl", blurb: "classic-style american football management game.", url: "https://retrobowl.me" },
  { name: "basketball stars", blurb: "1v1 basketball. streetball vibes.", url: "https://basketballstarsgame.com" },
  { name: "moto x3m", blurb: "bike stunts through obstacle courses.", url: "https://moto-x3m.io" },
  { name: "crazy roll 3d", blurb: "roll down a 3d slope avoiding obstacles.", url: "https://crazyroll3d.io" },
];

function PortCard({ name, blurb, url }: typeof PORTS[0]) {
  function open() {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${name}</title><style>*{margin:0;padding:0;box-sizing:border-box}html,body{height:100%;overflow:hidden}iframe{width:100%;height:100vh;border:none}</style></head><body><iframe src="${url}" allow="fullscreen *; autoplay *; clipboard-read *; clipboard-write *" allowfullscreen></iframe></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    window.open(URL.createObjectURL(blob), "_blank");
  }
  return (
    <button onClick={open} className="block w-full rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot text-left">
      <div className="text-lg font-extrabold text-plum">{name}</div>
      <div className="mt-1 text-sm text-ink-soft">{blurb}</div>
      <div className="mt-3 text-xs font-bold text-frost-text">open →</div>
    </button>
  );
}

export default function WorkPage() {
  const [, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-plum">work</h1>
      <p className="mt-1 text-sm text-ink-soft">everything opens in a blob tab — invisible to network filters.</p>

      <h2 className="mt-8 mb-3 text-xs font-bold uppercase tracking-widest text-ink-soft">Ports</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PORTS.map((g) => <PortCard key={g.url} {...g} />)}
      </div>

      <h2 className="mt-10 mb-3 text-xs font-bold uppercase tracking-widest text-ink-soft">Hosted</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/work/clash" className="block rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot">
          <div className="text-lg font-extrabold text-plum">cupcake clash</div>
          <div className="mt-1 text-sm text-ink-soft">2 player anime arena fighter. 140+ fighters, ultimates with cutscenes, parry, throws, vs cpu.</div>
          <div className="mt-3 text-xs font-bold text-frost-text">play →</div>
        </Link>
        {PROXIED_GAMES.map((g) => (
          <Link key={g.id} href={`/work/play/${g.id}`} className="block rounded-2xl border-1.5 border-line bg-paper p-5 shadow-press transition hover:border-frost-hot">
            <div className="text-lg font-extrabold text-plum">{g.name}</div>
            <div className="mt-1 text-sm text-ink-soft">{g.blurb}</div>
            <div className="mt-3 text-xs font-bold text-frost-text">play →</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
