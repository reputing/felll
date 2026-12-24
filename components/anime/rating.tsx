"use client";
import { saveEntry, useBox, type AnimeRef } from "@/lib/store";
import { CherryRating } from "@/components/bake/cherry-rating";

export function RatingPicker({ anime }: { anime: AnimeRef }) {
  const score = useBox((s) => s.lib[anime.id]?.score ?? null);
  return <CherryRating score={score} onRate={(n) => saveEntry(anime, { score: n }, `Rated ${n}/10`)} onClear={() => saveEntry(anime, { score: null }, "Rating cleared")} />;
}
