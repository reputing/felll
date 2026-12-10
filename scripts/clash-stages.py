"""Replaces Cupcake Clash's eight stages with the 32 animated anime stages.

Usage: python3 scripts/clash-stages.py <review/stages-32 dir>
Copies each stage's art to public/clash/stages/<id>/ and rewrites `stages` in public/clash/roster.json with the props, the looping
ambient strips and the stage events (the engine reads them in lib/games/clash/stageev.ts).
"""
import json, os, shutil, sys
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "clash")


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    if not src or not os.path.isdir(src):
        sys.exit(__doc__)
    man = json.load(open(os.path.join(src, "stages.json")))
    stages = man["stages"] if isinstance(man, dict) else man
    root = os.path.join(OUT, "stages")
    shutil.rmtree(root, ignore_errors=True)
    out = []
    for s in stages:
        d = os.path.join(src, f"{s['id']:02d}-{s['slug']}")
        dst = os.path.join(root, str(s["id"])); os.makedirs(dst)
        for fn in os.listdir(d):
            if fn.endswith(".png"):
                im = Image.open(os.path.join(d, fn))
                im.save(os.path.join(dst, fn), optimize=True)
        files = s["files"]
        out.append({
            "id": s["id"], "slug": s["slug"], "name": s["name"], "series": s["series"], "mood": s.get("mood", ""), "logical": [320, 180],
            "floorLine": s.get("floorY", 150), "floor": [[0, 319]], "respawn": s["respawn"], "hazard": "", "surface": s["surface"], "fallDamage": s["fallDamage"],
            "objects": s["props"],
            "anim": [{k: a[k] for k in ("name", "file", "frames", "fps", "x", "y", "w", "h")} for a in files.get("anim", [])],
            "events": s["events"], "signature": s.get("signature", ""), "music": s.get("music", ""),
        })
    p = os.path.join(OUT, "roster.json")
    r = json.load(open(p)); r["stages"] = out
    json.dump(r, open(p, "w"), separators=(",", ":"))
    print(f"{len(out)} stages, {sum(len(x['events']) for x in out)} events")


if __name__ == "__main__":
    main()
