"use client";
import { SaveIcon } from "@/components/icons";
import { Bake } from "@/components/bake/card";
import { formatLabel, type Anime } from "@/lib/jikan";
import { actions, set, useBox } from "@/lib/store";
import { refOf } from "@/lib/anime-ref";
import { cn } from "@/lib/utils";

/** A show as a bake, with its save button on top. With `preview`, clicking selects it for the closer-look panel instead of navigating. */
export function PosterCard({ a, selected, preview, extra, rank }: { a: Anime; selected?: boolean; preview?: boolean; extra?: React.ReactNode; rank?: number }) {
  const entry = useBox((s) => s.lib[a.id]);
  const saved = !!entry?.status;
  const mine = entry?.score;
  const bite = entry && a.episodes && a.group !== "film" ? Math.min(1, entry.progress / a.episodes) : entry?.status === "completed" ? 1 : 0;
  const meta = <><span aria-label={`score ${a.score}`}>★ {a.score}</span> · {a.genres[0] ?? formatLabel(a)}{a.year ? ` · ${a.year}` : ""}</>;
  return (
    <article className={cn("flex flex-col gap-1.5 rounded-[28px]", selected && "shadow-halo")}>
      <Bake
        href={preview ? undefined : `/anime/${a.id}`}
        onClick={preview ? () => set({ sel: a.id }) : undefined}
        ariaLabel={preview ? `Preview ${a.title}` : a.title}
        title={a.title} image={a.poster} seed={a.id} color={a.color} bite={bite} cherry={entry?.favorite} rank={rank} meta={meta}
        tag={mine ? <>you ★ {mine}</> : a.airing ? "airing" : formatLabel(a) !== "TV" ? formatLabel(a) : null}
        overlay={
          <button type="button" aria-pressed={saved} aria-label={`${saved ? "Remove" : "Save"} ${a.title}`} onClick={() => actions.toggleSave(refOf(a))}
            className={cn("absolute right-1.5 top-7 z-10 grid size-10 place-items-center rounded-full border-[2.5px] border-white/85 text-white shadow-[0_6px_14px_-4px_rgb(0_0_0/.6)] backdrop-blur transition hover:scale-110 active:scale-95",
              saved ? "bg-cherry" : "bg-black/55")}>
            <SaveIcon on={saved} className="size-[17px]" />
          </button>
        }
      />
      {extra}
    </article>
  );
}
