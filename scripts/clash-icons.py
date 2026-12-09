#!/usr/bin/env python3
"""Cupcake Clash: turn the head-icon sheets and the hit-effect sheet into game atlases.

  python3 scripts/clash-icons.py

Icon sheets live in art/clash/icons/block-NN.webp: a 4x4 grid of heads on magenta, block NN holding the forms
16*NN .. 16*NN+15 in roster order (art/clash/icons/order.json can override a block's order when a sheet came out shuffled).
Out: public/clash/icons.png (20 columns of S x S cells, cell i = form i) and public/clash/icons.json listing the forms that
have an icon. Forms without one keep the pack portrait.

The effect sheet art/clash/fx/hit.webp is a 4x4 grid on transparency: rows are impact spark, slash arc, blast, rising flame;
columns are frames. Out: public/clash/fx.png with two sizes stacked (big rows 0-3, then small rows 4-7).

The sheets are AI-made "pixel art" at roughly 5-6 screen px per art pixel, so they are keyed, cropped and resampled down with
premultiplied alpha (no magenta fringe) and then hardened to on/off alpha so they sit on the real pixel grid.
"""
import json, os, sys
from collections import deque
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART, PUB = os.path.join(ROOT, "art", "clash"), os.path.join(ROOT, "public", "clash")
S, COLS, NFORMS = 24, 20, len(json.load(open(os.path.join(PUB, "roster.json")))["forms"])

def border_fill(mask):
    """Pixels of mask connected to the image border (the background, not enclosed key-coloured detail)."""
    h, w = mask.shape; out = np.zeros_like(mask); q = deque()
    for y in range(h):
        for x in (0, w - 1):
            if mask[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            if mask[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not out[ny, nx]: out[ny, nx] = True; q.append((ny, nx))
    return out

def shrink(rgba, size):
    """Crop to content, fit inside size x size, resample premultiplied, harden alpha. Heads sit on the bottom edge, centred."""
    a = rgba[..., 3] > 0
    ys, xs = np.nonzero(a)
    if not len(ys): return Image.new("RGBA", (size, size))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    im = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
    k = size / max(y1 - y0, x1 - x0)
    w, h = max(1, round((x1 - x0) * k)), max(1, round((y1 - y0) * k))
    sm = np.array(im.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA"))
    sm[..., 3] = np.where(sm[..., 3] >= 110, 255, 0)
    out = Image.new("RGBA", (size, size))
    ox, oy = (size - w) // 2, size - h
    out.paste(Image.fromarray(sm, "RGBA"), (ox, oy))
    return out

def cells(img):
    w, h = img.size
    return [img.crop((round(c * w / 4), round(r * h / 4), round((c + 1) * w / 4), round((r + 1) * h / 4))) for r in range(4) for c in range(4)]

def icons():
    order = json.load(open(os.path.join(ART, "icons", "order.json"))) if os.path.exists(os.path.join(ART, "icons", "order.json")) else {}
    atlas = Image.new("RGBA", (COLS * S, -(-NFORMS // COLS) * S)); have = []
    for f in sorted(os.listdir(os.path.join(ART, "icons"))):
        if not f.startswith("block-"): continue
        blk = int(f[6:8]); ids = order.get(f, list(range(blk * 16, blk * 16 + 16)))
        for i, c in zip(ids, cells(Image.open(os.path.join(ART, "icons", f)).convert("RGB"))):
            if i is None or i < 0 or i >= NFORMS: continue
            px = np.array(c).astype(int); r, g, b = px[..., 0], px[..., 1], px[..., 2]
            key = border_fill((r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90))
            rgba = np.dstack([px, np.where(key, 0, 255)]).astype(np.uint8)
            rgba[key] = 0
            atlas.paste(shrink(rgba, S), ((i % COLS) * S, (i // COLS) * S)); have.append(i)
    atlas.save(os.path.join(PUB, "icons.png"), optimize=True)
    json.dump({"size": S, "cols": COLS, "have": sorted(have)}, open(os.path.join(PUB, "icons.json"), "w"))
    print(f"icons: {len(have)} of {NFORMS} forms")

def fx():
    src = Image.open(os.path.join(ART, "fx", "hit.webp")).convert("RGBA"); cs = cells(src)
    sizes = (40, 26); out = Image.new("RGBA", (4 * max(sizes), 8 * max(sizes)))
    for si, sz in enumerate(sizes):
        for i, c in enumerate(cs):
            sm = np.array(c.convert("RGBa").resize((sz, sz), Image.LANCZOS).convert("RGBA"))
            sm[..., 3] = np.where(sm[..., 3] >= 110, 255, 0)
            out.paste(Image.fromarray(sm, "RGBA"), ((i % 4) * max(sizes), (si * 4 + i // 4) * max(sizes)))
    out.save(os.path.join(PUB, "fx.png"), optimize=True); print("fx: ok")

if __name__ == "__main__":
    icons(); fx()
