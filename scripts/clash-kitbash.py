#!/usr/bin/env python3
"""Build every fighter's body from real art: the drawn Goku pose sheets, recoloured to the fighter's
outfit, with the fighter's own drawn head icon in place of Goku's head.

    python3 scripts/clash-kitbash.py              # every form with an icon and no sheets of its own
    python3 scripts/clash-kitbash.py naruto luffy # some

Nothing here is drawn in code. The body is the Goku art (art/clash/body/gokubase), the head is the form's
icon sheet (art/clash/icons), and the outfit colours are measured off the form's original pack sprite.
A form with its own pose sheets in art/clash/body/<slug> is left to clash-body.py, so drawn bodies win.

Per template pose, at full resolution, before anything is scaled:
  1. Goku's head is found as his hair mass (the biggest dark blob once the 1px outlines are eroded away)
     plus the skin under it, and cleared.
  2. Body pixels are recoloured by class: the orange gi takes the outfit's main colour, the blue under-
     shirt, belt, wristbands and boots its second colour, skin the face colour measured on the icon.
     Each pixel keeps its lightness offset from the class's own middle, so the drawn shading survives.
  3. The icon is fitted into the box the hair and face filled, bottom on the chin line.
Then the pose goes through clash-body.py's scale and anchor, so these sit exactly like the drawn ones.
"""
import colorsys, importlib.util, io, json, os, subprocess, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _mod(name, file):
    sp = importlib.util.spec_from_file_location(name, os.path.join(ROOT, "scripts", file))
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


cb, ci = _mod("cb", "clash-body.py"), _mod("ci", "clash-icons.py")
TEMPLATE = "gokubase"
ROSTER = json.load(open(os.path.join(ROOT, "public/clash/roster.json")))
PAL_FILE = os.path.join(ROOT, "art/clash/kitbash-palettes.json")
# The pack sheets before any body art replaced them, for measuring outfit colours.
PACK_REV = "e409d4d"


def hls(a):
    """Per-pixel hue (deg), lightness, saturation of an (..., 3) uint8 array."""
    f = a[..., :3].astype(np.float32) / 255
    mx, mn = f.max(-1), f.min(-1); l = (mx + mn) / 2; d = mx - mn
    s = np.where(d == 0, 0, d / np.maximum(1e-6, 1 - np.abs(2 * l - 1)))
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    h = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) * 60
    return np.where(d == 0, 0, h), l, np.clip(s, 0, 1)


def hls_to_rgb(h, l, s):
    """colorsys.hls_to_rgb for one hue and saturation over an array of lightness."""
    q = np.where(l < .5, l * (1 + s), l + s - l * s); p = 2 * l - q
    def ch(t):
        t = t % 1
        return np.where(t < 1 / 6, p + (q - p) * 6 * t, np.where(t < .5, q, np.where(t < 2 / 3, p + (q - p) * (2 / 3 - t) * 6, p)))
    return np.stack([ch(h + 1 / 3), ch(h), ch(h - 1 / 3)], -1)


def classes(a):
    """Template pixel classes: 0 other (outline, hair, effects), 1 gi, 2 under-layer blue, 3 skin."""
    h, l, s = hls(a)
    warm = (h >= 5) & (h <= 45) & (s > .45)
    cls = np.zeros(a.shape[:2], np.uint8)
    cls[warm & (l < .64) & (l > .14)] = 1
    cls[(h >= 190) & (h <= 250) & (l > .07) & (l < .6) & (s > .3)] = 2
    cls[warm & (l >= .64)] = 3
    return cls


def erode(m, n=1):
    for _ in range(n):
        m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    return m


def dilate(m, n=1):
    for _ in range(n):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def blobs(m):
    """Connected components of a mask, biggest first, as lists of (y, x)."""
    left = m.copy(); h, w = m.shape; out = []
    for y0, x0 in zip(*np.nonzero(m)):
        if not left[y0, x0]: continue
        comp, todo = [], [(y0, x0)]; left[y0, x0] = False
        while todo:
            y, x = todo.pop(); comp.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and left[yy, xx]: left[yy, xx] = False; todo.append((yy, xx))
        out.append(comp)
    return sorted(out, key=len, reverse=True)


def find_head(cell):
    """(clear mask, box x0, y0, x1, y1) of Goku's head in a template pose, or None."""
    a = np.asarray(cell)
    solid = a[..., 3] > 0
    h, l, s = hls(a)
    dark = solid & (l < .32) & ((s < .35) | (l < .1))
    core = erode(dark, 2)
    bl = blobs(core)
    if not bl or len(bl[0]) < 200: return None
    hair = np.zeros_like(solid)
    ys, xs = zip(*bl[0]); hair[list(ys), list(xs)] = True
    hair = dilate(hair, 2) & dark
    hair = dilate(hair, 3) & solid & (classes(a) == 0) | hair  # the hair's own outline and grey shine
    ys, xs = np.nonzero(hair)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # face: skin touching the hair, not far below it
    skin = (classes(a) == 3) & solid
    reach = np.zeros_like(solid); hh = y1 - y0
    reach[y0:min(a.shape[0], y1 + int(hh * .35)), max(0, x0 - 4):x1 + 4] = True
    face = np.zeros_like(solid)
    for comp in blobs(skin & reach):
        cy, cx = zip(*comp)
        m = np.zeros_like(solid); m[list(cy), list(cx)] = True
        if (dilate(m, 3) & hair).any() and len(comp) < hh * hh * .6: face |= m
    head = hair | face
    if face.any():
        fy = np.nonzero(face)[0]; y1 = max(y1, fy.max() + 1)
        fx = np.nonzero(face)[1]; x0, x1 = min(x0, fx.min()), max(x1, fx.max() + 1)
    head = dilate(head, 2) & solid & ~(dilate((classes(a) == 1) | (classes(a) == 2), 1) & ~dilate(head, 1))
    return head, (x0, y0, x1, y1)


_tpl = None
def template():
    """Template sheets with each pose's head found once."""
    global _tpl
    if _tpl is None:
        sheets = cb.load(TEMPLATE)
        heads = {k: {rc: find_head(c) for rc, c in g.items() if rc != "scale"} for k, g in sheets.items()}
        _tpl = sheets, heads
    return _tpl


_icons = None
def icons():
    """Form index -> keyed full-resolution head icon (RGBA, cropped)."""
    global _icons
    if _icons is not None: return _icons
    d = os.path.join(ROOT, "art/clash/icons")
    order = json.load(open(os.path.join(d, "order.json")))
    _icons = {}
    for f in sorted(os.listdir(d)):
        if not f.startswith("block-"): continue
        blk = int(f[6:8]); ids = order.get(f, list(range(blk * 16, blk * 16 + 16)))
        for i, c in zip(ids, ci.cells(Image.open(os.path.join(d, f)).convert("RGB"))):
            if i is None or i < 0: continue
            px = np.array(c).astype(int); r, g, b = px[..., 0], px[..., 1], px[..., 2]
            key = ci.border_fill((r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90))
            rgba = np.dstack([px, np.where(key, 0, 255)]).astype(np.uint8)
            bb = Image.fromarray(rgba, "RGBA").getbbox()
            if bb: _icons[i] = Image.fromarray(rgba, "RGBA").crop(bb)
    return _icons


def pack_sheet(slug):
    try:
        raw = subprocess.run(["git", "show", f"{PACK_REV}:public/clash/f/{slug}/sheet.png"], cwd=ROOT, capture_output=True, check=True).stdout
        return Image.open(io.BytesIO(raw)).convert("RGBA")
    except Exception:
        return Image.open(os.path.join(ROOT, "public/clash/f", slug, "sheet.png")).convert("RGBA")


def pack_head(slug):
    """Stand-in head for a form with no icon yet: the head off its pack sprite's idle frame, blown up
    to icon size (nearest, so it scales back down to the same pixels)."""
    fr = pack_sheet(slug).crop((0, 0, 64, 72))
    bb = fr.getbbox()
    if not bb: return None
    head = fr.crop((bb[0], bb[1], bb[2], bb[1] + round((bb[3] - bb[1]) * .36)))
    hb = head.getbbox()
    if not hb: return None
    head = head.crop(hb)
    return head.resize((head.width * 5, head.height * 5), Image.NEAREST)


def face_colour(icon):
    """The face: the commonest skin-ish colour in the icon's lower middle."""
    a = np.asarray(icon)
    H, W = a.shape[:2]
    reg = a[int(H * .45):int(H * .8), int(W * .3):int(W * .7)]
    px = reg[reg[..., 3] > 0][:, :3]
    if not len(px): return (240, 190, 150)
    h, l, s = hls(px[None])
    ok = (l[0] > .45) & (l[0] < .92)
    px = px[ok] if ok.sum() > 10 else px
    q = (px // 16).astype(int)
    keys, cnt = np.unique(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2], return_counts=True)
    k = keys[cnt.argmax()]; sel = px[(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]) == k]
    return tuple(int(v) for v in sel.mean(0))


def outfit(slug, skin):
    """Main and second outfit colours off the pack sprite's idle frame, below the head."""
    a = np.asarray(pack_sheet(slug).crop((0, 0, 64, 72)))
    bb = Image.fromarray(a).getbbox() or (0, 0, 64, 72)
    top = bb[1] + int((bb[3] - bb[1]) * .3)
    px = a[top:bb[3]][a[top:bb[3], :, 3] > 0][:, :3].astype(int)
    h, l, s = hls(px[None]); h, l, s = h[0], l[0], s[0]
    sk = np.array(skin)
    # not the pack's dark outline, not skin (the pack's own skin tone differs from the icon's)
    skinlike = (h >= 5) & (h <= 40) & (l > .6) & (s < .85) & (s > .2)
    keep = ~((l < .27) & (s < .35)) & (l > .06) & (l < .95) & ~skinlike & (np.abs(px - sk).sum(1) > 60)
    px, h, l, s = px[keep], h[keep], l[keep], s[keep]
    if not len(px): return [(200, 60, 60), (60, 60, 90)]
    # group by hue (greys in their own bins by lightness), commonest group first
    grp = np.where(s < .18, 100 + (l * 4).astype(int), (h // 30).astype(int))
    keys, cnt = np.unique(grp, return_counts=True)
    order = keys[np.argsort(-cnt)]
    cols = [tuple(int(v) for v in np.median(px[grp == k], 0)) for k in order]
    main = cols[0]
    second = next((c for c in cols[1:] if np.abs(np.array(c) - main).sum() > 90), None)
    if second is None:
        hh, ll, ss = colorsys.rgb_to_hls(*(np.array(main) / 255))
        second = tuple(int(v * 255) for v in colorsys.hls_to_rgb(hh, max(.12, ll * .55), ss))
    return [main, second]


# middle lightness of each template class, so a pixel's offset from it is its shading
CLASS_MID = {1: .47, 2: .2, 3: .76}


def recolour(cell, pal):
    a = np.asarray(cell).copy()
    cls = classes(a)
    h, l, s = hls(a)
    for c, tgt in pal.items():
        m = cls == c
        if not m.any(): continue
        th, tl, ts = colorsys.rgb_to_hls(*(np.array(tgt) / 255))
        nl = np.clip(tl + (l[m] - CLASS_MID[c]) * (1.1 if c != 2 else 1.6), .04, .97)
        out = hls_to_rgb(th, nl, ts) * 255
        a[m, :3] = out.astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def put_head(cell, head, icon):
    if head is None: return cell
    mask, (x0, y0, x1, y1) = head
    a = np.asarray(cell).copy(); a[mask] = 0
    out = Image.fromarray(a, "RGBA")
    bw, bh = x1 - x0, y1 - y0
    k = min(bw * 1.05 / icon.width, bh * 1.08 / icon.height)
    w, h = max(1, round(icon.width * k)), max(1, round(icon.height * k))
    ic = icon.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
    out.alpha_composite(ic, (max(0, round((x0 + x1) / 2 - w / 2)), max(0, y1 - h)))
    return out


# ---- body types --------------------------------------------------------------------------------------------------
# The drawn body is Goku's. Other builds are his pixels moved, never redrawn: below the chin each row is squeezed or
# widened around the body's axis, and an adult woman's chest is a small lens warp of the drawn torso, so the
# shading and outline are still the drawn ones. Poses that are not upright (dashes, flying) keep only the head swap.
FEM_ADULT = {"Android 18", "Nami", "Boa Hancock", "Tatsumaki", "Rukia", "Shinobu", "Mikasa", "Jolyne", "Makima", "Power",
             "Erza", "Faye Valentine", "C.C.", "Artoria", "Aqua", "Darkness", "Yor Forger", "Hina", "Lynn May",
             "Aya Kurogane", "Mara Voss", "Rika Vale", "Imani Reed"}
# teen characters get the feminine build but no chest shaping
FEM_YOUNG = {"Sakura", "Hinata", "Nobara", "Maki", "Uraraka", "Nezuko", "Asuna", "Sinon", "Lucy", "Rei Ayanami", "Asuka",
             "Kagome", "Rem", "Emilia", "Megumin", "Frieren", "Fern", "Sailor Moon", "Momo", "Chocola", "Vanilla", "Azuki",
             "Maple", "Cinnamon", "Coconut", "Poppy Bell", "Reina Wren", "Mina Quill", "Iris Rowan"}
HEAVY = {"All Might", "Kenpachi", "Reiner", "Endeavor", "Jiraiya", "Meruem", "Garou", "Alphonse", "Scar"}
KID_FORMS = {"kidgohan"}

# row-width profiles from the chin (t=0) to the feet (t=1), as (t, x scale)
PROFILES = {
    "fem": [(0, .82), (.12, .8), (.32, .72), (.5, .98), (.62, .96), (.8, .86), (1, .86)],
    "heavy": [(0, 1.18), (.15, 1.2), (.4, 1.14), (.6, 1.08), (1, 1.04)],
}


def build_of(i):
    f = ROSTER["forms"][i]; name = ROSTER["chars"][f["c"]]["n"]
    if f["s"] in KID_FORMS: return "kid"
    if name in FEM_ADULT: return "femb"
    if name in FEM_YOUNG: return "fem"
    if name in HEAVY or "muscle" in f["s"]: return "heavy"
    return "base"


def reshape(cell, head, kind):
    if kind == "base" or head is None: return cell, 0
    a = np.asarray(cell); H, W = a.shape[:2]
    bb = Image.fromarray(a).getbbox()
    if not bb: return cell, 0
    _, (hx0, hy0, hx1, hy1) = head
    upright = (bb[3] - bb[1]) > (bb[2] - bb[0]) * .85 and hy1 < bb[1] + (bb[3] - bb[1]) * .5
    if not upright: return cell, 0
    chin, feet, cx = hy1, bb[3], (hx0 + hx1) / 2
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    sy, sx = ys.copy(), xs.copy()
    below = ys >= chin
    t = np.clip((ys - chin) / max(1, feet - chin), 0, 1)
    if kind == "kid":
        # a shorter body under the same big head: everything below the chin squashed to 80%, feet kept on the floor
        body = Image.fromarray(a).crop((0, chin, W, feet)); nh = max(1, round(body.height * .8))
        out = Image.new("RGBA", (W, H)); top = Image.fromarray(a).crop((0, 0, W, chin))
        out.paste(body.resize((W, nh), Image.NEAREST), (0, feet - nh))
        out.alpha_composite(top, (0, feet - nh - chin))
        return out, feet - nh - chin
    prof = PROFILES["fem" if kind.startswith("fem") else kind]
    tt, ss = zip(*prof); scale = np.interp(t, tt, ss).astype(np.float32)
    # blend the first few pixels under the chin so the neck does not step
    blend = np.clip((ys - chin) / 6, 0, 1); scale = 1 + (scale - 1) * blend
    sx = np.where(below, cx + (xs - cx) / scale, xs)
    if kind == "femb":
        # chest: a soft lens over the front of the torso, a little under the chin and toward the facing side
        hw, hh = hx1 - hx0, hy1 - hy0
        ccx, ccy, R = cx + hw * .16, chin + hh * .55, hw * .42
        dx, dy = sx - ccx, sy - ccy; r = np.sqrt(dx * dx + (dy * 1.25) ** 2) / R
        k = np.where(r < 1, 1 - .32 * (1 - r * r), 1)
        sx, sy = ccx + dx * k, ccy + dy * k
    xi, yi = np.rint(sx).astype(int), np.rint(sy).astype(int)
    ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
    out = np.zeros_like(a); out[ok] = a[yi[ok], xi[ok]]
    return Image.fromarray(out, "RGBA"), 0


def build(i):
    slug = ROSTER["forms"][i]["s"]
    if os.path.isdir(os.path.join(cb.BODY, slug)): return False
    ic = icons().get(i)
    # pack_head(slug) can stand in, but a 12px sprite head blown up next to drawn art looks
    # worse than the old sprite, so a form waits for its icon instead
    if ic is None: return False
    pals = json.load(open(PAL_FILE)) if os.path.exists(PAL_FILE) else {}
    if slug not in pals:
        skin = face_colour(ic)
        pals[slug] = {"skin": skin, "outfit": outfit(slug, skin)}
        json.dump(pals, open(PAL_FILE, "w"), indent=0)
    p = pals[slug]
    pal = {1: tuple(p["outfit"][0]), 2: tuple(p["outfit"][1]), 3: tuple(p["skin"])}
    sheets, heads = template()
    kind = build_of(i)
    mine = {}
    for k, g in sheets.items():
        mine[k] = {"scale": g["scale"]}
        for rc, c in g.items():
            if rc == "scale": continue
            body, dy = reshape(c, heads[k][rc], kind)
            hd = heads[k][rc]
            if hd and dy:  # the kid build moved the head down with the body
                m, (x0, y0, x1, y1) = hd; hd = (np.roll(m, dy, 0), (x0, y0 + dy, x1, y1 + dy))
            mine[k][rc] = put_head(recolour(body, pal), hd, ic)
    mp = dict(cb.DEFAULT_MAP); mp.update(json.load(open(os.path.join(cb.BODY, TEMPLATE, "map.json"))))
    out = Image.new("RGBA", (cb.FW * 8, cb.FH * 6))
    for name, spec in mp.items():
        for j, sp in enumerate(spec if isinstance(spec, list) else [spec]):
            fr = cb.frame(mine, sp)
            if fr is None: continue
            c = cb.CELLS[name] + j
            out.paste(fr, ((c % 8) * cb.FW, (c // 8) * cb.FH))
    out.save(os.path.join(ROOT, "public/clash/f", slug, "sheet.png"), optimize=True)
    print(slug)
    return True


if __name__ == "__main__":
    forms = ROSTER["forms"]
    slugs = [f["s"] for f in forms]
    want = sys.argv[1:]
    todo = [slugs.index(s) for s in want] if want else range(len(forms))
    n = sum(build(i) for i in todo)
    print(f"{n} sheets")
