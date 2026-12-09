"""Gear for the kitbash fighters: swords and clothes turned into pixel art from museum photos.

The method is codixel's: start from a reference, cut it out, put it in place at full size, and only then
turn it into pixels (average down, map onto a hue-shifted ramp, one-pixel two-colour outline). Nothing
is drawn freehand except the grip's wrap pattern, which is too fine to sample at ten pixels and is laid
out in the photo's own colours.

  python3 scripts/clash-gear.py cut      # references in art/clash/gear/ref -> cut-outs in art/clash/gear/src
  python3 scripts/clash-gear.py sheet    # preview of every asset at game size

References are CC0 or public domain, from Wikimedia Commons: see art/clash/gear/SOURCES.md.
"""
import colorsys
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEAR = os.path.join(ROOT, "art/clash/gear")
REF, SRC = os.path.join(GEAR, "ref"), os.path.join(GEAR, "src")


# ---- cutting out ---------------------------------------------------------------------------------------------------
def flood_bg(a, tol):
    """Background: everything joined to the border whose colour is within tol of the border's median."""
    H, W = a.shape[:2]
    rgb = a[..., :3].astype(int)
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(edge, 0)
    near = np.abs(rgb - bg).sum(-1) < tol
    out = np.zeros((H, W), bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if near[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if near[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and near[yy, xx] and not out[yy, xx]:
                out[yy, xx] = True; q.append((yy, xx))
    return out


def largest(m):
    """The biggest 4-connected blob of a mask."""
    H, W = m.shape
    seen = np.zeros_like(m); best = None
    for y0, x0 in zip(*np.nonzero(m)):
        if seen[y0, x0]: continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
        while q:
            y, x = q.popleft(); pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < H and 0 <= xx < W and m[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; q.append((yy, xx))
        if best is None or len(pts) > len(best): best = pts
    out = np.zeros_like(m)
    if best: ys, xs = zip(*best); out[list(ys), list(xs)] = True
    return out


def cutout(im, tol, box=None, keep_largest=True):
    if box: im = im.crop(box)
    a = np.asarray(im.convert("RGB"))
    fg = ~flood_bg(a, tol)
    if keep_largest: fg = largest(fg)
    rgba = np.dstack([a, np.where(fg, 255, 0)]).astype(np.uint8)
    out = Image.fromarray(rgba, "RGBA")
    return out.crop(out.getbbox())


def cut():
    os.makedirs(SRC, exist_ok=True)
    # blade: lying tip-right after a quarter turn; the tang (left of the habaki) is cut off
    b = Image.open(os.path.join(REF, "blade.jpg")).convert("RGB").rotate(-90, expand=True)
    b = cutout(b, 70, (0, 380, b.width, 580))
    tang = round(b.width * .235)
    b = b.crop((tang, 0, b.width, b.height)); b = b.crop(b.getbbox())
    b.save(os.path.join(SRC, "blade.png"))
    # hilt and guard off the mounted sword: the wrapped grip and the tsuba, scabbard cut away
    h = Image.open(os.path.join(REF, "hilt.jpg")).convert("RGB")
    h = h.crop((30, 80, 268, 175))
    # the grip is dark lacquer and silk with gold fittings; the cast shadow under it is a light neutral grey
    ha = np.asarray(h).astype(int); lum = ha @ np.array([.299, .587, .114]); sat = ha.max(-1) - ha.min(-1)
    fg = largest((lum < 95) | ((sat > 45) & (lum < 200)))
    h = Image.fromarray(np.dstack([ha, np.where(fg, 255, 0)]).astype(np.uint8), "RGBA"); h = h.crop(h.getbbox())
    h.save(os.path.join(SRC, "hilt.png"))
    # cape seen from the side, colour checker cropped away
    c = Image.open(os.path.join(REF, "cape.jpg")).convert("RGB")
    c = cutout(c, 60, (0, 0, int(c.width * .52), c.height))
    c.save(os.path.join(SRC, "cape.png"))
    # pleated skirt from the side: below the waistband, above the stand
    s = Image.open(os.path.join(REF, "skirt.jpg")).convert("RGB")
    s = cutout(s, 95, (int(s.width * .28), int(s.height * .17), int(s.width * .84), int(s.height * .955)))
    sa = np.asarray(s).copy(); rgb = sa[..., :3].astype(int)
    # the grey wall the skirt hangs against, where the flood could not reach it past the fur trim
    sa[(rgb.max(-1) - rgb.min(-1) < 28) & (rgb.mean(-1) > 120), 3] = 0
    s = Image.fromarray(sa, "RGBA"); s = s.crop(s.getbbox())
    s.save(os.path.join(SRC, "skirt.png"))
    # M24 rifle side-on, stock left, muzzle right, on white
    r = cutout(Image.open(os.path.join(REF, "sniper.jpg")).convert("RGB"), 60)
    r.save(os.path.join(SRC, "sniper.png"))
    # a pinafore apron laid flat (bib, straps, skirt) on white: the maid apron
    a = cutout(Image.open(os.path.join(REF, "apron.jpg")).convert("RGB"), 50)
    a.save(os.path.join(SRC, "apron.png"))
    for n in ("blade", "hilt", "cape", "skirt", "sniper", "apron"):
        print(n, Image.open(os.path.join(SRC, n + ".png")).size)


# ---- turning into pixels ---------------------------------------------------------------------------------------
def hue_ramp(rgb, n=6, spread=.62, shift=26):
    """codixel's hue-shifted ramp around one colour: darker steps lean cool, lighter steps warm,
    saturation eased off at both ends."""
    h, l, s = colorsys.rgb_to_hls(*(np.array(rgb[:3]) / 255))
    out = []
    for i in range(n):
        t = i / (n - 1) - .5  # -.5 dark .. .5 light
        ll = float(np.clip(l + t * spread * 2 * (.5 if l > .7 or l < .2 else .8), .06, .94))
        # warm is toward 60 degrees (yellow), cool toward 240 (blue): shift along the shorter way round
        tgt = 60 / 360 if t > 0 else 240 / 360
        d = ((tgt - h + .5) % 1) - .5
        hh = (h + d * min(1, abs(t) * 2) * shift / 180) % 1
        ss = float(np.clip(s * (1 - abs(t) * .35), 0, 1))
        out.append(tuple(int(v * 255) for v in colorsys.hls_to_rgb(hh, ll, ss)))
    return out


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5


def pixelize(src, w, h, ramp, lum_lo=None, lum_hi=None, dither=.6, alpha_cut=.5, rank=False):
    """Average the full-size image down to w x h (premultiplied so edges do not halo), then map each pixel's
    lightness onto the ramp, with ordered dither only near the band edges."""
    a = np.asarray(src.convert("RGBA")).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    sm = np.asarray(Image.fromarray((a * 255).astype(np.uint8), "RGBA").resize((w, h), Image.BOX)).astype(np.float32) / 255
    al = sm[..., 3]
    rgb = np.where(al[..., None] > 0, sm[..., :3] / np.maximum(al[..., None], 1e-6), 0)
    lum = rgb @ np.array([.299, .587, .114])
    solid = al > alpha_cut
    if not solid.any(): return Image.new("RGBA", (w, h))
    lo = np.percentile(lum[solid], 3) if lum_lo is None else lum_lo
    hi = np.percentile(lum[solid], 97) if lum_hi is None else lum_hi
    t = np.clip((lum - lo) / max(1e-3, hi - lo), 0, 1) * (len(ramp) - 1)
    if rank:
        # by rank, not value: black cloth photographed dark still spreads over the whole ramp, folds and all
        order = np.argsort(np.argsort(lum[solid])); t = np.zeros_like(lum)
        t[solid] = (order / max(1, solid.sum() - 1)) ** .8 * (len(ramp) - 1)
    yy, xx = np.mgrid[0:h, 0:w]
    t = t + BAYER[yy % 4, xx % 4] * dither
    idx = np.clip(np.rint(t), 0, len(ramp) - 1).astype(int)
    pal = np.array(ramp, np.uint8)
    out = np.zeros((h, w, 4), np.uint8)
    out[solid, :3] = pal[idx[solid]]; out[solid, 3] = 255
    return Image.fromarray(out, "RGBA")


def cleanup(img):
    """Lone pixels (no same-colour 4-neighbour and at most one solid neighbour) go: they read as noise."""
    a = np.asarray(img).copy(); s = a[..., 3] > 0
    H, W = s.shape
    for y in range(H):
        for x in range(W):
            if not s[y, x]: continue
            n = sum(1 for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= y + dy < H and 0 <= x + dx < W and s[y + dy, x + dx])
            if n <= 1 and (H > 3 and W > 3): a[y, x, 3] = 0
    return Image.fromarray(a, "RGBA")


def selout(img, lit, shade, dir=(-1, -1)):
    """One-pixel outline in two colours of the sprite's own ramp: lit toward the light, shade elsewhere.
    The image grows by one pixel each side."""
    a = np.asarray(img); H, W = a.shape[:2]
    s = np.zeros((H + 2, W + 2), bool); s[1:-1, 1:-1] = a[..., 3] > 0
    out = np.zeros((H + 2, W + 2, 4), np.uint8); out[1:-1, 1:-1] = a
    for y in range(H + 2):
        for x in range(W + 2):
            if s[y, x]: continue
            nb = [(dy, dx) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= y + dy < H + 2 and 0 <= x + dx < W + 2 and s[y + dy, x + dx]]
            if not nb: continue
            # the outline pixel faces the light when the sprite lies away from the light from it
            facing = any(dy == -dir[1] or dx == -dir[0] for dy, dx in nb)
            out[y, x] = (*(lit if facing else shade)[:3], 255)
    return Image.fromarray(out, "RGBA")


# ---- the assets ------------------------------------------------------------------------------------------------------
_src = {}
def src(name):
    if name not in _src: _src[name] = Image.open(os.path.join(SRC, name + ".png")).convert("RGBA")
    return _src[name]


STEEL = [(38, 42, 64), (76, 86, 112), (128, 140, 162), (178, 190, 204), (222, 228, 232), (255, 252, 240)]
DARK_STEEL = [(16, 14, 24), (34, 30, 46), (56, 50, 72), (84, 76, 104), (122, 112, 146), (170, 160, 196)]
WRAP = [(22, 18, 34), (48, 36, 58), (92, 70, 86), (150, 120, 120)]
GOLD = [(70, 40, 30), (140, 90, 40), (206, 156, 60), (250, 220, 120)]


def nearest_pal(src, w, h, pal, alpha_cut=.5):
    """Average down to w x h, then each pixel takes the nearest palette colour (for parts with more than one
    material, like a black silk wrap with gold diamonds, where one lightness ramp would mix them up)."""
    a = np.asarray(src.convert("RGBA")).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    sm = np.asarray(Image.fromarray((a * 255).astype(np.uint8), "RGBA").resize((w, h), Image.BOX)).astype(np.float32) / 255
    al = sm[..., 3]
    rgb = np.where(al[..., None] > 0, sm[..., :3] / np.maximum(al[..., None], 1e-6), 0) * 255
    P = np.array(pal, np.float32)
    d = ((rgb[..., None, :] - P[None, None]) ** 2).sum(-1)
    out = np.zeros((h, w, 4), np.uint8)
    solid = al > alpha_cut
    out[solid, :3] = P[d.argmin(-1)][solid].astype(np.uint8); out[solid, 3] = 255
    return Image.fromarray(out, "RGBA")


def rotsprite(img, deg, pivot, k=8):
    """Turn pixel art without blurring it: blow it up k times (nearest), turn it (nearest), and shrink it back
    taking the commonest colour of each k x k block, so every pixel stays a palette colour. `pivot` is followed
    through and returned in the new sprite's pixels."""
    if not deg: return img, pivot
    big = img.resize((img.width * k, img.height * k), Image.NEAREST)
    rot = big.rotate(-deg, resample=Image.NEAREST, expand=True)
    W, H = rot.width // k * k, rot.height // k * k
    a = np.asarray(rot)[:H, :W]
    blocks = a.reshape(H // k, k, W // k, k, 4).transpose(0, 2, 1, 3, 4).reshape(H // k, W // k, k * k, 4)
    key = blocks[..., 0].astype(np.int64) << 24 | blocks[..., 1].astype(np.int64) << 16 | blocks[..., 2].astype(np.int64) << 8 | blocks[..., 3]
    out = np.zeros((H // k, W // k, 4), np.uint8)
    for y in range(H // k):
        for x in range(W // k):
            kk = key[y, x]; solid = blocks[y, x, :, 3] > 0
            # a block is solid when at least 40% of it is: thin lines keep their pixels
            if solid.sum() < k * k * .4: continue
            u, c = np.unique(kk[solid], return_counts=True)
            out[y, x] = blocks[y, x][kk == u[c.argmax()]][0]
    th = np.radians(-deg)
    cx, cy = big.width / 2, big.height / 2; px, py = pivot[0] * k, pivot[1] * k
    rx = rot.width / 2 + (px - cx) * np.cos(th) + (py - cy) * np.sin(th)
    ry = rot.height / 2 - (px - cx) * np.sin(th) + (py - cy) * np.cos(th)
    return Image.fromarray(out, "RGBA"), (rx / k, ry / k)


def unbend(img, w, h, ramp):
    """A long curved thing (a blade) straightened: each column's span of solid pixels resampled to h rows,
    then averaged down to w columns and mapped on the ramp by lightness. Its curve is put back at pixel size."""
    a = np.asarray(img).astype(np.float32); H, W = a.shape[:2]
    cols = np.zeros((h * 8, W, 3), np.float32); ok = np.zeros(W, bool)
    for x in range(W):
        ys = np.nonzero(a[:, x, 3] > 128)[0]
        if len(ys) < 2: continue
        seg = a[ys.min():ys.max() + 1, x, :3]
        idx = np.linspace(0, len(seg) - 1, h * 8)
        cols[:, x] = seg[np.rint(idx).astype(int)]; ok[x] = True
    cols = cols[:, ok]
    sm = np.asarray(Image.fromarray(np.clip(cols, 0, 255).astype(np.uint8)).resize((w, h), Image.BOX)).astype(np.float32)
    lum = sm @ np.array([.299, .587, .114])
    lo, hi = np.percentile(lum, 5), np.percentile(lum, 95)
    t = np.clip((lum - lo) / max(1, hi - lo), 0, 1) * (len(ramp) - 1)
    # the cutting edge (bottom row) is always the bright one, the spine (top) a step darker: a blade reads by that
    t[-1] = np.maximum(t[-1], len(ramp) - 2); t[0] = np.minimum(t[0], len(ramp) - 3)
    yy, xx = np.mgrid[0:h, 0:w]
    idx = np.clip(np.rint(t + BAYER[yy % 4, xx % 4] * .3), 0, len(ramp) - 1).astype(int)
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = np.array(ramp, np.uint8)[idx]; out[..., 3] = 255
    # the tip: the last two columns cut back to a point
    out[0, -2:, 3] = 0; out[1, -1, 3] = 0
    return out


def mode_pal(img, w, h, pal, cover=0):
    """codixel's order for small details: map to the palette at full size, then shrink taking each block's
    commonest colour, so a pattern (the wrap's diamonds) survives instead of averaging into mud."""
    a = np.asarray(img.convert("RGBA")).astype(np.float32); H, W = a.shape[:2]
    P = np.array(pal, np.float32)
    d = ((a[..., None, :3] - P[None, None]) ** 2).sum(-1); idx = d.argmin(-1)
    idx[a[..., 3] < 128] = -1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        for x in range(w):
            blk = idx[y * H // h:(y + 1) * H // h, x * W // w:(x + 1) * W // w].ravel(); n = len(blk)
            blk = blk[blk >= 0]
            if len(blk) < 3 or len(blk) < n * cover: continue
            out[y, x, :3] = P[np.bincount(blk).argmax()]; out[y, x, 3] = 255
    return Image.fromarray(out, "RGBA")


def grip_px(hi, lh):
    """The hilt at pixel size. Fourteen wrap diamonds over ten pixels cannot be sampled, so they are laid out
    the way pixel artists abbreviate a tsuka-ito wrap: a diamond every two pixels, in the colours measured off
    the photo (its darkest silk, its gold), with the photo's tsuba as a one-pixel guard standing proud."""
    a = np.asarray(hi).astype(int); al = a[..., 3] > 128; rgb = a[..., :3][al]
    lum = rgb @ np.array([.299, .587, .114]); sat = rgb.max(-1) - rgb.min(-1)
    silk = np.median(rgb[lum < np.percentile(lum, 30)], 0)
    gold = np.median(rgb[(sat > 50) & (lum > 90)], 0) if ((sat > 50) & (lum > 90)).sum() > 10 else np.array([206, 156, 60])
    sr = hue_ramp(tuple(int(v) for v in np.maximum(silk, 30)), 4, spread=.3)
    gr = hue_ramp(tuple(int(v) for v in gold), 4, spread=.5)
    out = np.zeros((7, lh, 4), np.uint8)
    for x in range(lh - 2):
        out[2:5, x, :3] = sr[1]; out[2, x, :3] = sr[2]; out[4, x, :3] = sr[0]
        if x % 2 == 1 and 0 < x < lh - 3: out[3, x, :3] = gr[2]; out[2, x, :3] = gr[1] if x % 4 == 1 else sr[2]
        out[2:5, x, 3] = 255
    out[3, 0, :3] = gr[1]  # the pommel cap
    # tsuba: a gold bar two rows proud of the grip either side, lit on top
    out[0:7, lh - 2, :3] = gr[1]; out[0:7, lh - 2, 3] = 255; out[0:3, lh - 2, :3] = gr[2]
    out[1:6, lh - 1, :3] = gr[0]; out[1:6, lh - 1, 3] = 255
    return Image.fromarray(out, "RGBA")


_cache = {}
def sword_flat(length, dark=False):
    """The katana lying flat, tip right, as pixel art: the photo blade on a three-row steel ramp (spine, body,
    edge, so the hamon and the bright edge stay), the photo grip on wrap and gold colours, the tsuba from the
    same photo, then a two-colour outline. Returns the sprite and the grip point."""
    key = ("flat", length, dark)
    if key in _cache: return _cache[key]
    bl, hi = src("blade"), src("hilt")
    lh = max(8, round(length * .24)); lb = length - lh
    blade = Image.fromarray(unbend(bl, lb, 3, DARK_STEEL if dark else STEEL), "RGBA")
    grip = grip_px(hi, lh)
    W = lh + lb
    # a katana's curve, put back by hand at pixel size: the last third of the blade rises one or two rows
    H = 7; out = Image.new("RGBA", (W, H))
    bb = np.asarray(blade)
    for x in range(lb):
        t = x / max(1, lb - 1); up = 0
        col = Image.fromarray(bb[:, x:x + 1].copy(), "RGBA"); out.alpha_composite(col, (lh + x, 2 - min(2, up)))
    out.alpha_composite(grip, (0, 0))
    out = selout(out, (60, 52, 80), (14, 12, 22))
    res = (out, (lh * .45 + 1, 1 + 3.5))
    _cache[key] = res
    return res


def sword(length, angle, dark=False):
    """The pixel katana `length` game pixels long at `angle` degrees (0 = tip right, negative = tip up), and
    where the grip is in the returned sprite."""
    key = ("sword", length, round(angle / 5) * 5, dark)
    if key not in _cache:
        flat, grip = sword_flat(length, dark)
        _cache[key] = rotsprite(flat, round(angle / 5) * 5, grip)
    return _cache[key]


def flare(img, top=.62):
    """A skirt seen from the side flares from the waist: each row squeezed toward the middle, from `top` of
    the full width at the waistband out to all of it at the hem."""
    a = np.asarray(img); H, W = a.shape[:2]; out = np.zeros_like(a)
    for y in range(H):
        k = top + (1 - top) * (y / max(1, H - 1)) ** .8
        nw = max(1, round(W * k)); row = Image.fromarray(a[y:y + 1]).resize((nw, 1), Image.NEAREST)
        x0 = (W - nw) // 2; out[y, x0:x0 + nw] = np.asarray(row)[0]
    return Image.fromarray(out, "RGBA")


def cloth(name, h, angle, base, flip=False, width=None, anchor="top"):
    """A garment (cape, skirt) `h` game pixels tall turned by `angle` (0 = hanging straight down), shaded
    from the photo's folds on a hue-shifted ramp around `base`. Returns the sprite and its top anchor."""
    key = (name, h, round(angle / 5) * 5, tuple(base), flip, width, anchor)
    if key in _cache: return _cache[key]
    im = src(name)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    s = h / im.height
    w = width or max(2, round(im.width * s))
    pre = 3
    big = im.resize((w * pre, h * pre), Image.LANCZOS)
    if name == "skirt": big = flare(big)
    ang = round(angle / 5) * 5
    # hung from the middle of its own top edge (a cape's collar, a skirt's waistband)
    ba = np.asarray(big)[..., 3] > 0; rows = np.nonzero(ba.any(1))[0]
    top = ba[rows[0]:rows[0] + max(2, big.height // 30)]; tx = np.nonzero(top.any(0))[0]
    ax, ay = (tx.mean() if len(tx) else big.width / 2), rows[0]
    # a cape or coat hangs from its front edge (the one against the back), so the rest trails behind
    if anchor == "front": ax = tx.max() if len(tx) else big.width
    rot = big.rotate(ang, resample=Image.BICUBIC, expand=True)
    th = np.radians(ang); cx, cy = big.width / 2, big.height / 2
    rx = rot.width / 2 + (ax - cx) * np.cos(th) + (ay - cy) * np.sin(th)
    ry = rot.height / 2 - (ax - cx) * np.sin(th) + (ay - cy) * np.cos(th)
    ramp = hue_ramp(base, 5)
    px = pixelize(rot, max(1, round(rot.width / pre)), max(1, round(rot.height / pre)), ramp, dither=.45, rank=True)
    px = cleanup(px)
    out = selout(px, ramp[1], hue_ramp(base, 7, spread=.8)[0])
    res = (out, (rx / pre + 1, ry / pre + 1))
    _cache[key] = res
    return res


GUNMETAL = [(14, 14, 22), (34, 34, 46), (58, 58, 74), (92, 92, 112), (140, 140, 162)]


def sniper(length=30):
    """The M24 at pixel size: the photo mapped onto a gunmetal ramp at full size, shrunk by each block's
    commonest colour (so the scope, bolt and barrel keep their shapes), outlined, plus a lens glint."""
    im = src("sniper")
    h = max(5, round(im.height * length / im.width))
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    lum = a[..., :3] @ np.array([.299, .587, .114])
    solid = a[..., 3] > 128
    lo, hi = np.percentile(lum[solid], 4), np.percentile(lum[solid], 98)
    t = np.clip((lum - lo) / max(1, hi - lo), 0, 1) * (len(GUNMETAL) - 1)
    rgb = np.array(GUNMETAL, np.float32)[np.rint(t).astype(int)]
    mapped = Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8), "RGBA")
    px = mode_pal(mapped, length, h, GUNMETAL, cover=.3)
    # the scope lens catches the light
    pa = np.asarray(px).copy(); ys, xs = np.nonzero(pa[..., 3] > 0)
    top = ys.min(); row = np.nonzero(pa[top, :, 3] > 0)[0]
    if len(row): pa[top, row.max(), :3] = (150, 220, 255)
    px = Image.fromarray(pa, "RGBA")
    out = selout(px, GUNMETAL[2], (6, 6, 10))
    return out


def sheet():
    tiles = []
    for ang in (-60, -30, 0, 20):
        tiles.append(sword(40, ang)[0]); tiles.append(sword(40, ang, dark=True)[0])
    for base in ((40, 120, 70), (200, 40, 40), (230, 230, 240)):
        for ang in (0, 35): tiles.append(cloth("cape", 44, ang, base)[0])
        tiles.append(cloth("skirt", 18, 0, base)[0])
    W = sum(t.width + 4 for t in tiles); H = max(t.height for t in tiles)
    c = Image.new("RGBA", (W, H), (40, 26, 74, 255)); x = 0
    for t in tiles: c.alpha_composite(t, (x, 0)); x += t.width + 4
    c = c.resize((c.width * 4, c.height * 4), Image.NEAREST)
    p = sys.argv[2] if len(sys.argv) > 2 else "/tmp/gear.png"
    c.save(p); print(p)


if __name__ == "__main__":
    {"cut": cut, "sheet": sheet}[sys.argv[1]]()
