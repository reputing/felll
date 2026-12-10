#!/usr/bin/env python3
"""Import the anime-fighter-roster pack into public/clash/.

    python3 scripts/clash-import.py /path/to/anime-fighter-roster

The pack ships every image as an exact 3x nearest-neighbour upscale (156 MB of fighters). The game draws at 1x on a 320x180
canvas anyway, so every image is stored here at 1x, which is lossless and about a ninth of the size. Animated PNGs (ultimate,
entrance, home scene) are flattened into a grid of frames, because browsers can draw an APNG to a canvas but not pick its frame;
the frame timings go into roster.json. Portraits go into one atlas so the select screen is one request, not 347.
"""
import json, os, shutil, subprocess, sys
from PIL import Image
import numpy as np

PACK = sys.argv[1] if len(sys.argv) > 1 else "../anime-fighter-roster"
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "clash")
S = 3


def down(im):
    """3x nearest down to 1x. Checks the image really is a clean 3x so nothing is silently lost."""
    a = np.array(im.convert("RGBA"))
    h, w = a.shape[:2]
    b = a.reshape(h // S, S, w // S, S, 4)
    assert (b == b[:, :1, :, :1, :]).all(), "not an exact 3x upscale"
    return Image.fromarray(np.ascontiguousarray(b[:, 0, :, 0, :]), "RGBA")


def save(im, path):
    """Exact palette PNG when the art has 256 colours or fewer (pixel art nearly always does), else plain RGBA."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    a = np.array(im)
    a[a[..., 3] == 0] = 0  # one fully transparent colour, not many
    flat = a.reshape(-1, 4)
    cols, inv = np.unique(flat.view(np.uint32), return_inverse=True)
    if len(cols) <= 256:
        pal = cols.view(np.uint8).reshape(-1, 4)
        p = Image.fromarray(inv.reshape(a.shape[:2]).astype(np.uint8), "P")
        p.putpalette(pal[:, :3].flatten().tolist())
        p.save(path, optimize=True, transparency=bytes(pal[:, 3].tolist()))
    else:
        Image.fromarray(a, "RGBA").save(path, optimize=True)


def grid(path, cols=8):
    """Every frame of an APNG, fully composited, laid out left to right then top to bottom."""
    im = Image.open(path)
    n = getattr(im, "n_frames", 1)
    frames = []
    for i in range(n):
        im.seek(i)
        frames.append(down(im))
    w, h = frames[0].size
    c = min(cols, n)
    g = Image.new("RGBA", (w * c, h * ((n + c - 1) // c)))
    for i, f in enumerate(frames):
        g.paste(f, ((i % c) * w, (i // c) * h))
    return g, n, c


def main():
    roster = json.load(open(os.path.join(PACK, "roster.json")))["roster"]
    directed = json.load(open(os.path.join(PACK, "runtime", "directed-moves.json")))
    forms, chars = [], []
    for ci, ch in enumerate(roster):
        idx = []
        for fm in ch["forms"]:
            slug = fm["slug"]
            src = os.path.join(PACK, "fighters", slug)
            d = json.load(open(os.path.join(src, "fighter.json")))
            g = dict(d["gameplay"])
            g.pop("m1", None)
            if slug in directed and "ult" in directed[slug]:
                u = directed[slug]["ult"]
                g["ult"] = {k: u[k] for k in ("name", "duration", "events", "cutscene_kind", "stage_impact") if k in u}
            dst = os.path.join(OUT, "f", slug)
            save(down(Image.open(os.path.join(src, "sheet.png"))), os.path.join(dst, "sheet.png"))
            save(down(Image.open(os.path.join(src, "cut-in.png"))), os.path.join(dst, "cutin.png"))
            # eight-frame strips, one row per normal-attack route (combat_animation.rows names them)
            ca = d.get("combat_animation")
            if ca and os.path.exists(os.path.join(src, "attacks.png")):
                save(down(Image.open(os.path.join(src, "attacks.png"))), os.path.join(dst, "atk.png"))
            ug, un, uc = grid(os.path.join(src, "ultimate.png"))
            save(ug, os.path.join(dst, "ult.png"))
            eg, en, ec = grid(os.path.join(src, "entrance.png"))
            save(eg, os.path.join(dst, "entr.png"))
            hg, hn, hc = grid(os.path.join(src, "home-scene.png"))
            save(hg, os.path.join(dst, "home.png"))
            # a knockout film: played unpixelated, only when the ultimate is going to finish the opponent. The mp4s themselves are not
            # shipped with the site (330MB): they are in the clash-films R2 bucket, served at /clash/film/<slug>.mp4 by worker.ts.
            ko = 0
            if os.path.exists(os.path.join(src, "knockout.mp4")):
                ko = round(float(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", os.path.join(src, "knockout.mp4")]).decode().strip()) * 1000)
            ua, ea, ha = d["ultimate_animation"], d["entrance"], d["home_scene"]
            assert ua["frames"] == un and ea["frames"] == en and ha["frames"] == hn, slug
            idx.append(len(forms))
            forms.append({
                "s": slug, "c": ci, "f": fm["form"], "n": d["name"], "ti": d["title"], "g": g,
                "cm": d.get("custom_mechanic") or "",
                "u": {"n": un, "c": uc, "ms": ua["frame_ms"], "imp": ua.get("impact_ms") or [], "rel": d.get("direction", {}).get("release_ms", 0)},
                "e": {"n": en, "c": ec, "ms": ea["frame_ms"], "w": ea["width"], "h": ea["height"], "a": ea["anchor"]},
                "h": {"n": hn, "c": hc, "ms": ha["frame_ms"], "t": ha.get("title", ""), "a": ha.get("action", "")},
                **({"a": {"rows": ca["rows"], "c": ca["columns"]}} if ca else {}),
                **({"ko": ko, "kf": d["ultimate_animation"]["knockout_film"]["opponent"]} if ko else {}),
            })
        chars.append({"n": ch["name"], "src": ch["series"], "forms": idx})
        print(f"{ci + 1}/{len(roster)} {ch['name']}", flush=True)

    # fighters added on our side (art/clash/extra-forms.json: LLENN, Pitohui), after the pack's own; their art is
    # built by scripts/clash-kitbash.py, not imported
    extra = os.path.join(os.path.dirname(__file__), "..", "art", "clash", "extra-forms.json")
    for e in json.load(open(extra)) if os.path.exists(extra) else []:
        e = dict(e); ch = e.pop("char"); e["c"] = len(chars)
        chars.append({"n": ch["n"], "src": ch["src"], "forms": [len(forms)]}); forms.append(e)
    # one atlas of every portrait, in form order
    cols = 20
    atlas = Image.new("RGBA", (28 * cols, 28 * ((len(forms) + cols - 1) // cols)))
    for i, f in enumerate(forms):
        pp = os.path.join(PACK, "fighters", f["s"], "portrait.png")
        if os.path.exists(pp): atlas.paste(down(Image.open(pp)), ((i % cols) * 28, (i // cols) * 28))
    save(atlas, os.path.join(OUT, "portraits.png"))

    stages = json.load(open(os.path.join(PACK, "stages.json")))
    for st in stages:
        sd = os.path.join(OUT, "stages", str(st["id"]))
        save(down(Image.open(os.path.join(PACK, st["background"]))), os.path.join(sd, "stage.png"))
        save(down(Image.open(os.path.join(PACK, st["far"]))), os.path.join(sd, "far.png"))
        for o in st["objects"]:
            for k in ("intact", "broken"):
                save(down(Image.open(os.path.join(PACK, o[k]))), os.path.join(sd, f"{o['id']}-{k}.png"))
                o[k] = f"{o['id']}-{k}.png"
        st.pop("background", None)
        st.pop("far", None)

    json.dump({"chars": chars, "forms": forms, "stages": stages, "pcols": cols}, open(os.path.join(OUT, "roster.json"), "w"), separators=(",", ":"))
    print(len(chars), "characters,", len(forms), "forms")


main()
