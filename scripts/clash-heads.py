#!/usr/bin/env python3
"""Re-cut every head icon (24px) and portrait (28px) from the fighter's own idle frame, so the select screen, HUD and result screen
show the same face the sprite has. Same crop as clash-gimmick.py: centred on the median column of the top rows so a sword or
pod beside the head does not drag it sideways. Usage: clash-heads.py [slug ...]  (no slugs: every form that has a sheet)"""
import json, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "clash")

def head(sheet, size):
    cell = sheet.crop((0, 0, 64, 72)); bbox = cell.getbbox(); top = bbox[1] if bbox else 0
    xs = sorted(x for y in range(top, min(72, top + 20)) for x in range(64) if cell.getpixel((x, y))[3] > 40)
    cx = xs[len(xs) // 2] if xs else 32
    box = (max(0, cx - 14), max(0, top - 1), max(0, cx - 14) + 28, max(0, top - 1) + 28)
    return cell.crop(box).resize((size, size), Image.NEAREST if size >= 28 else Image.LANCZOS)

forms = json.load(open(os.path.join(OUT, "roster.json")))["forms"]
only = set(sys.argv[1:]); n = 0
for fn, size, cols in (("icons.png", 24, 20), ("portraits.png", 28, 20)):
    ap = os.path.join(OUT, fn); atlas = Image.open(ap).convert("RGBA")
    for i, f in enumerate(forms):
        sp = os.path.join(OUT, "f", f["s"], "sheet.png")
        if (only and f["s"] not in only) or not os.path.exists(sp): continue
        x, y = (i % cols) * size, (i // cols) * size
        atlas.paste((0, 0, 0, 0), (x, y, x + size, y + size)); atlas.paste(head(Image.open(sp).convert("RGBA"), size), (x, y)); n += 1
    atlas.save(ap, optimize=True)
print("re-cut", n // 2, "heads")
