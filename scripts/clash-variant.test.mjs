// node --experimental-strip-types --test scripts/clash-variant.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { pickVariant, seeded, ultFilm } from "../lib/games/clash/variant.ts";

test("variant thresholds", () => {
  assert.equal(pickVariant(0), 1); assert.equal(pickVariant(.6999), 1);
  assert.equal(pickVariant(.7), 2); assert.equal(pickVariant(.9499), 2);
  assert.equal(pickVariant(.95), 3); assert.equal(pickVariant(.9999), 3);
  assert.throws(() => pickVariant(1)); assert.throws(() => pickVariant(-.1)); assert.throws(() => pickVariant(NaN));
});
test("70 / 25 / 5 over many seeded rolls", () => {
  const r = seeded(12345), n = [0, 0, 0, 0]; for (let i = 0; i < 100000; i++) n[pickVariant(r())]++;
  assert.ok(Math.abs(n[1] / 1e5 - .7) < .01 && Math.abs(n[2] / 1e5 - .25) < .01 && Math.abs(n[3] / 1e5 - .05) < .005, String(n));
});
test("the same seed picks the same variants (replay)", () => {
  const a = seeded(777), b = seeded(777); for (let i = 0; i < 50; i++) assert.equal(pickVariant(a()), pickVariant(b()));
});
test("film path", () => assert.equal(ultFilm("homura", 2, 3), "/clash/film/homura-u2v3.mp4"));
