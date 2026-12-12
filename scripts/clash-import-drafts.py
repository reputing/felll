#!/usr/bin/env python3
"""Convert ChatGPT draft battle sheets (art/clash/generated-drafts/NNN/battle.png, 8x6 cells, any size) into the game's
512x432 sheet.png (64x72 cells, feet at y=66) and write them to public/clash/f/<slug>/sheet.png.
Draft N is roster form N-1 (public/clash/roster.json). Usage: clash-import-drafts.py <generated-drafts dir> [--skip 097,183]"""
import json, os, sys
import numpy as np
from PIL import Image
src = sys.argv[1]; skip = set((sys.argv[sys.argv.index("--skip") + 1] if "--skip" in sys.argv else "").split(","))
forms = json.load(open("public/clash/roster.json"))["forms"]
index = json.load(open(os.path.join(src, "index.json")))
def unbg(cell):
    """Some drafts carry a baked light background (white or grey, with soft shadow or glow) at partial alpha. If a cell's corners are
    visible, flood from the cell border through every light, low-colour pixel and clear it. The dark outline stops the flood, so
    whites inside the character survive, and saturated effects (lightning, slashes) are kept."""
    a = np.array(cell); h, w = a.shape[:2]
    if sum(a[y, x, 3] > 30 for y, x in [(0, 0), (0, w - 1), (h - 1, 0), (h - 1, w - 1)]) < 3: return cell
    rgb = a[:, :, :3].astype(int); lum = rgb.mean(axis=2); chroma = rgb.max(axis=2) - rgb.min(axis=2)
    ok = ((lum > 150) & (chroma < 55)) | (a[:, :, 3] < 40)
    seen = np.zeros((h, w), bool); st = [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]
    st = [q for q in st if ok[q]]
    for q in st: seen[q] = True
    while st:
        y, x = st.pop()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and ok[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; st.append((ny, nx))
    a[seen, 3] = 0
    return Image.fromarray(a)
def feet(im):  # lowest opaque row of cell 0 (idle)
    b = im.crop((0, 0, 64, 72)).getchannel("A").point(lambda v: 255 if v > 0 else 0).getbbox(); return b[3] if b else 66
done = []
for e in index:
    n = "%03d" % e["index"]
    if n in skip: print("skip", n, e["character"]); continue
    im = Image.open(os.path.join(src, n, "battle.png")).convert("RGBA"); W, H = im.size
    out = Image.new("RGBA", (512, 432), (0, 0, 0, 0))
    for c in range(48):
        x0, y0 = round(c % 8 * W / 8), round(c // 8 * H / 6); x1, y1 = round((c % 8 + 1) * W / 8), round((c // 8 + 1) * H / 6)
        cell = unbg(im.crop((x0, y0, x1, y1))).convert("RGBa").resize((64, 72), Image.LANCZOS).convert("RGBA")
        cell.putalpha(cell.getchannel("A").point(lambda v: 255 if v >= 110 else 0))
        out.paste(cell, (c % 8 * 64, c // 8 * 72))
    dy = max(-8, min(8, 66 - feet(out)))  # whole-sheet shift so the idle feet stand on y=66 ...
    top, bot = 72, 0  # ... but never past a cell edge: find the tallest and lowest pixel across all cells
    for c in range(48):
        b = out.crop((c % 8 * 64, c // 8 * 72, c % 8 * 64 + 64, c // 8 * 72 + 72)).getchannel("A").getbbox()
        if b: top, bot = min(top, b[1]), max(bot, b[3])
    dy = max(-top, min(72 - bot, dy))
    if dy:
        sh = Image.new("RGBA", out.size, (0, 0, 0, 0)); sh.paste(out, (0, 0)); out = Image.new("RGBA", out.size, (0, 0, 0, 0))
        for c in range(48):  # shift inside each cell so nothing crosses a cell edge
            cx, cy = c % 8 * 64, c // 8 * 72; out.paste(sh.crop((cx, cy, cx + 64, cy + 72)).transform((64, 72), Image.AFFINE, (1, 0, 0, 0, 1, -dy)), (cx, cy))
    slug = forms[e["index"] - 1]["s"]; os.makedirs(f"public/clash/f/{slug}", exist_ok=True)
    out.save(f"public/clash/f/{slug}/sheet.png", optimize=True); done.append(slug)
print("wrote", len(done), "sheets")
