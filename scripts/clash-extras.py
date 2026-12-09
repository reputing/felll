"""Art for the fighters we added on top of the roster pack (art/clash/extra-forms.json), made from a pack fighter of
the same series so they match the rest: every image of the base form copied, hair and outfit hues moved.

    python3 scripts/clash-extras.py

LLENN and Pitohui come from Sinon (Gun Gale Online): her rifle frames, strips, cut-in and ultimate, recoloured.
Run it after scripts/clash-import.py, which rewrites the base forms.
"""
import colorsys
import json
import os
import shutil

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = os.path.join(ROOT, "public/clash/f")

# slug: (base slug, [(hue range of the base's colour, target hue, saturation, lightness factor)])
EXTRAS = {
    # Sinon's teal hair -> soft pink; her green fatigues -> LLENN's pink combat suit
    "llenn": ("sinon", [((185, 222), 340, .55, 1.05), ((140, 185), 330, .5, 1.08)]),
    # hair -> near-black navy; fatigues -> dark navy suit
    "pitohui": ("sinon", [((185, 222), 238, .35, .55), ((140, 185), 232, .32, .62)]),
}
FILES = ("sheet.png", "atk.png", "cutin.png", "ult.png", "entr.png", "home.png")


def recolour(path, rules):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3] / 255
    mx, mn = rgb.max(-1), rgb.min(-1); l = (mx + mn) / 2; d = mx - mn
    s = np.where(d == 0, 0, d / np.maximum(1e-6, 1 - np.abs(2 * l - 1)))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) * 60
    h = np.where(d == 0, 0, h)
    out = a.copy()
    # the outline and near-greys (the rifle's metal) keep their colour: only coloured, not-too-dark pixels move
    base = (a[..., 3] > 0) & (s > .1) & (l > .2)
    for (h0, h1), th, ts, lk in rules:
        m = base & (h >= h0) & (h < h1)
        if not m.any(): continue
        for y, x in zip(*np.nonzero(m)):
            rr, gg, bb = colorsys.hls_to_rgb(th / 360, float(np.clip(l[y, x] * lk, .05, .93)), ts)
            out[y, x, :3] = (rr * 255, gg * 255, bb * 255)
    Image.fromarray(out.astype(np.uint8), "RGBA").save(path, optimize=True)


def main():
    roster = json.load(open(os.path.join(ROOT, "public/clash/roster.json")))
    by = {f["s"]: f for f in roster["forms"]}
    for slug, (base, rules) in EXTRAS.items():
        src, dst = os.path.join(F, base), os.path.join(F, slug)
        os.makedirs(dst, exist_ok=True)
        for fn in FILES:
            if os.path.exists(os.path.join(src, fn)):
                shutil.copy(os.path.join(src, fn), os.path.join(dst, fn)); recolour(os.path.join(dst, fn), rules)
            elif os.path.exists(os.path.join(dst, fn)):
                os.remove(os.path.join(dst, fn))
        # its animations now come from the base form: take its timings and attack rows too
        if slug in by and base in by:
            for k in ("u", "e", "h", "a"):
                if k in by[base]: by[slug][k] = by[base][k]
        print(slug)
    json.dump(roster, open(os.path.join(ROOT, "public/clash/roster.json"), "w"), separators=(",", ":"))
    ex = os.path.join(ROOT, "art/clash/extra-forms.json")
    if os.path.exists(ex):
        e = json.load(open(ex))
        for f in e:
            if f["s"] in by: f.update({k: by[f["s"]][k] for k in ("u", "e", "h", "a") if k in by[f["s"]]})
        json.dump(e, open(ex, "w"), indent=1)


main()
