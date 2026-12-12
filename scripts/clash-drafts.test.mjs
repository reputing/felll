// Checks the generated-draft integration: node scripts/clash-drafts.test.mjs
// Every manifest entry must name a real roster form, point at real files of the right size, and obey the gating rules.
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

const dir = "public/clash/drafts";
const man = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8")).drafts;
const slugs = new Set(JSON.parse(readFileSync("public/clash/roster.json", "utf8")).forms.map((f) => f.s));
const review = JSON.parse(readFileSync("art/clash/draft-review.json", "utf8"));
const png = (p) => { const b = readFileSync(p); assert.equal(b.subarray(1, 4).toString(), "PNG", p + " is not a PNG"); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

let approved = 0, ults = 0;
for (const [slug, d] of Object.entries(man)) {
  assert.ok(slugs.has(slug), `${slug} is not a roster form`);
  assert.ok(["approved", "preview", "rejected"].includes(d.status), `${slug} has status ${d.status}`);
  assert.deepEqual(png(`${dir}/${slug}/sheet.png`), [512, 432], `${slug}/sheet.png must be 512x432`);
  assert.ok(existsSync(`public/clash/f/${slug}/sheet.png`), `${slug} lost its original sheet (the fallback)`);
  if (d.status === "approved") {
    approved++;
    assert.ok(review.approved.includes(slug), `${slug} is approved but nobody signed it off in art/clash/draft-review.json`);
    assert.ok(!(slug in review.rejected), `${slug} is approved but the review rejects it`);
    assert.ok(!d.notes.some((n) => /opaque background|empty cells|stray fragment|known issue|cell order|copied cells|review:/.test(n)), `${slug} is approved with a blocking note: ${d.notes}`);
  }
  if (d.ult) {
    ults++;
    assert.deepEqual(png(`${dir}/${slug}/ult.png`), [1280, 720], `${slug}/ult.png must be 4x4 keyframes of 320x180`);
    if (d.ultStatus === "approved") assert.ok(review.ultApproved.includes(slug), `${slug} ultimate approved without sign-off`);
  } else assert.ok(!existsSync(`${dir}/${slug}/ult.png`), `${slug} has an ult.png the manifest does not know`);
}
// the draft set is incomplete (the roster has more forms than drafts); the manifest only ever lists drafts that exist and map to roster forms
assert.ok(Object.keys(man).length <= slugs.size, "more drafts than roster forms");
for (const s of Object.keys(review.rejected)) assert.notEqual(man[s]?.status, "approved", `${s} is rejected in review`);
console.log(`ok: ${Object.keys(man).length} drafts, ${approved} approved, ${ults} with ultimate keyframes`);
