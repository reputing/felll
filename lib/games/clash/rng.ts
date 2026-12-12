// One switch for the match's randomness. Offline, everything is Math.random as before. In an online match both machines run the same
// simulation from the same seed, so while the simulation is running (Match constructor and Match.update) every roll comes from the shared
// seeded generator and both machines roll the same numbers. Anything drawn on screen runs outside that window and keeps Math.random, so
// the number of frames a machine happens to draw can never shift the simulation.
export const rng: { sim: (() => number) | null } = { sim: null };
export const rand = (): number => (rng.sim ? rng.sim() : Math.random());
