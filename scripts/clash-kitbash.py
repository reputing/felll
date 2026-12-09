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
        faces = {}
        for k, g in sheets.items():
            faces[k] = {}
            for rc, c in g.items():
                if rc == "scale" or not heads[k][rc]: continue
                m = heads[k][rc][0] & (classes(np.asarray(c)) == 3)
                bb = Image.fromarray((m * 255).astype(np.uint8)).getbbox()
                faces[k][rc] = bb
        _tpl = sheets, heads, faces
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
            # bits not joined to the head (a frame line along the icon's edge, stray marks) go: only blobs of
            # some size survive, so earrings and loose hair strands stay
            fg = ~key; keep = np.zeros_like(fg)
            for bl_ in blobs(fg):
                if len(bl_) < max(40, fg.sum() * .01): break
                ys_, xs_ = zip(*bl_)
                if (max(xs_) - min(xs_) < 4 or max(ys_) - min(ys_) < 4) and len(bl_) < fg.sum() * .05: continue
                keep[list(ys_), list(xs_)] = True
            rgba = np.dstack([px, np.where(keep, 255, 0)]).astype(np.uint8)
            bb = Image.fromarray(rgba, "RGBA").getbbox()
            if bb: _icons[i] = Image.fromarray(rgba, "RGBA").crop(bb)
    # forms the icon pack missed: a stand-in made from a look-alike's icon, hair recoloured to this form's own
    # hair (measured off its pack sprite), so it matches the rest of the drawn heads
    slugs0 = [f["s"] for f in ROSTER["forms"]]
    for slug, donor in STAND_IN.items():
        if slug in slugs0 and donor in slugs0 and slugs0.index(donor) in _icons and slugs0.index(slug) not in _icons:
            d_ = _icons[slugs0.index(donor)]
            same = ROSTER["forms"][slugs0.index(slug)]["c"] == ROSTER["forms"][slugs0.index(donor)]["c"]
            # another form of the same character already has the right hair: its icon as is
            _icons[slugs0.index(slug)] = d_ if same else recolour_hair(d_, STAND_HAIR.get(slug) or pack_hair(slug), STAND_SKIN.get(slug))
    # fighters added after the pack (LLENN, Pitohui): their heads are art/clash/icons/extra/<slug>.png
    ex = os.path.join(d, "extra"); slugs = [f["s"] for f in ROSTER["forms"]]
    for f in sorted(os.listdir(ex)) if os.path.isdir(ex) else []:
        if f[:-4] in slugs: _icons[slugs.index(f[:-4])] = Image.open(os.path.join(ex, f)).convert("RGBA")
    return _icons


STAND_IN = {"madarasixpathsmadara": "madara", "erzaheavenswheelarmor": "erza", "yunospiritofzephyr": "yuno",
            "reiayanamiplugsuit": "rukiashikai", "reiayanamiunitzerozero": "rukiashikai", "cinnamon": "chocola", "coconut": "vanilla",
            "whis": "gojosixeyesopen", "ayakurogane": "mikasa", "maravoss": "yorforgercivilian", "rikavale": "nami", "imanireed": "rukiashikai",
            "poppybell": "sakura", "reinawren": "asuna", "minaquill": "kagome", "irisrowan": "emilia"}
STAND_SKIN = {"whis": (150, 170, 220)}
# where the pack sprite's top is not hair (a helmet, a hood), the canon colour
STAND_HAIR = {"reiayanamiplugsuit": (150, 190, 230), "reiayanamiunitzerozero": (150, 190, 230), "whis": (235, 235, 245)}


def pack_hair(slug):
    """The hair colour on a form's pack sprite: the commonest non-outline, non-skin colour in the top fifth of its idle pose."""
    a = np.asarray(pack_sheet(slug).crop((0, 0, 64, 72)))
    bb = Image.fromarray(a).getbbox() or (0, 0, 64, 72)
    top = a[bb[1]:bb[1] + max(3, (bb[3] - bb[1]) // 5)]
    px = top[top[..., 3] > 0][:, :3].astype(int)
    h, l, s = hls(px[None]); h, l, s = h[0], l[0], s[0]
    keep = (l > .12) & ~((h >= 5) & (h <= 40) & (l > .6) & (s > .2) & (s < .85))
    px = px[keep] if keep.sum() > 4 else px
    q = px // 24; k = q[:, 0] * 4096 + q[:, 1] * 64 + q[:, 2]
    u, c = np.unique(k, return_counts=True)
    return tuple(int(v) for v in px[k == u[c.argmax()]].mean(0))


def recolour_hair(icon, hair, skin=None):
    """An icon with its hair (the opaque pixels that are not face skin, eye whites or outline) moved to `hair`'s hue,
    saturation and lightness, keeping each pixel's shading offset; with `skin`, the face takes that tone too."""
    a = np.asarray(icon).astype(np.float32).copy()
    sk = np.array(face_colour(icon), np.float32)
    h, l, s = hls(a.astype(np.uint8))
    face = np.abs(a[..., :3] - sk).sum(-1) < 100
    hairm = (a[..., 3] > 0) & ~face & (l > .1) & (l < .9)
    th, tl, ts = colorsys.rgb_to_hls(*(np.array(hair) / 255))
    lm = float(np.median(l[hairm])) if hairm.any() else .5
    ll = np.clip(tl + (l - lm) * .9, .06, .92)
    a[hairm, :3] = hls_to_rgb(th, ll[hairm], ts) * 255
    if skin:
        sh_, _, ss_ = colorsys.rgb_to_hls(*(np.array(skin) / 255)); fm = face & (a[..., 3] > 0)
        a[fm, :3] = hls_to_rgb(sh_, np.clip(l[fm], .25, .9), ss_) * 255
    return Image.fromarray(a.astype(np.uint8), "RGBA")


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


def runs(m):
    """Per row of a mask: (row, first x, last x) for rows that have any."""
    out = []
    for y in range(m.shape[0]):
        xs = np.nonzero(m[y])[0]
        if len(xs): out.append((y, xs.min(), xs.max() + 1))
    return out


_fit = {}
def icon_fit(icon):
    """The icon's face: width, centre x and chin row, and the icon with collar and shoulders trimmed off
    (below the chin only hair stays, so long hair still falls past the shoulders)."""
    key = id(icon)
    if key in _fit: return _fit[key]
    a = np.asarray(icon).astype(int); H, W = a.shape[:2]
    # hair first (commonest colour of the top quarter), then skin as the commonest light warm colour
    # well away from it: pink and red hair is itself skin-ish and swallowed the face before
    tq = a[:max(1, H // 4)]; hp = tq[tq[..., 3] > 0][:, :3]
    hair0 = np.median(hp, 0) if len(hp) else np.array([0, 0, 0])
    op = a[int(H * .3):][a[int(H * .3):, :, 3] > 0][:, :3]
    hh, ll, ss = hls(op[None]); hh, ll, ss = hh[0], ll[0], ss[0]
    cand = op[(ll > .55) & (ll < .93) & ((hh < 50) | (hh > 340)) & (np.abs(op - hair0).sum(1) > 100)]
    if len(cand) > 40:
        q = cand // 16; kk = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
        u, cn = np.unique(kk, return_counts=True); skin = cand[kk == u[cn.argmax()]].mean(0)
    else:
        skin = np.array(face_colour(icon))
    near = (np.abs(a[..., :3] - skin).sum(-1) < 70) & (a[..., 3] > 0)
    bl = blobs(near)
    res = None
    if bl and len(bl[0]) > 30:
        m = np.zeros((H, W), bool); ys, xs = zip(*bl[0]); m[list(ys), list(xs)] = True
        rr = runs(m)
        widths = np.array([x1 - x0 for _, x0, x1 in rr])
        top = rr[:max(1, int(len(rr) * .7))]
        fw = float(np.percentile([x1 - x0 for _, x0, x1 in top], 75))
        imax = int(np.argmax(widths)); chin = rr[-1][0]
        for j in range(imax, len(rr)):
            if widths[j] < fw * .55: chin = rr[j][0]; break
        fcx = float(np.mean([(x0 + x1) / 2 for _, x0, x1 in top]))
        # hair colour: commonest non-skin colour in the top quarter
        tq = a[:max(1, H // 4)]; px = tq[(tq[..., 3] > 0) & ~near[:max(1, H // 4)]][:, :3]
        hair = np.median(px, 0) if len(px) else np.array([0, 0, 0])
        t = a.copy(); below = np.zeros((H, W), bool); below[chin + 3:] = True
        keep = (np.abs(a[..., :3] - hair).sum(-1) < 120) | (a[..., :3].max(-1) < 60)
        t[below & ~keep, 3] = 0
        if chin < H * .5 or not (W * .28 < fw < W * .8): res = None
        else: res = (fw, fcx, chin, Image.fromarray(t.astype(np.uint8), "RGBA"))
    _fit[key] = res
    return res


def put_head(cell, head, icon, face=None, kfix=None):
    if head is None: return cell
    mask, (x0, y0, x1, y1) = head
    a = np.asarray(cell).copy(); a[mask] = 0
    out = Image.fromarray(a, "RGBA")
    bw, bh = x1 - x0, y1 - y0
    k0 = min(bw * 1.05 / icon.width, bh * 1.08 / icon.height)
    fit = icon_fit(icon)
    if fit and face:
        # match the icon's face to Goku's face: same width, chin on chin, face centre over face centre
        fw, fcx, chin, ic0 = fit
        gx0, gy0, gx1, gy1 = face
        k = kfix if kfix else float(np.clip((gx1 - gx0) / fw, k0 * .95, k0 * 1.3))
        w, h = max(1, round(ic0.width * k)), max(1, round(ic0.height * k))
        ic = ic0.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
        px, py = round((gx0 + gx1) / 2 - fcx * k), round(gy1 - chin * k)
        # seat it: the chin must reach the top of what is left of the body under the face, or the head floats
        # over a gap where Goku's neck and jaw were cleared
        cols = a[:, max(0, int(gx0)):max(1, int(gx1)), 3] > 0
        rows = np.nonzero(cols[int(gy0):].any(1))[0]
        if len(rows):
            neck_top = int(gy0) + rows[0]
            py += max(0, neck_top - 1 - (py + round(chin * k)))
        out.alpha_composite(ic, (px, py))
        return out
    w, h = max(1, round(icon.width * k0)), max(1, round(icon.height * k0))
    ic = icon.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
    out.alpha_composite(ic, (max(0, round((x0 + x1) / 2 - w / 2)), max(0, y1 - h)))
    return out


# ---- body types --------------------------------------------------------------------------------------------------
# The drawn body is Goku's. Other builds are his pixels moved, never redrawn: below the chin each row is squeezed or
# widened around the body's axis, and an adult woman's chest is a small lens warp of the drawn torso, so the
# shading and outline are still the drawn ones. Poses that are not upright (dashes, flying) keep only the head swap.
FEM_ADULT = {"Pitohui", "Android 18", "Nami", "Boa Hancock", "Tatsumaki", "Rukia", "Shinobu", "Mikasa", "Jolyne", "Makima", "Power",
             "Erza", "Faye Valentine", "C.C.", "Artoria", "Aqua", "Darkness", "Yor Forger", "Hina", "Lynn May",
             "Aya Kurogane", "Mara Voss", "Rika Vale", "Imani Reed"}
# teen characters get the feminine build but no chest shaping
FEM_YOUNG = {"LLENN", "Sakura", "Hinata", "Nobara", "Maki", "Uraraka", "Nezuko", "Asuna", "Sinon", "Lucy", "Rei Ayanami", "Asuka",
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


# ---- effects and weapons ----------------------------------------------------------------------------------------
ELEM = {"fire": (10, .85), "ice": (195, .8), "thunder": (52, .95), "wind": (150, .6), "earth": (32, .6), "shadow": (275, .6),
        "light": (48, .9), "water": (215, .8), "plasma": (320, .8), "nature": (110, .65)}
# Goku's ki in his hands (charge, blast, Kamehameha, Spirit Bomb): fighters who do not throw ki lose it
KI_CELLS = {("b", "10"), ("b", "11"), ("d", "02"), ("d", "13"), ("c", "02"), ("c", "03"), ("a", "02"), ("a", "03")}
KI_ARCHS = {"ki", "mage", "dark", "light"}
# and their specials and ultimates use other drawn poses: a power-up roar, a lunge, a palm strike with a wave
NO_KI_MAP = {"specialWind": "b10", "specialGo": "a23", "ultWind": "d03", "ultGo": "d11", "kiCharge": "b10", "kiFire": "b11"}


def effects(cell, elem, strip):
    """Glow (ki, auras, swing arcs) takes the element's colour; with strip, it goes."""
    a = np.asarray(cell).copy()
    solid = a[..., 3] > 0
    glow = solid & ~cb.body_mask(cell)
    if not glow.any(): return cell
    # specks of the template's aura left floating around a pose read as dirt once recoloured: they go
    for b in blobs(glow):
        if len(b) < 60:
            ys, xs = zip(*b); glow[list(ys), list(xs)] = False; a[list(ys), list(xs), 3] = 0
    if strip: a[glow, 3] = 0; return Image.fromarray(a, "RGBA")
    hue, sat = elem
    h, l, s = hls(a[glow][None]); l, s = l[0], s[0]
    # one hue, each pixel keeps its lightness, saturation scaled by the element's
    q = np.where(l < .5, l * (1 + s * sat), l + s * sat - l * s * sat); pp = 2 * l - q
    def ch(t):
        t = t % 1
        return np.where(t < 1 / 6, pp + (q - pp) * 6 * t, np.where(t < .5, q, np.where(t < 2 / 3, pp + (q - pp) * (2 / 3 - t) * 6, pp)))
    hh = hue / 360
    a[glow, :3] = (np.stack([ch(hh + 1 / 3), ch(hh), ch(hh - 1 / 3)], -1) * 255).clip(0, 255).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


# ---- gear: pixel-art swords and clothes from scripts/clash-gear.py ------------------------------------------------
_gs = importlib.util.spec_from_file_location("clash_gear", os.path.join(ROOT, "scripts/clash-gear.py"))
gear = importlib.util.module_from_spec(_gs); _gs.loader.exec_module(gear)

# who wears what. cape: shoulders to calves, trailing; coat: long tails from the waist (haori, dusters, robes);
# skirt / long skirt: over the legs from the waist. Colours: "o1" / "o2" are the form's own outfit colours.
CAPE = {"Piccolo": (236, 236, 244), "Saitama": (236, 236, 244), "Levi": (54, 96, 66), "Eren": (54, 96, 66), "Mikasa": (54, 96, 66),
        "Armin": (54, 96, 66), "Erwin": (54, 96, 66), "Reiner": (54, 96, 66), "Lelouch": (40, 30, 60), "Ainz Ooal Gown": (60, 30, 80),
        "Anos Voldigoad": (40, 30, 60), "Frieren": (236, 236, 244), "Hiei": (30, 30, 40), "Shanks": (40, 40, 48), "Minato": (236, 236, 244),
        "Rengoku": (236, 236, 244), "Alucard": (180, 30, 40), "Sesshomaru": (236, 236, 244), "Itachi": (30, 30, 40), "Madara": (150, 40, 40),
        "Byakuya": (236, 236, 244), "Aizen": (236, 236, 244), "Kenpachi": (236, 236, 244), "Whis": (60, 50, 120), "Gilgamesh": (180, 30, 40)}
COAT = {"Pitohui": (40, 40, 60), "Tanjiro": "o1", "Giyu": "o2", "Shinobu": (236, 236, 244), "Zenitsu": (250, 200, 60), "Gintoki": (236, 236, 244), "Kirito": (30, 30, 40),
        "Edward": (180, 30, 40), "Roy Mustang": (40, 50, 100), "Sung Jinwoo": (30, 30, 40), "Jotaro": (30, 30, 40), "Ichigo": (30, 30, 40),
        "Trafalgar Law": (30, 30, 40), "Sukuna": (236, 236, 244), "Kaneki": (30, 30, 40), "L": (236, 236, 244), "Light Yagami": (120, 90, 70),
        "Fern": (40, 30, 60), "Stark": (120, 80, 60), "Muzan": (30, 30, 40), "Kakashi": None, "Dio": (250, 200, 60), "Spike Spiegel": (40, 60, 110)}
SKIRT = {"Sakura": "o1", "LLENN": (236, 120, 170), "Nami": "o2", "Nobara": (60, 40, 50), "Asuna": (180, 30, 40), "Kagome": (40, 90, 60), "Sailor Moon": (40, 60, 160),
         "Emilia": (236, 236, 244), "Rem": (30, 30, 40), "Megumin": (180, 30, 40), "Aqua": (60, 120, 200), "Erza": (40, 60, 120), "Lucy": (40, 60, 140),
         "Momo": "o2", "Tatsumaki": (40, 110, 70), "Boa Hancock": "o1", "Android 18": (40, 60, 120), "Darkness": (40, 40, 48),
         "Chocola": (40, 30, 50), "Vanilla": (40, 30, 50), "Azuki": (40, 30, 50), "Maple": (40, 30, 50), "Cinnamon": (40, 30, 50), "Coconut": (40, 30, 50),
         "Hina": "o1", "Lynn May": "o1", "Aya Kurogane": "o1", "Mara Voss": "o1", "Rika Vale": "o1", "Imani Reed": "o1",
         "Poppy Bell": "o1", "Reina Wren": "o1", "Mina Quill": "o1", "Iris Rowan": "o1", "Hinata": None}
LONG_SKIRT = {"Rukia": (30, 30, 40), "Yor Forger": (30, 30, 40), "Artoria": (40, 60, 140), "Nezuko": (220, 120, 140),
              "Kurapika": (236, 236, 244), "Kenshin": (236, 236, 244), "Fern": None, "Frieren": (236, 236, 244), "Rei Ayanami": None}


# maids: white pinafore apron (from the photo; their drawn heads already wear the headdress); samurai and kimono women: an obi sash
MAID = {"Rem": (40, 40, 70), "Chocola": None, "Vanilla": None, "Azuki": None, "Maple": None, "Cinnamon": None, "Coconut": None}
OBI = {"Nezuko": (200, 70, 70), "Shinobu": (120, 70, 150), "Rukia": (236, 236, 244), "Yor Forger": (150, 30, 50), "Mikasa": (150, 30, 40),
       "Kagome": None, "Tatsumaki": None, "Aya Kurogane": (180, 40, 60), "Mara Voss": (60, 60, 90), "Pitohui": (150, 40, 70), "Frieren": None}


def gear_for(i, pal, sword, slug):
    name = ROSTER["chars"][ROSTER["forms"][i]["c"]]["n"]
    col = lambda v: tuple(pal[1]) if v == "o1" else tuple(pal[2]) if v == "o2" else v
    kit = {}
    if CAPE.get(name): kit["cape"] = col(CAPE[name])
    if COAT.get(name): kit["coat"] = col(COAT[name])
    if SKIRT.get(name): kit["skirt"] = col(SKIRT[name])
    if LONG_SKIRT.get(name): kit["long"] = col(LONG_SKIRT[name])
    if sword: kit["sword"] = slug.startswith(("ichigo", "asta", "sung", "kirito"))
    if name in MAID: kit["apron"] = (244, 244, 250)
    if OBI.get(name): kit["obi"] = col(OBI[name])
    return kit


def landmarks(cell, head):
    """Where gear hangs on a source pose: the lead hand, the neck, the waist and the feet, plus whether the pose
    stands up (clothes that hang only go on standing, walking and fighting poses)."""
    a = np.asarray(cell); solid = a[..., 3] > 0
    if head is None or not solid.any(): return None
    ys, xs = np.nonzero(solid)
    _, (hx0, hy0, hx1, hy1) = head
    neck = ((hx0 + hx1) / 2, hy1)
    low = ys > ys.max() - (ys.max() - ys.min()) * .12
    feet = (xs[low].mean(), ys.max())
    waist = (neck[0] + (feet[0] - neck[0]) * .42, neck[1] + (feet[1] - neck[1]) * .42)
    hand = None
    skin = (classes(a) == 3) & solid & ~dilate(head[0], 6)
    bl = [b for b in blobs(skin) if len(b) >= 40 and np.mean([y for y, _ in b]) < feet[1] - (feet[1] - neck[1]) * .3]
    if bl:
        hb = max(bl, key=lambda b: np.mean([x for _, x in b])); hy, hx = np.mean(hb, 0); hand = (hx, hy)
    return {"top": ((hx0 + hx1) / 2, hy0), "hw": (hx1 - hx0, 0), "neck": neck, "waist": waist, "feet": feet, "hand": hand, "cx": (xs.min() + xs.max()) / 2, "cy": (ys.min() + ys.max()) / 2}


def xform(sheets, spec):
    """cb.frame's placement as a point map: source pixel -> game frame pixel."""
    bob = 0
    if "+" in spec: spec, bob = spec.split("+")[0], int(spec.split("+")[1])
    rot = 0
    if "@" in spec: spec, rot = spec.split("@")[0], float(spec.split("@")[1])
    g = sheets[spec[0]]; src = g[spec[1:3]]; W0, H0 = src.size
    if rot: src = src.rotate(rot, resample=Image.BICUBIC, expand=True)
    bb = cb.bbox(cb.body_mask(src)) or cb.bbox(np.asarray(src)[..., 3] > 0)
    s = g["scale"]; cx = (bb[0] + bb[2]) / 2 * s; feet = bb[3] * s
    ox, oy = round(cb.FEET_X - cx), round(cb.FEET_Y - feet) + bob
    th = np.radians(rot)
    def f(p):
        x, y = p
        if rot:
            dx, dy = x - W0 / 2, y - H0 / 2
            x = src.width / 2 + dx * np.cos(th) + dy * np.sin(th)
            y = src.height / 2 - dx * np.sin(th) + dy * np.cos(th)
        return (x * s + ox, y * s + oy)
    return f, rot, spec[:3]


def paste_at(dst, spr, anchor, at):
    x, y = round(at[0] - anchor[0]), round(at[1] - anchor[1])
    dst.alpha_composite(spr, (x, y)) if 0 <= x and 0 <= y and x + spr.width <= dst.width and y + spr.height <= dst.height else _paste_clip(dst, spr, x, y)


def _paste_clip(dst, spr, x, y):
    tmp = Image.new("RGBA", dst.size); tmp.paste(spr, (x, y)); dst.alpha_composite(tmp)


def dress(fr, sheets, sp, kit):
    if not kit: return fr
    f, rot, key = xform(sheets, sp)
    att = sheets[key[0]]["att"].get(key[1:3])
    if not att: return fr
    P = {k: f(v) for k, v in att.items() if isinstance(v, tuple)}
    neck, waist, feet = P["neck"], P["waist"], P["feet"]
    # the body's lean: angle of neck -> feet from straight down (positive = feet ahead, to the right)
    lean = np.degrees(np.arctan2(feet[0] - neck[0], feet[1] - neck[1])) if feet[1] > neck[1] else 90
    standing = abs(lean) < 50 and not rot
    back, front = Image.new("RGBA", fr.size), Image.new("RGBA", fr.size)
    if "cape" in kit and feet[1] > neck[1]:
        hh = max(12, round((feet[1] - neck[1]) * .92))
        # broad and swept back, so it shows past the body in profile
        spr, anc = gear.cloth("cape", hh, float(np.clip(lean, -40, 40)) - 15, kit["cape"], width=max(12, round(hh * .95)), anchor="front")
        paste_at(back, spr, anc, (neck[0] - 1, neck[1] - 1))
    if "coat" in kit and standing:
        # coat tails from the small of the back, swept behind the legs so they show in profile
        hh = max(10, round((feet[1] - waist[1]) * .9))
        spr, anc = gear.cloth("cape", hh, float(lean) - 24, kit["coat"], width=max(10, round(hh * 1.1)), anchor="front")
        paste_at(back, spr, anc, (waist[0] - 2, waist[1] - 7))
    for k_, frac, wmul in (("skirt", .4, 1.5), ("long", .84, 1.6)):
        if k_ in kit and standing:
            # width from the body itself at the waist row, so the skirt sits on this pose's hips
            row = np.asarray(fr)[int(np.clip(waist[1] + 1, 0, fr.height - 1)), :, 3] > 0
            # only the run of body around the waist: an arm held out at that height is not hip
            x = int(np.clip(waist[0], 0, fr.width - 1)); l = r = x
            while l > 0 and row[l - 1]: l -= 1
            while r < fr.width - 1 and row[r + 1]: r += 1
            bw = float(np.clip(r - l + 1 if row[x] else 12, 9, 18))
            hh = max(5, round((feet[1] - waist[1]) * frac))
            spr, anc = gear.cloth("skirt", hh, float(np.clip(lean, -30, 30)), kit[k_], width=max(6, round(bw * wmul)))
            paste_at(front, spr, anc, (waist[0], waist[1] - 1))
    if "apron" in kit and standing:
        # bib from the chest, skirt to mid-thigh, a little narrower than the hips
        row = np.asarray(fr)[int(np.clip(waist[1] + 1, 0, fr.height - 1)), :, 3] > 0
        bw = float(np.clip(row.sum() if row.any() else 12, 9, 16))
        top = neck[1] + (waist[1] - neck[1]) * .3
        hh = max(8, round((feet[1] - top) * .55))
        spr, anc = gear.cloth("apron", hh, float(np.clip(lean, -25, 25)), kit["apron"], width=max(6, round(bw * .85)))
        paste_at(front, spr, anc, (waist[0] + 1, top))
    if "obi" in kit and standing:
        # the sash: a band round the waist and a bow at the back, as pixels in a three-step ramp of its colour
        ramp = gear.hue_ramp(kit["obi"], 4, spread=.5)
        a = np.asarray(fr); row = a[int(np.clip(waist[1], 0, fr.height - 1)), :, 3] > 0
        x = int(np.clip(waist[0], 0, fr.width - 1)); l = r = x
        while l > 0 and row[l - 1]: l -= 1
        while r < fr.width - 1 and row[r + 1]: r += 1
        if row[x] and r - l < 24:
            ob = np.asarray(front).copy(); y = int(waist[1]) - 2
            for yy in range(y, y + 4):
                if 0 <= yy < fr.height:
                    ob[yy, l:r + 1] = (*ramp[2 if yy == y else 0 if yy == y + 3 else 1], 255)
            # the bow: two loops off the back of the band
            for dx, dy in ((-1, -1), (-2, -2), (-3, -1), (-2, 0), (-1, 1), (-2, 2), (-3, 3), (-2, 4)):
                xx, yy = l + dx, y + 1 + dy
                if 0 <= xx < fr.width and 0 <= yy < fr.height: ob[yy, xx] = (*ramp[1 if dy < 1 else 0], 255)
            front = Image.fromarray(ob, "RGBA")
    if "sword" in kit and att.get("hand"):
        hx, hy = P["hand"]
        # forward-and-up when the hand reaches ahead of the body, raised overhead otherwise
        cx, cy = f((att["cx"], att["cy"]))
        arm = np.degrees(np.arctan2(hy - cy, hx - cx))
        ang = float(np.clip(arm - 45, -80, -20)) if hx > cx else -60.0
        spr, anc = gear.sword(44, ang, dark=kit["sword"])
        paste_at(front, spr, anc, (hx, hy))
    back.alpha_composite(fr); back.alpha_composite(front)
    return back


SNIPERS = {"Pitohui", "Sinon"}


def aim_frame(sheets, sp, kit):
    """The arms-forward pose with the pixel M24 in the hands: the fore-end in the lead hand, stock back at the
    shoulder, the rifle level at the hands' height so it reads as shouldered and aimed."""
    fr = cb.frame(sheets, sp)
    if fr is None: return None
    # no ki in a rifle pose: whatever glow the palm-strike frame carried goes
    fa = np.asarray(fr).copy(); fa[(fa[..., 3] > 0) & ~cb.body_mask(fr), 3] = 0; fr = Image.fromarray(fa, "RGBA")
    fr = dress(fr, sheets, sp, kit)
    f, rot, key = xform(sheets, sp)
    att = sheets[key[0]]["att"].get(key[1:3])
    if not att or not att.get("hand"): return fr
    hx, hy = f(att["hand"])
    # the palm-strike frame throws its blast ahead of the hand: nothing of the body is past the lead hand, so clear it
    # (below the chin only: the head can sit further forward than the hands)
    ny = int(f(att["neck"])[1]) + 2
    fa = np.asarray(fr).copy(); fa[ny:, int(hx) + 3:, 3] = 0; fr = Image.fromarray(fa, "RGBA")
    rifle = gear.sniper(36)
    # the fore-end sits about 58% along the rifle (stock left, muzzle right), its underside at the hand
    ax, ay = rifle.width * .58, rifle.height - 3
    out = fr.copy(); paste_at(out, rifle, (ax, ay), (hx, hy))
    # the lead hand closes over the fore-end: put the hand's own pixels back on top of the rifle
    a, o = np.asarray(fr), np.asarray(out).copy()
    hand = np.zeros(a.shape[:2], bool); x0, y0 = int(hx) - 3, int(hy) - 3
    hand[max(0, y0):y0 + 7, max(0, x0):x0 + 7] = True
    skin = hand & (a[..., 3] > 0) & (classes(a) == 3)
    o[skin] = a[skin]
    return Image.fromarray(o, "RGBA")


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
    sheets, heads, faces = template()
    kind = build_of(i)
    g_ = ROSTER["forms"][i]["g"]
    elem, arch = ELEM.get(g_["element"], ELEM["light"]), g_["arch"]
    strip, sword = arch not in KI_ARCHS, arch == "sword"
    mine = {}
    fit, fd, hd0 = icon_fit(ic), faces["d"].get("00"), heads["d"]["00"]
    k_idle = None
    if fit and fd and hd0:
        bw, bh = hd0[1][2] - hd0[1][0], hd0[1][3] - hd0[1][1]
        k0 = min(bw * 1.05 / ic.width, bh * 1.08 / ic.height)
        k_idle = float(np.clip((fd[2] - fd[0]) / fit[0], k0 * .95, k0 * 1.25))
    for k, g in sheets.items():
        mine[k] = {"scale": g["scale"]}
        for rc, c in g.items():
            if rc == "scale": continue
            body, dy = reshape(c, heads[k][rc], kind)
            hd = heads[k][rc]
            if hd and dy:  # the kid build moved the head down with the body
                m, (x0, y0, x1, y1) = hd; hd = (np.roll(m, dy, 0), (x0, y0 + dy, x1, y1 + dy))
            body = effects(recolour(body, pal), elem, strip and (k, rc) in KI_CELLS)
            mine[k].setdefault("att", {})[rc] = landmarks(body, hd)
            fc = faces[k].get(rc)
            if fc and dy: fc = (fc[0], fc[1] + dy, fc[2], fc[3] + dy)
            # one head size for the whole sheet: the idle pose's fit, carried to each source sheet by its scale
            kf = k_idle * sheets["d"]["scale"] / g["scale"] if k_idle else None
            mine[k][rc] = put_head(body, hd, ic, fc, kf)
    kit = gear_for(i, pal, sword, slug)
    mp = dict(cb.DEFAULT_MAP); mp.update(json.load(open(os.path.join(cb.BODY, TEMPLATE, "map.json"))))
    if strip: mp.update(NO_KI_MAP)
    # seven rows: the pack's six, plus row 7 for extra frames (48: the aimed rifle)
    out = Image.new("RGBA", (cb.FW * 8, cb.FH * 7))
    for name, spec in mp.items():
        for j, sp in enumerate(spec if isinstance(spec, list) else [spec]):
            fr = cb.frame(mine, sp)
            if fr is None: continue
            fr = dress(fr, mine, sp, kit)
            c = cb.CELLS[name] + j
            out.paste(fr, ((c % 8) * cb.FW, (c // 8) * cb.FH))
    if ROSTER["chars"][ROSTER["forms"][i]["c"]]["n"] in SNIPERS:
        sp = mp["kiFire"] if isinstance(mp["kiFire"], str) else mp["kiFire"][0]
        fr = aim_frame(mine, sp, kit)
        if fr: out.paste(fr, ((48 % 8) * cb.FW, (48 // 8) * cb.FH))
    out.save(os.path.join(ROOT, "public/clash/f", slug, "sheet.png"), optimize=True)
    print(slug)
    return True


def atlas():
    """Put the stand-in and added heads into the select screen's icon atlas (public/clash/icons.png), next to the
    pack's own, and list them in icons.json."""
    pub = os.path.join(ROOT, "public/clash")
    meta = json.load(open(os.path.join(pub, "icons.json"))); S, C = meta["size"], meta["cols"]
    have = set(meta["have"]); n = len(ROSTER["forms"])
    old = Image.open(os.path.join(pub, "icons.png")).convert("RGBA")
    at = Image.new("RGBA", (C * S, -(-n // C) * S)); at.paste(old, (0, 0))
    for i, im in icons().items():
        if i in have or i >= n: continue
        at.paste(ci.shrink(np.asarray(im), S), ((i % C) * S, (i // C) * S)); have.add(i)
    at.save(os.path.join(pub, "icons.png"), optimize=True)
    json.dump({"size": S, "cols": C, "have": sorted(have)}, open(os.path.join(pub, "icons.json"), "w"))
    print(f"atlas: {len(have)} of {n} forms")


if __name__ == "__main__":
    if sys.argv[1:] == ["atlas"]: atlas(); sys.exit()
    forms = ROSTER["forms"]
    slugs = [f["s"] for f in forms]
    want = sys.argv[1:]
    todo = [slugs.index(s) for s in want] if want else range(len(forms))
    n = sum(build(i) for i in todo)
    print(f"{n} sheets")
