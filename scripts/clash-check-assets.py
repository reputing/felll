#!/usr/bin/env python3
"""Check a folder of new Clash art against the format and the gap list before it goes into public/clash/f/<slug>/.
Usage: python3 scripts/clash-check-assets.py <dir>   (<dir>/<slug>/{sheet,atk,cutin}.png, or loose <slug>-sheet.png style files)
Formats: sheet.png 512x432 (512x504 with the aim row), atk.png 512 wide and a multiple of 72 tall (8 rows = 576), cutin.png 160x90.
Prints what each slug fills from the gap list and every file that is the wrong size. Copies nothing."""
import os, struct, sys

NEED_ATK = {"homura", "bocchi", "mai", "osaka", "kaguya", "komi", "miku", "twob", "monika", "zerotwo"}
def size(p):
    with open(p, "rb") as f:
        h = f.read(24)
    if h[:8] != b"\x89PNG\r\n\x1a\n": return None
    return struct.unpack(">II", h[16:24])
def ok(kind, wh):
    if wh is None: return False
    w, h = wh
    if kind == "sheet": return w == 512 and h in (432, 504)
    if kind == "atk": return w == 512 and h % 72 == 0 and h > 0
    return wh == (160, 90)
root = sys.argv[1] if len(sys.argv) > 1 else "."
found = {}
for dp, _, fs in os.walk(root):
    for f in fs:
        n = f.lower()
        if not n.endswith(".png"): continue
        for kind in ("sheet", "atk", "cutin"):
            if n == kind + ".png": slug = os.path.basename(dp)
            elif n.endswith("-" + kind + ".png") or n.endswith("_" + kind + ".png"): slug = n[: -len(kind) - 5]
            else: continue
            found.setdefault(slug, {})[kind] = os.path.join(dp, f)
bad = 0
for slug, fs in sorted(found.items()):
    for kind, p in sorted(fs.items()):
        wh = size(p); good = ok(kind, wh); bad += not good
        print(("ok   " if good else "BAD  ") + f"{slug}/{kind}.png {wh}")
have_atk = {s for s, fs in found.items() if "atk" in fs and ok("atk", size(fs["atk"]))}
print("\nattack strips still missing:", sorted(NEED_ATK - have_atk) or "none")
print("not in the gap list (extra or replacement):", sorted(set(found) - NEED_ATK) or "none")
sys.exit(1 if bad else 0)
