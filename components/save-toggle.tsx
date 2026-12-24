"use client";
import { SaveIcon } from "@/components/icons";
import { actions, useBox, type AnimeRef } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SaveToggle({ a, className }: { a: AnimeRef; className?: string }) {
  const saved = useBox((s) => !!s.lib[a.id]?.status);
  return (
    <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${a.title}` : `Save ${a.title}`} onClick={() => actions.toggleSave(a)}
      className={cn("grid size-11 place-items-center rounded-xl border-1.5 border-line bg-paper text-plum transition hover:border-frost-hot", className, saved && "border-frost-hot bg-frost-hot text-white")}>
      <SaveIcon on={saved} className="size-4" />
    </button>
  );
}
