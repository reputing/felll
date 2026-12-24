import { Bake } from "@/components/bake/card";
import type { Anime } from "@/lib/jikan";

// The display case along the front of the shop: what's airing now, baked and drifting past behind the glass.
export function DisplayCase({ items }: { items: Anime[] }) {
  const pool = items.filter((a) => a.posterSm).slice(0, 14);
  if (pool.length < 6) return null;
  return (
    <div aria-hidden className="pointer-events-none relative mt-2 overflow-hidden pb-5" data-nosmear>
      <div className="flex w-max gap-5 px-3 pt-3 animate-marquee" style={{ ["--marquee-dur" as string]: "96s" }}>
        {[...pool, ...pool].map((a, i) => (
          <span key={i} className="block w-[124px] flex-none sm:w-[140px]" inert>
            <Bake title={a.title} image={a.posterSm} seed={a.id} eager={i < 8} />
          </span>
        ))}
      </div>
      {/* the shelf, and the glint on the glass */}
      <div className="mx-4 h-4 rounded-full bg-plate shadow-[0_14px_22px_-10px_rgb(30_0_14/.8),inset_0_-4px_0_var(--plate-rim)]" />
      <span className="absolute inset-0 bg-[linear-gradient(104deg,transparent_22%,rgb(255_255_255/.10)_27%,transparent_33%,transparent_66%,rgb(255_255_255/.07)_69%,transparent_73%)]" />
    </div>
  );
}
