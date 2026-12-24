"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CakeSlice, ChevronLeft, ChevronRight, List, Play } from "lucide-react";
import { Countdown, LocalTime } from "@/components/countdown";
import { f, flavourOf, rng } from "@/components/bake/shapes";
import { cn } from "@/lib/utils";

// The episodes as a cake, one slice each. Slices you've watched have been eaten (crumbs stay behind), the next one is pulled
// out with a cherry on it, and slices that haven't aired yet are still only an outline. Long shows come as several cakes.

export interface CakeEpisode { t?: string; d?: string | null; k?: "filler" | "mixed" | "anime" | null; r?: boolean; v?: string; s?: number }
interface Props {
  animeId: number; film: boolean; total: number; progress: number; current: number; airedThrough: number;
  drops: Record<number, number>; info: Record<number, CakeEpisode>; list: React.ReactNode; upcoming?: React.ReactNode;
}

// A low cake for wide screens; on phones it's seen more from above, so slices and numbers stay big enough to tap.
const WIDE = { W: 800, H: 486, CX: 400, CY: 186, RX: 292, RY: 146, DEPTH: 88, lip: 60, num: 33, numMany: 29, rose: 1 };
const TALL = { W: 800, H: 588, CX: 400, CY: 234, RX: 332, RY: 204, DEPTH: 96, lip: 46, num: 46, numMany: 41, rose: 1.34 };
type Shape = typeof WIDE;
const FILLER = { filler: ["#ff4d5e", "filler"], mixed: ["#f7a521", "mixed canon and filler"], anime: ["#2fb4ee", "anime canon"] } as const;
const KEY = "cupcake:episodes-view";

type Pt = [number, number];
const p = ([x, y]: Pt) => `${x} ${y}`;

function geometry({ CX, CY, RX, RY, DEPTH }: Shape) {
  const at = (a: number, r = 1, dy = 0): Pt => [f(CX + RX * r * Math.cos(a)), f(CY + RY * r * Math.sin(a) + dy)];
  return {
    at,
    /** The top of a slice from angle a0 to a1 (a whole cake when it's the only one). */
    wedge(a0: number, a1: number) {
      if (a1 - a0 > Math.PI * 1.999) return `M${p(at(0))}A${RX} ${RY} 0 1 1 ${p(at(Math.PI))}A${RX} ${RY} 0 1 1 ${p(at(0))}Z`;
      return `M${CX} ${CY}L${p(at(a0))}A${RX} ${RY} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(at(a1))}Z`;
    },
    /** A strip around the outside, between two heights. */
    band: (lo: number, hi: number, y0: number, y1: number) =>
      `M${p(at(lo, 1, y0))}A${RX} ${RY} 0 ${hi - lo > Math.PI ? 1 : 0} 1 ${p(at(hi, 1, y0))}L${p(at(hi, 1, y1))}A${RX} ${RY} 0 ${hi - lo > Math.PI ? 1 : 0} 0 ${p(at(lo, 1, y1))}Z`,
    /** A cut face: sponge with two layers of filling, under a skin of frosting. */
    face(a: number, frost: string) {
      const P = at(a);
      const quad = (y0: number, y1: number) => `M${CX} ${CY + y0}L${P[0]} ${P[1] + y0}L${P[0]} ${P[1] + y1}L${CX} ${CY + y1}Z`;
      return (
        <g>
          <path d={quad(0, DEPTH)} fill="#f2c27c" />
          <path d={quad(DEPTH * 0.32, DEPTH * 0.45)} fill="#fff3df" />
          <path d={quad(DEPTH * 0.66, DEPTH * 0.77)} fill="#ff9dbd" />
          <path d={quad(0, DEPTH * 0.12)} fill={frost} />
          <path d={quad(DEPTH * 0.9, DEPTH)} fill="#c98d45" />
          <path d={quad(0, DEPTH)} fill="#000" opacity=".12" />
        </g>
      );
    },
  };
}

/** The parts of a slice's outer edge that face us (the front half of the cake). */
function frontArcs(a0: number, a1: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = -1; k <= 1; k++) {
    const lo = Math.max(a0, k * Math.PI * 2), hi = Math.min(a1, Math.PI + k * Math.PI * 2);
    if (hi - lo > 0.01) out.push([lo, hi]);
  }
  return out;
}
export function EpisodeCake({ animeId, film, total, progress, current, airedThrough, drops, info, list, upcoming }: Props) {
  const router = useRouter();
  const size = total <= 14 ? Math.max(1, total) : 12;
  const cakes = Math.max(1, Math.ceil(total / size));
  const now = Math.min(Math.max(1, current), Math.max(1, total));
  const [cake, setCake] = useState(() => Math.floor((now - 1) / size));
  const [picked, setPicked] = useState(now);
  const [view, setView] = useState<"cake" | "list">("cake");
  const [touch, setTouch] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { try { if (localStorage.getItem(KEY) === "list") setView("list"); } catch { /* storage off */ } }, []);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 640px)");
    const set = () => setNarrow(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  const shape = narrow ? TALL : WIDE;
  const { W, H, CX, CY, RX, RY, DEPTH, lip } = shape;
  const { at, wedge, band, face } = geometry(shape);
  const show = (v: "cake" | "list") => { setView(v); try { localStorage.setItem(KEY, v); } catch { /* */ } };

  const first = cake * size + 1;
  const nums = useMemo(() => Array.from({ length: Math.min(size, total - first + 1) }, (_, i) => first + i), [size, total, first]);
  const frost = flavourOf(animeId);
  const step = (Math.PI * 2) / size;
  const front = nums.includes(now) ? nums.indexOf(now) : 0; // the next episode sits at the front

  const slices = nums.map((n, i) => {
    const mid = Math.PI / 2 + (i - front) * step;
    // keep every angle near [0, 2π) so the front arcs come out right
    const m = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return { n, i, mid: m, a0: m - step / 2, a1: m + step / 2 };
  }).sort((a, b) => Math.sin(a.mid) - Math.sin(b.mid)); // furthest first

  const state = (n: number) => (n > airedThrough ? "soon" : n <= progress ? "eaten" : "ready");
  const choose = (n: number) => {
    const c = Math.min(total, Math.max(1, n));
    setPicked(c);
    setCake(Math.floor((c - 1) / size));
  };
  const open = (n: number) => router.push(`/watch/${animeId}/${n}`);
  const e = info[picked] ?? {};
  const vaulted = Object.values(info).some((x) => x.v);
  const kinds = (Object.keys(FILLER) as (keyof typeof FILLER)[]).filter((k) => Object.values(info).some((x) => x.k === k));
  const soon = state(picked) === "soon";
  const label = (n: number) => `${film ? "The film" : `Episode ${n}`}${info[n]?.t ? `: ${info[n]!.t}` : ""}${state(n) === "eaten" ? ", watched" : state(n) === "soon" ? ", not aired yet" : ""}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {cakes > 1 && view === "cake" ? (
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => choose((cake - 1) * size + 1)} disabled={cake === 0} aria-label="Previous cake" className="grid size-11 place-items-center rounded-full border-1.5 border-line bg-paper hover:border-frost-hot disabled:opacity-40"><ChevronLeft className="size-5" /></button>
            <label className="sr-only" htmlFor="cake-range">Which episodes to show</label>
            <select id="cake-range" value={cake} onChange={(ev) => choose(Number(ev.target.value) * size + 1)} className="h-11 rounded-full border-1.5 border-line bg-paper px-3.5 text-[13.5px] font-extrabold">
              {Array.from({ length: cakes }, (_, c) => <option key={c} value={c}>episodes {c * size + 1} to {Math.min(total, (c + 1) * size)}</option>)}
            </select>
            <button type="button" onClick={() => choose((cake + 1) * size + 1)} disabled={cake === cakes - 1} aria-label="Next cake" className="grid size-11 place-items-center rounded-full border-1.5 border-line bg-paper hover:border-frost-hot disabled:opacity-40"><ChevronRight className="size-5" /></button>
          </div>
        ) : <span />}
        <div role="tablist" aria-label="how to show episodes" className="flex gap-1 rounded-full border-1.5 border-line bg-paper p-1">
          {([["cake", "Cake", CakeSlice], ["list", "List", List]] as const).map(([id, name, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => show(id)}
              className={cn("flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-extrabold", view === id ? "bg-frost text-frost-ink shadow-press" : "text-plum-muted hover:text-plum")}>
              <Icon className="size-4" />{name}
            </button>
          ))}
        </div>
      </div>

      {view === "list" ? <div className="mt-4">{list}</div> : (
        <>
          <div role="group" tabIndex={0} aria-label="Episode cake. Use the left and right arrow keys to pick an episode and Enter to play it." className="mt-1 rounded-3xl"
            onKeyDown={(ev) => {
              if (ev.key === "ArrowRight") { ev.preventDefault(); choose(picked + 1); }
              else if (ev.key === "ArrowLeft") { ev.preventDefault(); choose(picked - 1); }
              else if (ev.key === "Enter") { ev.preventDefault(); open(picked); }
            }}>
            <svg viewBox={`0 0 ${W} ${H}`} className="-mx-4 block w-[calc(100%+2rem)] max-w-none sm:mx-0 sm:w-full" aria-hidden>
              {/* the plate */}
              <ellipse cx={CX} cy={CY + DEPTH + 16} rx={RX + lip + 2} ry={RY + 36} fill="#000" opacity=".25" />
              <ellipse cx={CX} cy={CY + DEPTH} rx={RX + lip} ry={RY + 34} fill="var(--plate)" stroke="var(--plate-rim)" strokeWidth="4" />
              <ellipse cx={CX} cy={CY + DEPTH} rx={RX + lip - 20} ry={RY + 20} fill="none" stroke="var(--plate-rim)" strokeWidth="2.5" strokeDasharray="2 12" strokeLinecap="round" />
              <g key={cake}>
                {slices.map(({ n, i, mid, a0, a1 }) => {
                  const s = state(n), ep = info[n] ?? {}, r = rng(animeId + n * 31);
                  const out = n === now && s === "ready" && size > 1 ? 52 : 0;
                  const lift = n === picked && !out ? -15 : 0;
                  const move = `translate(${f(Math.cos(mid) * out)}px, ${f(Math.sin(mid) * out * 0.5 + lift)}px)`;
                  const [tx, ty] = size > 1 ? at(mid, 0.66) : [CX, CY];
                  const num = size > 9 ? shape.numMany : shape.num;
                  const [rx, ry] = [(size > 9 ? 27 : 32) * shape.rose, (size > 9 ? 19 : 23) * shape.rose];
                  const hit = {
                    onPointerEnter: (ev: React.PointerEvent) => { if (ev.pointerType === "mouse") setPicked(n); },
                    onPointerDown: (ev: React.PointerEvent) => setTouch(ev.pointerType !== "mouse"),
                    onClick: () => { if (touch && picked !== n) setPicked(n); else open(n); },
                  };
                  if (s === "eaten") {
                    return (
                      <g key={n} className="cursor-pointer" {...hit}>
                        <path d={wedge(a0, a1)} transform={`translate(0 ${DEPTH})`} fill="#000" fillOpacity={n === picked ? 0.2 : 0} stroke={n === picked ? "var(--frost-hot)" : "none"} strokeWidth="2.5" strokeDasharray="6 7" />
                        {Array.from({ length: 6 }, (_, k) => {
                          const [x, y] = at(a0 + (a1 - a0) * (0.15 + r() * 0.7), 0.3 + r() * 0.62, DEPTH - 2);
                          const z = 3 + r() * 6;
                          return <path key={k} d={`M${x - z} ${y}l${z * 0.7} ${-z * 0.7}l${z * 1.2} ${z * 0.4}l${-z * 0.6} ${z * 0.6}z`} fill={k % 3 ? "#e3ab63" : frost} />;
                        })}
                        {!film && <text x={at(mid, 0.66)[0]} y={at(mid, 0.66, DEPTH + 6)[1]} textAnchor="middle" className="font-hand" fontSize={num} fill="var(--plum-muted)">{n}</text>}
                      </g>
                    );
                  }
                  const ghost = s === "soon";
                  return (
                    <g key={n} className="cursor-pointer" style={{ transform: move, transition: "transform .4s cubic-bezier(.3,1.6,.4,1)" }} {...hit}>
                      <g className="slice-in" style={{ animationDelay: `${i * 45}ms` }} opacity={ghost ? 0.55 : 1}>
                        {!ghost && size > 1 && Math.cos(a0) < 0.001 && face(a0, frost)}
                        {!ghost && size > 1 && Math.cos(a1) > -0.001 && face(a1, frost)}
                        {/* the outside: frosted, with a ribbon of filling and drips down from the top */}
                        {frontArcs(a0, a1).map(([lo, hi]) => (
                          <g key={lo}>
                            <path d={band(lo, hi, 0, DEPTH)} fill={ghost ? "transparent" : frost} stroke={ghost ? "var(--line-hot)" : "none"} strokeWidth="2" strokeDasharray={ghost ? "7 6" : undefined} />
                            {!ghost && <>
                              <path d={band(lo, hi, 0, DEPTH)} fill="#000" opacity=".13" />
                              <path d={band(lo, hi, DEPTH * 0.56, DEPTH * 0.68)} fill="#fff" opacity=".55" />
                              {Array.from({ length: Math.max(2, Math.round((hi - lo) * 9)) }, (_, k) => {
                                const a = lo + ((k + 0.5) / Math.max(2, Math.round((hi - lo) * 9))) * (hi - lo);
                                if (Math.abs(Math.cos(a)) > 0.985) return null; // a drip on the very edge would stick out
                                const [x, y] = at(a);
                                return <path key={k} d={`M${x} ${y}v${f(8 + r() * 30)}`} stroke={frost} strokeWidth={f(9 + r() * 6)} strokeLinecap="round" />;
                              })}
                            </>}
                          </g>
                        ))}
                        <path d={wedge(a0, a1)} fill={ghost ? "rgb(255 255 255 / .07)" : frost} stroke={ghost ? "var(--line-hot)" : n === picked ? "#fff" : "rgb(255 255 255 / .75)"} strokeWidth={ghost ? 2 : n === picked ? 4 : 2.5} strokeDasharray={ghost ? "7 6" : undefined} strokeLinejoin="round" />
                        {!ghost && (
                          <>
                            {/* a piped rosette to carry the number */}
                            <ellipse cx={tx} cy={ty + 3} rx={rx} ry={ry} fill="#000" opacity=".14" />
                            <ellipse cx={tx} cy={ty} rx={rx} ry={ry} fill="#fff6ea" />
                            <path d={`M${tx - rx * 0.62} ${ty + 2}q4 ${-ry * 0.7} ${rx * 0.62} ${-ry * 0.66}q${rx * 0.48} 1 ${rx * 0.52} ${ry * 0.56}`} fill="none" stroke="#f0d9c4" strokeWidth="3" strokeLinecap="round" />
                          </>
                        )}
                        <text x={tx} y={ty + num * 0.34} textAnchor="middle" className="font-display" fontSize={num} fill={ghost ? "var(--plum-muted)" : "#3a1b27"}>{film ? "★" : n}</text>
                        {!ghost && ep.k && <rect x={at(mid, 0.4)[0] - 11} y={at(mid, 0.4)[1] - 4} width="22" height="9" rx="4.5" fill={FILLER[ep.k][0]} stroke="#fff6ea" strokeWidth="2" transform={`rotate(${f((r() - 0.5) * 70)} ${at(mid, 0.4)[0]} ${at(mid, 0.4)[1]})`} />}
                        {!ghost && ep.v && <path d="M0-10l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5-4.8-4.6 6.6-.9z" transform={`translate(${at(mid, 0.87)[0]} ${at(mid, 0.87)[1]})`} fill="#ffd05a" stroke="#8a5a12" strokeWidth="1.2" />}
                        {n === now && s === "ready" && (
                          <g transform={`translate(${tx} ${ty - ry - 11})`}>
                            <path d="M2-10c4-12 12-16 22-15" stroke="#5b9240" strokeWidth="4" fill="none" strokeLinecap="round" />
                            <circle r="14" fill="var(--cherry)" />
                            <ellipse cx="-5" cy="-5" rx="4" ry="3" fill="#fff" opacity=".7" />
                          </g>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* what's on the slice you picked */}
          <div aria-live="polite" className="paper mx-auto -mt-1 flex max-w-[640px] flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl px-4 py-3.5 shadow-lift sm:px-5">
            <span className="font-display text-[34px] leading-none text-[#a81f53]">{film ? "film" : picked}</span>
            <span className="min-w-0 flex-1 basis-[180px]">
              <span className="line-clamp-2 block text-[15px] font-extrabold leading-snug">{e.t || (film ? "The whole thing" : `Episode ${picked}`)}</span>
              <span className="block font-hand text-[18px] leading-tight text-[var(--ink-2)]">
                {[
                  soon ? (drops[picked] ? "drops" : "not aired yet") : e.d ? `aired ${e.d}` : null,
                  e.k ? FILLER[e.k][1] : null,
                  e.r ? "recap" : null,
                  e.v ? `uploaded here (${e.v.replace(",", " and ")})` : null,
                  !soon && state(picked) === "eaten" ? "watched" : null,
                  picked === now && !soon && progress > 0 ? "you're here" : null,
                ].filter(Boolean).join(" · ")}
                {soon && drops[picked] && <> <LocalTime at={drops[picked]} opts={{ weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }} /></>}
              </span>
            </span>
            {soon ? (
              drops[picked] ? <Countdown at={drops[picked]} className="font-mono text-[17px] font-medium text-[#a81f53]" /> : null
            ) : (
              <Link href={`/watch/${animeId}/${picked}`} data-sprinkle className="flex h-12 items-center gap-2 rounded-full bg-[#c4173f] px-5 text-[14.5px] font-extrabold text-white shadow-[0_4px_0_#850b29] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-none">
                <Play className="size-4" fill="currentColor" />{state(picked) === "eaten" ? "Watch again" : "Play"}
              </Link>
            )}
          </div>

          {(vaulted || kinds.length > 0) && (
            <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] font-bold text-plum-muted">
              {vaulted && <span>★ uploaded here</span>}
              {kinds.map((k) => <span key={k} className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full" style={{ background: FILLER[k][0] }} />{FILLER[k][1]}</span>)}
              {kinds.length > 0 && <span className="text-plum-faint">from animefillerlist.com</span>}
            </p>
          )}
          {upcoming}
        </>
      )}
    </div>
  );
}
