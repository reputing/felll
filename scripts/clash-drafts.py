#!/usr/bin/env python3
"""Verify and convert the generated Clash drafts (codex/clash-sprite-drafts, art/clash/generated-drafts) without touching the live art.

  python3 scripts/clash-drafts.py <generated-drafts dir> [--review art/clash/draft-review.json]

Writes public/clash/drafts/<slug>/sheet.png (512x432, 64x72 cells, feet on y=66) and, where the draft has a keyframe sheet,
public/clash/drafts/<slug>/ult.png (4x4 keyframes, 320x180 each), plus public/clash/drafts/manifest.json.
Draft N is roster form N-1. Each draft gets a status:
  approved  passes every automatic check, is not in known-issues.txt, and a person looked at it and signed it off in the review file
  preview   converts fine but is unreviewed or has soft problems (shown in the viewer, not played in matches)
  rejected  known wrong (known-issues.txt, review file) or fails a hard check; needs a redraw
The game plays only approved drafts (or all of them with ?drafts=all); everything else keeps its current sheet.
Nothing here invents frames: each cell is the draft's own cell, resized with its aspect kept, background keyed out."""
import json, os, re, sys
import numpy as np
from PIL import Image

SPEC = (1536, 1296)
src = sys.argv[1]
review_path = sys.argv[sys.argv.index("--review") + 1] if "--review" in sys.argv else "art/clash/draft-review.json"
OUT = "public/clash/drafts"
forms = json.load(open("public/clash/roster.json"))["forms"]
index = json.load(open(os.path.join(src, "index.json")))
review = json.load(open(review_path)) if os.path.exists(review_path) else {"approved": [], "rejected": {}, "notes": {}}

# known-issues.txt: lines that start with a draft number. Everything it names that says "redraw", "needs", "omits" etc is a hard reject
issues = {}
for ln in open(os.path.join(src, "known-issues.txt")):
    # a line can name several drafts before its colon or sentence: "238 Yuno and 239-240 Rei Ayanami: ...", "193 Joseph: ..."
    head = ln.split(":")[0] if ":" in ln else ln
    if not re.match(r"^\d{3}\b", ln.strip()): continue
    nums = set()
    for a, b in re.findall(r"\b(\d{3})(?:-(\d{3}))?\b", head):
        nums.update(range(int(a), int(b or a) + 1))
    for n in nums: issues["%03d" % n] = ln.strip()[4:] if ln.strip()[:3].isdigit() else ln.strip()

def key_background(a):
    """A baked light background at partial alpha (white or grey with a soft shadow) is flooded from the cell border through light,
    low-colour pixels and cleared. The dark outline stops the flood, so whites inside the character survive and saturated effects stay."""
    h, w = a.shape[:2]
    if sum(a[y, x, 3] > 30 for y, x in [(0, 0), (0, w - 1), (h - 1, 0), (h - 1, w - 1)]) < 3: return a, False
    rgb = a[:, :, :3].astype(int); lum = rgb.mean(axis=2); chroma = rgb.max(axis=2) - rgb.min(axis=2)
    ok = ((lum > 150) & (chroma < 55)) | (a[:, :, 3] < 40)
    seen = np.zeros((h, w), bool); st = [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]
    st = [q for q in st if ok[q]]
    for q in st: seen[q] = True
    while st:
        y, x = st.pop()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and ok[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; st.append((ny, nx))
    a = a.copy(); a[seen, 3] = 0
    return a, True

def convert(path):
    im = Image.open(path).convert("RGBA"); W, H = im.size
    cw, ch = W / 8, H / 6
    s = min(64 / cw, 72 / ch)  # one scale for every cell, so the character keeps its proportions
    out = Image.new("RGBA", (512, 432), (0, 0, 0, 0)); keyed = 0; touch = 0; empty = []; bleed = []
    for c in range(48):
        x0, y0, x1, y1 = round(c % 8 * cw), round(c // 8 * ch), round((c % 8 + 1) * cw), round((c // 8 + 1) * ch)
        a, k = key_background(np.array(im.crop((x0, y0, x1, y1)))); keyed += k
        solid = a[:, :, 3] >= 110
        if has_fragment(solid): bleed.append(c)
        if solid.sum() < 40: empty.append(c)
        if solid[:2].any() or solid[-2:].any() or solid[:, :2].any() or solid[:, -2:].any(): touch += 1
        cell = Image.fromarray(a).convert("RGBa").resize((max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))), Image.LANCZOS).convert("RGBA")
        cell.putalpha(cell.getchannel("A").point(lambda v: 255 if v >= 110 else 0))
        out.paste(cell, (c % 8 * 64 + (64 - cell.width) // 2, c // 8 * 72 + 72 - cell.height))  # centred, standing on the cell floor
    def box(i):
        return out.crop((i % 8 * 64, i // 8 * 72, i % 8 * 64 + 64, i // 8 * 72 + 72)).getchannel("A").getbbox()
    pre = out.copy(); b0 = box(0); dy = 0
    if b0:
        top = min((box(i) or (0, 72, 0, 0))[1] for i in range(48)); bot = max((box(i) or (0, 0, 0, 0))[3] for i in range(48))
        dy = max(-top, min(72 - bot, max(-8, min(8, 66 - b0[3]))))
    if dy:
        sh = out; out = Image.new("RGBA", sh.size, (0, 0, 0, 0))
        for c in range(48):
            cx, cy = c % 8 * 64, c // 8 * 72
            out.paste(sh.crop((cx, cy, cx + 64, cy + 72)).transform((64, 72), Image.AFFINE, (1, 0, 0, 0, 1, -dy)), (cx, cy))
    # checks on the converted sheet
    notes = []
    corners = 0
    for c in range(48):
        x, y = c % 8 * 64, c // 8 * 72
        if sum(out.getpixel((x + dx, y + dy_))[3] == 255 for dx, dy_ in ((0, 0), (63, 0), (0, 71), (63, 71))) >= 3: corners += 1
    return out, pre, dict(bleed=bleed, W=W, H=H, keyed=keyed, touch=touch, empty=empty, opaqueCorners=corners, cellAspect=round(cw / ch, 3))

def idle_iou(out):
    m = [np.array(out.crop((i * 64, 0, i * 64 + 64, 72)).getchannel("A")) > 0 for i in range(4)]
    def iou(a, b): u = (a | b).sum(); return (a & b).sum() / u if u else 0
    return float(np.mean([iou(m[0], m[i]) for i in (1, 2, 3)]))

def lying_ok(out):
    b = out.crop((2 * 64, 5 * 72, 3 * 64, 6 * 72)).getbbox()  # cell 42 KO lying
    if not b: return False
    return (b[2] - b[0]) >= (b[3] - b[1]) * 1.1

def has_fragment(solid):
    """A stray fragment in one source cell: a small connected piece (well under a quarter of the main figure) that touches the cell's top
    or bottom row and lies wholly above or below the figure. That is a piece of the neighbouring row's feet or head that the generator drew
    across the grid line. Works on a 3x downsample of the keyed cell, and a two-pixel gap still counts as one piece."""
    from collections import deque
    h0, w0 = solid.shape; h, w = h0 // 3, w0 // 3
    m = solid[:h * 3, :w * 3].reshape(h, 3, w, 3).any(axis=(1, 3))
    lab = np.zeros(m.shape, int); sizes = {}; k = 0
    for y0, x0 in zip(*np.nonzero(m)):
        if lab[y0, x0]: continue
        k += 1; q = deque([(y0, x0)]); lab[y0, x0] = k; n = 0
        while q:
            y, x = q.popleft(); n += 1
            for dy in (-2, -1, 0, 1, 2):
                for dx in (-2, -1, 0, 1, 2):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab[ny, nx]: lab[ny, nx] = k; q.append((ny, nx))
        sizes[k] = n
    if len(sizes) < 2: return False
    main = max(sizes, key=sizes.get); ys = np.nonzero((lab == main).any(axis=1))[0]; mt, mb = ys.min(), ys.max()
    for lbl, n in sizes.items():
        if lbl == main or n < 3 or n >= sizes[main] * .25: continue
        cy = np.nonzero((lab == lbl).any(axis=1))[0]
        if (cy.max() < mt and cy.min() == 0) or (cy.min() > mb and cy.max() == h - 1): return True
    return False

def dup_cells(out):
    """pairs of distinct action cells (12-47) whose shapes are all but identical: a copied or recoloured cell"""
    m = {i: np.array(out.crop((i % 8 * 64, i // 8 * 72, i % 8 * 64 + 64, i // 8 * 72 + 72)).getchannel("A")) > 0 for i in range(12, 48)}
    n = 0
    for i in m:
        for j in m:
            if j > i and m[i].sum() > 200 and (m[i] & m[j]).sum() / max(1, (m[i] | m[j]).sum()) > .985: n += 1
    return n

def idle_height(out):
    b = out.crop((0, 0, 64, 72)).getchannel("A").getbbox()
    return b[3] - b[1] if b else 0

def convert_ult(path, dst):
    im = Image.open(path).convert("RGB"); W, H = im.size; cw, ch = W / 4, H / 4
    out = Image.new("RGB", (1280, 720))
    for i in range(16):
        x0, y0 = round(i % 4 * cw), round(i // 4 * ch)
        out.paste(im.crop((x0 + 3, y0 + 3, round(x0 + cw) - 3, round(y0 + ch) - 3)).resize((320, 180), Image.LANCZOS), (i % 4 * 320, i // 4 * 180))
    out.quantize(160, dither=Image.NONE).save(dst, optimize=True)

man = {"spec": {"sheet": list(SPEC), "cell": [192, 216], "grid": [8, 6]}, "drafts": {}}
for e in index:
    n = "%03d" % e["index"]; slug = forms[e["index"] - 1]["s"]
    d = os.path.join(OUT, slug); os.makedirs(d, exist_ok=True)
    sheet, pre, m = convert(os.path.join(src, n, "battle.png"))
    sheet.quantize(96, method=Image.FASTOCTREE, dither=Image.NONE).save(os.path.join(d, "sheet.png"), optimize=True)
    ult = os.path.exists(os.path.join(src, n, "ultimate-simple.png"))
    if ult: convert_ult(os.path.join(src, n, "ultimate-simple.png"), os.path.join(d, "ult.png"))
    why, hard, block = [], [], []
    if (m["W"], m["H"]) != SPEC: why.append(f"source is {m['W']}x{m['H']}, not {SPEC[0]}x{SPEC[1]}; converted by 8x6 cell grid with aspect kept")
    if abs(m["cellAspect"] - 192 / 216) > .05: why.append(f"source cells are {m['cellAspect']} wide:tall, spec is 0.889")
    if m["keyed"]: why.append(f"baked background in {m['keyed']} cells, keyed out")
    if m["opaqueCorners"]: hard.append(f"{m['opaqueCorners']} cells still have an opaque background")
    if len(m["empty"]) > 2: hard.append(f"{len(m['empty'])} empty cells: {m['empty']}")
    if m["touch"] > 12: why.append(f"{m['touch']} cells touch their cell edge")
    bl = m['bleed']
    if len(bl) > 6: hard.append(f"{len(bl)} cells carry a stray fragment of the neighbouring row on their top or bottom edge (grid misaligned): {bl[:8]}")
    elif bl: why.append(f"cells {bl} have small fragments on a cell edge")
    iou = idle_iou(sheet)
    if iou < .6: hard.append(f"idle cells 0-3 do not match each other (overlap {iou:.2f}); cell order suspect")
    if not lying_ok(sheet): block.append("cell 42 (KO lying) is not lying down; cell order suspect")
    dups = dup_cells(sheet); ih = idle_height(sheet)
    if dups > 2: block.append(f"{dups} pairs of action cells are near-identical (copied cells)")
    if not 34 <= ih <= 70: block.append(f"idle figure is {ih}px tall (the live roster is about 40 to 66)")
    if n in issues:
        hard.append("known issue: " + issues[n])  # every entry in known-issues.txt blocks it until redrawn
    if slug in review.get("rejected", {}): hard.append("review: " + review["rejected"][slug])
    arch = forms[e["index"] - 1].get("g", {}).get("arch")
    if arch in ("sword", "gun") and slug not in review.get("weaponChecked", []):
        block.append("weapon user: known-issues.txt says the generator repeatedly draws a weapon twice (drawn and still sheathed); weapon count not checked in every cell yet")
    status = "rejected" if hard else "approved" if slug in review.get("approved", []) and not block else "preview"
    if status == "preview" and not block: why.append("identity not signed off yet")
    ust = "approved" if ult and slug in review.get("ultApproved", []) else "preview" if ult else "none"
    if ult and review.get("ultNotes", {}).get(slug): notes_ult = ["ultimate: " + review["ultNotes"][slug]]
    else: notes_ult = []
    man["drafts"][slug] = dict(n=n, ultStatus=ust, character=e["character"], form=e["description"].split(" (")[0], status=status, ult=ult, size=[m["W"], m["H"]], notes=hard + block + why + notes_ult, review=review.get("notes", {}).get(slug, ""))
json.dump(man, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
from collections import Counter
print(Counter(v["status"] for v in man["drafts"].values()), "ult sheets:", sum(v["ult"] for v in man["drafts"].values()))
