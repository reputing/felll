#!/usr/bin/env python3
"""Turn generated body sheets into a fighter's 8x6 game sheet.

Input:  art/clash/body/<slug>/{a,b,c,d,...}.(webp|png): 4x4 pose sheets on a plain
        white (or magenta) background, facing right, as made from PROMPTS.md.
        art/clash/body/<slug>/map.json (optional): {"<cell name>": "<sheet><row><col>[@deg]"}
        overriding DEFAULT_MAP, so a sheet with poses in another order still lines up.
Output: public/clash/f/<slug>/sheet.png (64x72 frames, feet at (32, 66), as assets.ts reads them).

Every sheet is scaled by its own idle pose (cell 00) to the same body height, so the four
sheets ChatGPT draws at slightly different sizes still match frame to frame. The anchor
(feet and body centre) ignores ki glow and auras, which would otherwise drag a pose sideways.
A pose the sheets lack (knocked down, falling) is a real pose rotated, never a drawn one.

  python3 scripts/clash-body.py            # every slug under art/clash/body
  python3 scripts/clash-body.py gokubase   # one
"""
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
BODY = os.path.join(ROOT, "art/clash/body")
FW, FH, FEET_X, FEET_Y, BODY_H = 64, 72, 32, 66, 58

# Cell index -> source. Names follow CELL in lib/games/clash/assets.ts.
CELLS = {
  "idle": 0, "walk": 4, "back": 8, "jumpUp": 12, "jumpDown": 13, "block": 14, "crouch": 15, "punch": 16, "kick": 19,
  "uppercut": 22, "sweep": 23, "kiCharge": 24, "kiFire": 25, "specialWind": 26, "specialGo": 27, "ultWind": 28,
  "ultGo": 29, "throwGrab": 30, "throwToss": 31, "parry": 32, "dash": 33, "rollA": 34, "rollB": 35, "blink": 36,
  "hit": 37, "airHit": 38, "down": 39, "getUp": 40, "koFall": 41, "koLie": 42, "winA": 43, "winB": 44,
  "airPunch": 45, "airKick": 46, "dive": 47,
}
# Multi-frame cells list one source per frame ("+1" nudges a frame 1px down for a breathing bob).
# The pose order PROMPTS.md asks for: sheet a = movement and normals, sheet b = specials,
# reactions and wins (row, col). A sheet drawn in another order gets a map.json instead,
# like gokubase, whose sheets came before this order existed.
DEFAULT_MAP = {
  "idle": ["a00", "a00+1", "a00+1", "a00"], "walk": ["a01", "a00", "a01", "a00+1"], "back": ["a02", "a00", "a02", "a00+1"],
  "crouch": "a03", "jumpUp": "a10", "jumpDown": "a11", "block": "a12", "dash": "a13",
  "punch": ["a20", "a21", "a21"], "kick": ["a20", "a22", "a22"], "sweep": "a23",
  "uppercut": "a30", "airKick": "a31", "airPunch": "a32", "dive": "a33",
  "kiCharge": "b00", "kiFire": "b01", "specialWind": "b02", "specialGo": "b03",
  "ultWind": "b10", "ultGo": "b11", "throwGrab": "b12", "throwToss": "b13",
  "parry": "b20", "blink": "b21", "hit": "b22", "airHit": "b22@35", "koFall": "b22@55", "down": "b23", "koLie": "b23",
  "getUp": "b30", "winA": "b31", "winB": "b32", "rollA": "a11", "rollB": "a11@180",
}


def key(im):
    """RGBA with the flat background cleared by a flood fill from the border, so white
    inside a ki ball or an eye survives."""
    if im.mode == "RGBA":
        al = np.asarray(im)[..., 3]
        if (al < 20).mean() > .1:  # already transparent: trust it, firm up the soft edge
            rgba = np.asarray(im).copy()
            rgba[..., 3] = np.where(al > 110, 255, 0)
            return Image.fromarray(rgba, "RGBA")
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # white or light grey paper, including the soft glow ChatGPT puts under each pose
    bg = ((a.min(-1) > 150) & (a.max(-1) - a.min(-1) < 26)) | ((r > 150) & (b > 150) & (g < 110) & (abs(r - b) < 90))
    h, w = bg.shape
    seen = np.zeros_like(bg)
    stack = [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]
    while stack:
        y, x = stack.pop()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or not bg[y, x]: continue
        seen[y, x] = True
        stack += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
    # paper caught between limbs is out of the border fill's reach, and shaded a little warmer
    # and darker than the open paper: clear any big pale pocket, keep small ones (eye whites)
    left = (a.min(-1) > 110) & (a.max(-1) - a.min(-1) < 45) & ~seen
    for y0, x0 in zip(*np.nonzero(left)):
        if not left[y0, x0]: continue
        comp, todo = [], [(y0, x0)]
        left[y0, x0] = False
        while todo:
            y, x = todo.pop(); comp.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and left[yy, xx]:
                    left[yy, xx] = False; todo.append((yy, xx))
        if len(comp) > 60:
            ys, xs = zip(*comp); seen[list(ys), list(xs)] = True
    rgba =np.dstack([a.astype(np.uint8), np.where(seen, 0, 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def drop_edge_bits(rgba):
    """A neighbour's aura or beam can poke over the grid line into this cell. Anything opaque
    near the cell edge and small next to the pose is that, so it goes. Glow is checked on its
    own too, since a stray aura tip can touch the pose through its soft halo."""
    a = np.asarray(rgba).copy()
    solid = a[..., 3] > 0
    total = solid.sum()
    for part in (solid, solid & ~body_mask(rgba)):
        a[..., 3][_edge_bits(part, total * .04)] = 0
    # glow in the top and bottom strips of a cell is the row above's or below's aura
    glow = solid & ~body_mask(rgba); k = max(1, solid.shape[0] * 7 // 100)
    a[:k, :, 3][glow[:k]] = 0; a[-k:, :, 3][glow[-k:]] = 0
    return Image.fromarray(a, "RGBA")


def _edge_bits(solid, small):
    h, w = solid.shape
    out = np.zeros_like(solid)
    left = solid.copy()
    band = np.zeros_like(solid); band[:24] = band[-24:] = True; band[:, :24] = band[:, -24:] = True  # keying can leave a tip short of the edge
    for y0, x0 in zip(*np.nonzero(band & solid)):
        if not left[y0, x0]: continue
        comp, todo = [], [(y0, x0)]
        left[y0, x0] = False
        while todo:
            y, x = todo.pop(); comp.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and left[yy, xx]:
                    left[yy, xx] = False; todo.append((yy, xx))
        if len(comp) < small:
            ys, xs = zip(*comp); out[list(ys), list(xs)] = True
    return out


def body_mask(rgba):
    """Opaque pixels that are not ki glow: bright, blue-leaning or very pale pixels are effects."""
    a = np.asarray(rgba).astype(np.int16)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    glow = ((b > r + 30) & (b > 170)) | ((r > 200) & (g > 200) & (b > 200)) | ((r > 220) & (g > 190) & (b < 140) & (g > r - 40))
    return (al > 0) & ~glow


def bbox(m):
    ys, xs = np.nonzero(m)
    return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else None


def load(slug):
    d = os.path.join(BODY, slug)
    sheets = {}
    for f in sorted(os.listdir(d)):
        n, ext = os.path.splitext(f)
        if len(n) != 1 or ext not in (".png", ".webp", ".jpg"): continue
        im = Image.open(os.path.join(d, f))
        W, H = im.size
        grid = {}
        for r in range(4):
            for c in range(4):
                cell = drop_edge_bits(key(im.crop((c * W // 4, r * H // 4, (c + 1) * W // 4, (r + 1) * H // 4))))
                grid[f"{r}{c}"] = cell
        # the sheet's scale comes from its idle pose so all sheets meet at one body height
        bb = bbox(body_mask(grid["00"]))
        grid["scale"] = BODY_H / (bb[3] - bb[1]) if bb else 1
        sheets[n] = grid
    return sheets


def frame(sheets, spec):
    bob = 0
    if "+" in spec: spec, bob = spec.split("+")[0], int(spec.split("+")[1])
    rot = 0
    if "@" in spec: spec, rot = spec.split("@")[0], float(spec.split("@")[1])
    g = sheets.get(spec[0])
    if not g: return None
    src = g[spec[1:3]]
    if rot: src = src.rotate(rot, resample=Image.BICUBIC, expand=True)
    m = body_mask(src)
    bb = bbox(m) or bbox(np.asarray(src)[..., 3] > 0)
    if not bb: return None
    s = g["scale"]
    # premultiplied resize so the dark outline does not bleed into a light halo
    a = np.asarray(src).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    big = Image.fromarray((a * 255).astype(np.uint8), "RGBA")
    w, h = max(1, round(src.width * s)), max(1, round(src.height * s))
    sm = np.asarray(big.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    al = sm[..., 3:4]
    rgb = np.where(al > 0, sm[..., :3] / np.maximum(al, 1e-6), 0)
    out = np.dstack([np.clip(rgb, 0, 1), (al > .45).astype(np.float32)])
    small = Image.fromarray((out * 255).astype(np.uint8), "RGBA")
    # anchor: body centre over x=32, the body's lowest pixel on the feet line
    cx = (bb[0] + bb[2]) / 2 * s
    feet = bb[3] * s
    canvas = Image.new("RGBA", (FW, FH))
    canvas.paste(small, (round(FEET_X - cx), round(FEET_Y - feet) + bob), small)
    # nothing sits under the floor: what is left there is a neighbour's aura tip
    canvas.paste((0, 0, 0, 0), (0, FEET_Y + 2 + bob, FW, FH))
    return canvas


def build(slug):
    sheets = load(slug)
    mp = dict(DEFAULT_MAP)
    mf = os.path.join(BODY, slug, "map.json")
    if os.path.exists(mf): mp.update(json.load(open(mf)))
    out_p = os.path.join(ROOT, "public/clash/f", slug, "sheet.png")
    out = Image.open(out_p).convert("RGBA") if os.path.exists(out_p) else Image.new("RGBA", (FW * 8, FH * 6))
    done = 0
    for name, spec in mp.items():
        base = CELLS[name]
        for i, sp in enumerate(spec if isinstance(spec, list) else [spec]):
            fr = frame(sheets, sp)
            if not fr: continue
            c = base + i
            x, y = (c % 8) * FW, (c // 8) * FH
            out.paste(Image.new("RGBA", (FW, FH)), (x, y))
            out.paste(fr, (x, y))
            done += 1
    os.makedirs(os.path.dirname(out_p), exist_ok=True)
    out.save(out_p, optimize=True)
    print(f"{slug}: {done} frames")


if __name__ == "__main__":
    slugs = sys.argv[1:] or sorted(d for d in os.listdir(BODY) if os.path.isdir(os.path.join(BODY, d)))
    for s in slugs: build(s)
