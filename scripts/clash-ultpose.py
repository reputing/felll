#!/usr/bin/env python3
"""Put the pixel-art ultimate poses in art/clash/ultposes/<slug>.png into each fighter's sheet as the ultimate frame (cell 29, ultGo).
Cells are 64x72 with the feet at (32,66). A pose bigger than the cell is scaled down to fit; smaller ones are kept at their own pixel size."""
import glob, os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), "..")
CX, CY = (29 % 8) * 64, (29 // 8) * 72
for f in sorted(glob.glob(os.path.join(ROOT, "art/clash/ultposes/*.png"))):
    slug = os.path.basename(f)[:-4]
    sp = os.path.join(ROOT, f"public/clash/f/{slug}/sheet.png")
    if not os.path.exists(sp): print("no sheet", slug); continue
    im = Image.open(f).convert("RGBA"); im = im.crop(im.getbbox())
    s = min(1, 62 / im.width, 66 / im.height)
    if s < 1: im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.NEAREST)
    sheet = Image.open(sp).convert("RGBA")
    sheet.paste((0, 0, 0, 0), (CX, CY, CX + 64, CY + 72))
    cell = Image.new("RGBA", (64, 72), (0, 0, 0, 0))
    cell.paste(im, (32 - im.width // 2, 66 - im.height), im)
    sheet.paste(cell, (CX, CY)); sheet.save(sp); print("ok", slug, im.size)
