/** Which of an ultimate's three cinematics plays: 70% common, 25% uncommon, 5% rare. A pure function of one roll in [0, 1), so a seeded RNG gives a replayable pick. */
export function pickVariant(roll: number): 1 | 2 | 3 {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError("roll must be in [0, 1)");
  return roll < .7 ? 1 : roll < .95 ? 2 : 3;
}
/** Small seeded generator (mulberry32) for the match's cinematic rolls. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The R2 key and URL of one ultimate cinematic. */
export const ultFilm = (slug: string, ult: number, variant: number) => `/clash/film/${slug}-u${ult}v${variant}.mp4`;
