// Lists the hand-made art that exists under public/clash/ so the game only asks for files that are there.
// Run after adding or removing PNGs:  node scripts/clash-manifest.mjs
import { readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "public", "clash");
const list = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => f.endsWith(".png") && !f.endsWith("-far.png")).map((f) => f.slice(0, -4)).sort() : []);
const manifest = { chars: list("chars"), portraits: list("portraits"), cutins: list("cutins"), stages: list("stages") };
writeFileSync(join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(Object.entries(manifest).map(([k, v]) => `${k}: ${v.length}`).join("  "));
