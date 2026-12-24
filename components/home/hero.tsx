"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarClock, Check, Info, Play, Plus } from "lucide-react";
import { Poster } from "@/components/poster";
import { Cherry, Cupcake } from "@/components/bake/art";
import { FrostStage } from "@/components/bake/frosting/stage";
import { flavourOf } from "@/components/bake/shapes";
import { episodesLabel, formatLabel, type Anime } from "@/lib/jikan";
import { actions, useBox } from "@/lib/store";
import { refOf } from "@/lib/anime-ref";
import { cn } from "@/lib/utils";

const DURATION = 9000;

// Today's bake: the featured show is printed on a sugar sheet, its name is piped straight onto the frosting (drag your finger
// through it), the details are on a paper order tag, and the other picks wait on the tray underneath, a candle burning down
// to the next one.
export function Hero({ items }: { items: Anime[] }) {
  const [i, setI] = useState(0);
  const [tick, setTick] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [still, setStill] = useState(true);
  const [flat, setFlat] = useState<ReadonlySet<number>>(new Set()); // shows whose wide art is missing: their poster is printed
  const [dragged, setDragged] = useState(true); // the "drag me" note stays up until someone has
  const saved = useBox((s) => s.lib);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const a = items[i];
  const paused = hover || focus || still;

  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    try { setDragged(!!localStorage.getItem("cupcake:dragged")); } catch { /* storage off */ }
  }, []);
  useEffect(() => {
    if (paused || items.length < 2) return;
    const t = setTimeout(() => setI((x) => (x + 1) % items.length), DURATION);
    return () => clearTimeout(t);
  }, [i, tick, items.length, paused]);

  if (!a) return null;
  const on = !!saved[a.id]?.status;
  const upcoming = a.status === "Not yet aired";
  const wide = !!a.banner && !flat.has(a.id);
  const noWide = () => setFlat((s) => (s.has(a.id) ? s : new Set(s).add(a.id)));
  const go = (n: number) => { setI((n + items.length) % items.length); setTick((t) => t + 1); };
  const onSmear = () => {
    if (dragged) return;
    setDragged(true);
    try { localStorage.setItem("cupcake:dragged", "1"); } catch { /* */ }
  };
  const facts = [formatLabel(a), a.airing ? "airing now" : episodesLabel(a), ...a.genres.slice(0, 2).map((g) => g.toLowerCase())];

  return (
    <section aria-label="today’s bake" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false); }}>
      <FrostStage text={a.title} box={[0.04, 0.08, 0.5, 0.4]} seed={5} onSmear={onSmear} className="rounded-shell shadow-shell">
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-3 px-4 pb-10 pt-7 sm:px-9 sm:pt-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,.92fr)] lg:px-12">
          {/* the sugar print: swipe it on a phone for the next one */}
          <div data-nosmear className="order-1 self-center lg:order-2 lg:row-span-2"
            onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchEnd={(e) => {
              const s = touch.current; touch.current = null;
              if (!s) return;
              const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(i + (dx < 0 ? 1 : -1));
            }}>
            <Link href={`/anime/${a.id}`} aria-label={`About ${a.title}`}
              className={cn("group relative mx-auto block rotate-[1.8deg] transition duration-500 ease-[cubic-bezier(.3,1.5,.4,1)] hover:rotate-0 hover:scale-[1.015]",
                wide ? "w-full max-w-[560px]" : "w-[156px] sm:w-[232px] lg:w-[278px]")}>
              <div className={cn("relative overflow-hidden rounded-[22px] shadow-[0_26px_44px_-18px_rgb(30_0_14/.75)]", wide ? "aspect-[16/10]" : "aspect-[2/3]")} style={{ background: a.color }}>
                {wide ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={a.banner!} src={a.banner!} alt="" referrerPolicy="no-referrer" decoding="async"
                    ref={(el) => { if (el?.complete && el.naturalWidth <= 120) noWide(); }}
                    onError={noWide} onLoad={(e) => { if (e.currentTarget.naturalWidth <= 120) noWide(); }}
                    className="size-full object-cover animate-in fade-in duration-700" />
                ) : (
                  <Poster key={a.id} src={a.poster} color={a.color} eager className="size-full animate-in fade-in zoom-in-95 duration-500" />
                )}
                <span aria-hidden className="absolute inset-0 bg-[linear-gradient(122deg,rgb(255_255_255/.32),transparent_28%,transparent_74%,rgb(255_255_255/.12))]" />
              </div>
              {/* a piped bead border round the print */}
              <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
                <rect width="100%" height="100%" rx="22" fill="none" stroke="var(--fr-icing)" strokeWidth="11" strokeLinecap="round" strokeDasharray="0.1 16" />
              </svg>
              <span className="paper absolute -left-5 -top-6 grid size-[84px] -rotate-12 place-items-center rounded-full text-center shadow-lift sm:size-[94px]">
                <span aria-hidden className="absolute inset-[5px] rounded-full border-2 border-dashed border-[#e58aa8]" />
                <span className="font-hand text-[22px] leading-[.9] text-[#a81f53] sm:text-[25px]">fresh<br />today!</span>
              </span>
            </Link>
          </div>

          <div className="relative order-2 min-w-0 lg:order-1">
            {/* the frosting pipes the name into this space; without it, the name is simply written here */}
            <div data-frost-box className="flex h-[104px] items-center sm:h-[160px] lg:h-[clamp(190px,26vh,252px)]">
              <h2 className="piped-fallback line-clamp-3 font-display text-[clamp(32px,4.4vw,58px)] leading-[1.02] text-[var(--fr-icing)]">{a.title}</h2>
            </div>
            {!dragged && !still && (
              <span aria-hidden className="drag-hint doodle absolute -bottom-1 right-2 hidden items-end gap-1 text-[23px] text-[var(--fr-icing)] sm:flex">
                <svg width="46" height="34" viewBox="0 0 46 34"><path d="M42 29C30 31 14 26 9 8" /><path d="M5 17l4-10 9 5" /></svg>
                drag the frosting!
              </span>
            )}
          </div>

          <div className="order-3 min-w-0 drop-shadow-[0_16px_16px_rgb(30_0_14/.42)]">
            <div key={a.id} data-nosmear className="relative max-w-[600px] select-text animate-in fade-in slide-in-from-bottom-3 duration-500">
              <span aria-hidden className="tape -top-3 left-8 -rotate-3" />
              <div className="paper paper-torn rounded-t-[12px] px-5 pb-6 pt-6 sm:px-6">
                <div className="flex items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-hand text-[20px] leading-[1.1] text-[var(--ink-2)]">{facts.join(" · ")}</p>
                    <p className="mt-2 line-clamp-3 text-pretty text-[14.5px] font-semibold leading-relaxed sm:line-clamp-2">{a.description}</p>
                  </div>
                  <span className="stamp size-[66px] flex-none sm:size-[72px]" aria-label={`score ${a.score}`} role="img">
                    <span className="flex flex-col items-center leading-none">
                      <span className="font-display text-[21px]">{a.score}</span>
                      <span className="font-hand text-[14px] leading-[.8]">{a.scoreN >= 80 ? "yummy!" : a.scoreN ? "tasty" : "new"}</span>
                    </span>
                  </span>
                </div>
                <hr className="perforation my-3.5" />
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <Link href={upcoming ? `/anime/${a.id}` : `/watch/${a.id}/1`} data-sprinkle
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-[#c4173f] px-4 sm:px-6 text-[15.5px] font-extrabold text-white shadow-[0_4px_0_#850b29] transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_#850b29] active:translate-y-1 active:shadow-none">
                    {upcoming ? <><CalendarClock className="size-[18px]" />See when it drops</> : <><Play className="size-4" fill="currentColor" />Play</>}
                  </Link>
                  <button type="button" data-sprinkle aria-pressed={on} onClick={() => actions.toggleSave(refOf(a))}
                    className={cn("inline-flex h-12 items-center gap-2 rounded-full border-2 border-[var(--ink)] px-3.5 sm:px-5 text-[14.5px] font-extrabold transition hover:-translate-y-0.5 active:translate-y-0.5",
                      on && "bg-[var(--ink)] text-[#fff6ea]")}>
                    {on ? <><Check className="size-4" />In your box</> : <><Plus className="size-4" />My box</>}
                  </button>
                  <Link href={`/anime/${a.id}`} aria-label={`About ${a.title}`} className="grid size-12 place-items-center rounded-full border-2 border-[rgb(58_27_39/.28)] transition hover:border-[var(--ink)]"><Info className="size-[18px]" /></Link>
                </div>
              </div>
            </div>
          </div>

          {items.length > 1 && (
            <div className="order-4 pt-4 lg:col-span-2">
              <div role="tablist" aria-label="more of today’s bakes" className="flex items-end justify-center gap-1 min-[390px]:gap-2 sm:gap-5">
                {items.map((m, n) => {
                  const sel = n === i;
                  return (
                    <button key={m.id} type="button" role="tab" aria-selected={sel} aria-label={m.title} title={m.title} onClick={() => go(n)}
                      className={cn("group relative flex w-[54px] flex-col items-center transition-transform duration-500 ease-[cubic-bezier(.3,1.7,.4,1)] sm:w-[76px]", sel ? "-translate-y-2.5" : "hover:-translate-y-1.5 hover:-rotate-3")}>
                      {/* the topper: the show's picture on a sugar disc, on a stick */}
                      <span className={cn("relative z-10 size-[46px] overflow-hidden rounded-full border-[3px] bg-cream-tint shadow-[0_5px_8px_-3px_rgb(30_0_14/.6)] sm:size-[58px]", sel ? "border-[var(--fr-icing)]" : "border-[#fff6ea]")}>
                        <Poster src={m.posterSm} color={m.color} className="size-full [&>img]:object-[center_18%]" />
                      </span>
                      <span aria-hidden className="h-3 w-[3px] bg-[#f3e2cd]" />
                      <Cupcake size={60} frost={flavourOf(m.id)} cherry={false} sprinkles={sel} className="-mt-[14px] h-auto w-[54px] sm:w-[68px]" />
                      {sel && <Cherry className="absolute -top-3 right-0 z-20 size-6 rotate-12 animate-in zoom-in-50 duration-300" />}
                      {sel && (
                        <span aria-hidden className="absolute -right-2 bottom-2 flex flex-col items-center sm:-right-3.5">
                          <span className="flame animate-flicker" style={{ scale: ".62", marginBottom: -5 }} />
                          <span className="wick" />
                          <span key={`${i}-${tick}-${paused}`} className={cn("candle !w-[8px]", !paused && "animate-burn")} style={{ ["--c" as string]: "var(--fr-icing)", height: 30, ["--dur" as string]: `${DURATION}ms` }} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div aria-hidden className="mx-auto -mt-1.5 h-3.5 max-w-[540px] rounded-full bg-plate shadow-[0_10px_18px_-8px_rgb(30_0_14/.7),inset_0_-3px_0_var(--plate-rim)]" />
            </div>
          )}
        </div>
      </FrostStage>
    </section>
  );
}
