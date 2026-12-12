# Generated drafts: how they get into Clash

The ChatGPT drafts live on the `codex/clash-sprite-drafts` branch (`art/clash/generated-drafts/`). They are unfinished, so they are never copied over the live art.

- `python3 scripts/clash-drafts.py <generated-drafts dir>` verifies and converts them into `public/clash/drafts/<slug>/sheet.png` (512x432, 8x6 cells of 64x72, feet on y=66, aspect kept, background keyed out) and `ult.png` (4x4 keyframes of 320x180), and writes `public/clash/drafts/manifest.json`. Draft N is roster form N-1.
- Each draft is `approved`, `preview` or `rejected`. Hard fails (rejected): anything in `known-issues.txt`, a baked background that will not key out, empty cells, a stray piece of the neighbouring row in the cell, idle frames that do not match each other, or a rejection in `art/clash/draft-review.json`. Soft blockers (preview): cell 42 not lying down, copied cells, an implausible figure size, a sword or gun user whose weapon count has not been checked, or nobody has signed it off. A person signs a draft off by adding its slug to `approved` in the review file (and to `weaponChecked` for weapon users, `ultApproved` for a keyframe ultimate).
- The game plays only approved drafts. The original `f/<slug>/` art is always the fallback. A draft sheet plays its own cells, so the old attack strips are skipped for it. `?drafts=all` plays every converted draft (to judge them in a real match) and `?drafts=off` turns them off.
- `/clash/drafts/index.html` is the viewer: draft beside current, grid overlay, cell numbers, animation playback from the draft's own cells, status and reasons, and the ultimate keyframes. Drop a `ult.mp4` next to a draft's `ult.png` and the viewer shows it as a rough preview.
- `node scripts/clash-drafts.test.mjs` checks the manifest against the files, the roster and the review file.

Not in the draft set yet: forms 194 onward (Alphonse, Fairy Tail, Nekopara, DDLC, GGO and the rest), attack strips, aim cells, cut-ins, knockout films. When restored Alphonse arrives it resembles Edward and must go in `rejected` until redrawn.
