"""Adds the gimmick fighters (Monika, Homura, Bocchi, Mai, Osaka, Kaguya, Komi, Miku, 2B, Zero Two) to the roster.

    python3 scripts/clash-gimmick.py /path/to/review/gimmick-batch-01

Each fighter folder in that batch holds sheet.png (8x6 cells of 64x72, the usual order) and notes.json. Everything else the game
needs is made here: a cut-in and a head icon from the idle frame, the kit (KITS below, in the roster pack's own event format plus
`gimmick` events the engine understands, see lib/games/clash/fight.ts gimFire) and the roster entry. Safe to run again: forms that
are already in public/clash/roster.json are updated in place.

To add more fighters like this, put a kit in KITS and give the script a folder with their sheet.png. See art/clash/GIMMICK-PROMPT.md.
"""
import json, subprocess
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public/clash")


# ---- event helpers (the pack's own vocabulary; lib/games/clash/moves.ts mapEvs turns them into engine events) ---------------------
def hit(t, dmg, rng=34, kb=3, stun=.3, hs=.05, heavy=False, launch=False):
    return {"type": "hit", "t": t, "range": rng, "dmg": dmg, "kb": kb, "stun": stun, "hitstop": hs, "heavy": heavy, "launch": launch}


def proj(t, speed, dmg, radius=4, shape="orb", y=-26, life=1.2, vy=0, pierce=False, homing=False):
    return {"type": "proj", "t": t, "speed": speed, "dmg": dmg, "radius": radius, "shape": shape, "y_offset": y, "life": life, "vy": vy, "pierce": pierce, "homing": homing}


def shoot(t, dmg, lane="center", speed=420, life=.9):
    return {"type": "shoot", "t": t, "dmg": dmg, "lane": lane, "speed": speed, "life": life}


def gim(t, what, a=0):
    return {"type": "gimmick", "t": t, "what": what, "a": a}


def slot(name, cost, dur, events, air=False):
    return {"name": name, "cost_ki": cost, "duration": dur, "events": events, "air": air}


def ult(name, dmg, kind="beam", reach_events=None):
    # the ultimate's own events only feed its damage total (moves.ts ultDamage); the staging is drawUltLive and the impact times
    return {"name": name, "duration": 4, "events": reach_events or [{"type": "hit", "t": 1, "dmg": dmg, "range": 60}], "cutscene_kind": kind,
            "stage_impact": {"force": 14, "radius": 30, "element": "wind", "allowCollapse": False}}


def kit(arch, element, hp, speed, power, quote, passive, passive_what, blast, s1, s2, u, build="slim"):
    return {"arch": arch, "element": element, "build": build, "hp": hp, "speed": speed, "power": power, "quote": quote,
            "passive": {"name": passive, "what": passive_what},
            "punch": {"dmg": 5, "range": 28, "note": "A short jab; the sheet's punch poses play in a random order."},
            "kick": {"dmg": 8, "range": 30, "note": "A kick; the sheet's kick poses play in a random order."},
            "blast": blast, "special_1": s1, "special_2": s2, "ult": u}


def even(n, start, end):
    return [round(start + (end - start) * i / max(1, n - 1)) for i in range(n)]


# name -> (folder, series, title, kit, impact times in ms of the 33ms-per-frame source timeline, frames)
KITS = {
    "monika": ("Doki Doki Literature Club", "Just Monika", kit(
        "dark", "nature", 98, 1.0, 1.0, "i'll fix everything for you.",
        "Just Monika", "She can see the code: any attack that starts near her shows a warning mark first. Delete removes their last move for 8s; Edit (E) rewrites a rule of the arena for 10s.",
        slot("Glitch Bolt", 12, .5, [proj(.2, 250, 6, 5, "curse", -26, 1.3, 0, False, False)]),
        slot("Delete", 30, .75, [hit(.25, 9, 70, 3, .35, .06), gim(.25, "delete")]),
        slot("Script Error", 34, .8, [{"type": "warp", "t": .1, "side": "behind", "dist": 22}, hit(.3, 12, 40, 4, .35, .06, True)]),
        ult("Monika.chr", 42, "domain")), [500, 1100, 1700, 2300, 3100], 176),
    "homura": ("Puella Magi Madoka Magica", "Time Loop", kit(
        "gun", "shadow", 96, 1.0, 1.05, "i will repeat it as many times as it takes.",
        "Time Loop", "Time Stop freezes them for 2s; every shot she fires while it is stopped hangs in the air and all of it lands when time restarts. E drops a save point, then rewinds her to it (once a round).",
        slot("Pistol Tap", 10, .45, [shoot(.2, 6, "center", 460)]),
        slot("Time Stop", 36, 1.1, [gim(.08, "tstop_hold", 2), shoot(.4, 7, "center", 480, 2.6), shoot(.55, 7, "high", 480, 2.6), shoot(.7, 7, "low", 480, 2.6)]),
        slot("Bomb Toss", 32, .85, [proj(.35, 210, 16, 6, "orb", -30, 1.5, -80, False, False)]),
        ult("Shield of Time", 46, "barrage")), even(30, 500, 3700), 180),
    "bocchi": ("Bocchi the Rock!", "Social Anxiety", kit(
        "light", "plasma", 92, .95, .95, "i'm... i'm fine. i'm fine!",
        "Social Anxiety", "The closer they stand, the more she shakes. At 100 she bursts into a solo that throws everything away from her. The box (S) makes her untouchable but drains the super bar.",
        slot("Guitar Riff", 12, .55, [proj(.25, 210, 6, 7, "wave", -28, 1.4, 0, True, False)]),
        slot("Box Hide", 20, .5, [gim(.1, "box", 3)]),
        slot("Box Toss", 30, .85, [proj(.4, 220, 13, 7, "orb", -32, 1.5, -60, False, False)]),
        ult("Rhythm Finale", 40, "wave")), even(12, 700, 3600), 176),
    "mai": ("Rascal Does Not Dream of Bunny Girl Senpai", "Nobody Sees Me", kit(
        "ninja", "shadow", 95, 1.15, 1.0, "if no one sees me, no one can stop me.",
        "Nobody Sees Me", "Every 10s she turns invisible for 3s and her health bar disappears with her. A hit she lands makes her visible again.",
        slot("Vanishing Palm", 11, .5, [proj(.22, 320, 5, 4, "slice", -26, 1.0, 0, False, False)]),
        slot("Blindside", 32, .75, [{"type": "warp", "t": .1, "side": "behind", "dist": 22}, hit(.28, 14, 38, 4, .4, .06, True)]),
        slot("Invisible Approach", 26, .7, [gim(.05, "invis", 3), {"type": "dash", "t": .15, "speed": 260, "duration": .2}, hit(.35, 8, 36, 3, .3, .05)]),
        ult("Vanishing Chase", 40, "flurry")), [600, 1000, 1400, 1900, 2500, 3300], 176),
    "osaka": ("Azumanga Daioh", "Spaced Out", kit(
        "brawler", "light", 110, .9, 1.1, "...huh? did i miss something?",
        "Spaced Out", "Whatever she presses, a random move from her whole kit comes out. High damage, no control.",
        slot("Pillow Fluff", 10, .5, [proj(.25, 200, 6, 6, "orb", -26, 1.2, 0, False, False)]),
        slot("Daydream Drift", 30, .85, [hit(.3, 15, 40, 4, .45, .07, True, True)]),
        slot("Sleepy Counter", 32, .9, [{"type": "counter_stance", "t": .05, "window": .45, "then": [hit(.1, 18, 50, 5, .5, .08, True, True)]}]),
        ult("Sleep Snores", 44, "nova")), even(8, 900, 3500), 176, ),
    "kaguya": ("Kaguya-sama: Love is War", "Love is War", kit(
        "mage", "shadow", 100, 1.0, 1.0, "i did not lose. i simply... let you win.",
        "Love is War", "Whoever attacks first in an exchange takes 10% more damage for 3s, so patience wins. Bait (S) counters a hit. How Cute turns their next 5 hits harmless.",
        slot("Fan Slice", 11, .5, [proj(.22, 270, 6, 5, "slice", -26, 1.2, 0, True, False)]),
        slot("Bait", 28, .9, [{"type": "counter_stance", "t": .05, "window": .5, "then": [hit(.1, 16, 50, 5, .5, .08, True, True)]}]),
        slot("Fan Gambit", 34, .85, [proj(.2, 240, 7, 5, "slice", -30, 1.3, -40), proj(.32, 240, 7, 5, "slice", -26, 1.3, 0), proj(.44, 240, 7, 5, "slice", -22, 1.3, 40)]),
        ult("How Cute", 38, "beam")), [800, 1400, 2000, 2600, 3300], 176),
    "komi": ("Komi Can't Communicate", "Can't Communicate", kit(
        "dark", "shadow", 98, .95, .95, "...",
        "Can't Communicate", "Silent: her hits make no sound or text and you cannot read her combo. Notebook pages hang in the air as traps.",
        slot("Notebook Pages", 12, .6, [proj(.2, 55, 4, 6, "slice", -26, 4, 0, False, False), proj(.3, 105, 4, 6, "slice", -30, 4, 0, False, False), proj(.4, 160, 4, 6, "slice", -22, 4, 0, False, False)]),
        slot("Page Wall", 30, .8, [{"type": "trap", "t": .3, "dmg": 12, "seconds": 1.6, "kind": "snare"}]),
        slot("Silent Pages", 34, .85, [{"type": "nova", "t": .3, "radius": 64, "dmg": 11, "heal": 0, "kb": 3}]),
        ult("Hundred Friends", 40, "barrage")), even(40, 700, 3500), 176),
    "miku": ("Vocaloid", "Concert", kit(
        "mage", "water", 96, 1.0, 1.0, "everybody, sing along!",
        "Concert", "A beat runs under the fight. Any hit landed on the beat does 30% more, for both fighters. Notes fly in three lanes.",
        slot("Rhythm Notes", 12, .6, [proj(.2, 285, 4, 4, "orb", -40, 1.2), proj(.3, 285, 4, 4, "orb", -26, 1.2), proj(.4, 285, 4, 4, "orb", -12, 1.2)]),
        slot("Mic Wave", 32, .85, [proj(.35, 245, 15, 11, "wave", -26, 1.6, 0, True, False)]),
        slot("Beat Drop", 36, .9, [{"type": "pillar", "t": .2, "delay": .45, "dmg": 11, "width": 28}, {"type": "pillar", "t": .45, "delay": .45, "dmg": 11, "width": 28}]),
        ult("Concert Finale", 44, "domain")), even(10, 800, 3600), 176),
    "twob": ("NieR: Automata", "Pod 042", kit(
        "sword", "shadow", 104, 1.0, 1.05, "emotions are prohibited.",
        "Pod 042", "Her pod floats beside her and fires on its own. The hack (E) shuts off their E key for 10s. Self Destruct hits hardest of all and leaves her on 1 HP.",
        slot("Pod Burst", 11, .5, [shoot(.12, 4, "center", 470), shoot(.22, 4, "center", 470), shoot(.32, 4, "center", 470)]),
        slot("Virtuous Contract", 34, .75, [{"type": "dash", "t": .1, "speed": 250, "duration": .2}, hit(.25, 17, 46, 4, .4, .06, True)]),
        slot("Program 042", 34, .8, [proj(.2, 230, 6, 4, "orb", -30, 1.5, -50, False, True), proj(.34, 230, 6, 4, "orb", -26, 1.5, 0, False, True), proj(.48, 230, 6, 4, "orb", -22, 1.5, 50, False, True)]),
        ult("Self Destruct", 52, "nova")), [900, 1500, 2300], 176),
    "zerotwo": ("Darling in the FranXX", "Darling", kit(
        "brawler", "fire", 108, 1.1, 1.1, "found you, darling.",
        "Darling", "She needs a partner: alone she bleeds health but hits 25% harder. Strelizia (E) makes her a mech for 12s: armoured, bigger, stronger.",
        slot("Horn Spark", 12, .55, [proj(.25, 260, 8, 7, "wave", -26, 1.2, 0, False, False)]),
        slot("Horn Charge", 34, .8, [{"type": "dash", "t": .08, "speed": 330, "duration": .25}, hit(.3, 19, 44, 5, .45, .07, True, True)]),
        slot("Darling Lunge", 32, .85, [{"type": "warp", "t": .1, "side": "front", "dist": 24}, hit(.25, 6, 34, 1, .25, .04), hit(.37, 6, 34, 1, .25, .04), hit(.5, 12, 38, 5, .4, .06, True)]),
        ult("Strelizia Rush", 46, "fist")), [900, 1400, 1900, 2500, 3000, 3600], 184, ),
}
ORDER = ["monika", "homura", "bocchi", "mai", "osaka", "kaguya", "komi", "miku", "twob", "zerotwo"]
NAMES = {"monika": "Monika", "homura": "Homura", "bocchi": "Bocchi", "mai": "Mai", "osaka": "Osaka", "kaguya": "Kaguya", "komi": "Komi", "miku": "Miku", "twob": "2B", "zerotwo": "Zero Two"}


def cutin(sheet):
    """A 160x90 cut-in: the idle frame at 1.2x on a dark gradient."""
    im = Image.new("RGBA", (160, 90))
    px = im.load()
    for y in range(90):
        for x in range(160):
            k = (x / 160) * .5 + (y / 90) * .5
            px[x, y] = (int(28 + 30 * k), int(20 + 20 * k), int(50 + 50 * k), 255)
    cell = sheet.crop((0, 0, 64, 72)).resize((77, 86), Image.NEAREST)
    im.alpha_composite(cell, (42, 2))
    return im


def head(sheet, size):
    cell = sheet.crop((0, 0, 64, 72))
    bbox = cell.getbbox()
    top = bbox[1] if bbox else 0
    # centre on the head itself: the median column of the top rows, so a pod, sword or guitar beside it does not drag the crop sideways
    xs = sorted(x for y in range(top, min(72, top + 20)) for x in range(64) if cell.getpixel((x, y))[3] > 40)
    cx = xs[len(xs) // 2] if xs else 32
    box = (max(0, cx - 14), max(0, top - 1), max(0, cx - 14) + 28, max(0, top - 1) + 28)
    return cell.crop(box).resize((size, size), Image.NEAREST if size >= 28 else Image.LANCZOS)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    if not src or not os.path.isdir(src):
        sys.exit(__doc__)
    path = os.path.join(OUT, "roster.json")
    d = json.load(open(path))
    chars, forms = d["chars"], d["forms"]
    have = {f["s"]: i for i, f in enumerate(forms)}
    new = []
    for slug in ORDER:
        sp = os.path.join(src, slug, "sheet.png")
        if not os.path.exists(sp):
            print("missing", sp); continue
        series, _, k, imps, frames = (KITS[slug][0], None, KITS[slug][2], KITS[slug][3], KITS[slug][4])
        sheet = Image.open(sp).convert("RGBA")
        assert sheet.size == (512, 432), (slug, sheet.size)
        fd = os.path.join(OUT, "f", slug); os.makedirs(fd, exist_ok=True)
        sheet.save(os.path.join(fd, "sheet.png"), optimize=True)
        cutin(sheet).save(os.path.join(fd, "cutin.png"), optimize=True)
        title = KITS[slug][1]
        form = {"s": slug, "f": "Base", "n": NAMES[slug], "ti": title, "g": k, "cm": "Applies its passive as written in the ability description.",
                "u": {"n": frames, "c": 8, "ms": [33] * frames, "imp": imps, "rel": 0},
                "e": {"n": 0, "c": 8, "ms": [], "w": 160, "h": 90, "a": [80, 80]}, "h": {"n": 0, "c": 8, "ms": [], "t": "", "a": ""},
                # sheet-only: the normals pick one of several poses at random (fight.ts m1Cell)
                "v": 1}
        # the three ultimates and their cinematic variants: names from notes.json, real clip lengths from the mp4s (ffprobe)
        notes = json.load(open(os.path.join(src, slug, "notes.json")))
        names, lens = [], []
        for ui, u in enumerate(notes["ultimate_cutscenes"], 1):
            names.append(u["name"]); row = []
            for vi in (1, 2, 3):
                fp = os.path.join(src, slug, f"ultimate-{ui}-variant-{vi}.mp4")
                out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fp], capture_output=True, text=True).stdout.strip()
                row.append(round(float(out), 2))
            lens.append(row)
        form["uv"] = {"n": names, "d": lens}
        if slug in have:
            i = have[slug]; form["c"] = forms[i]["c"]; forms[i] = form
        else:
            i = len(forms); form["c"] = len(chars)
            chars.append({"n": NAMES[slug], "src": series, "forms": [i]}); forms.append(form)
        new.append((slug, i, sheet))
    # head icons: cell i of the atlases is form i (20 columns)
    for fn, size, cols in (("icons.png", 24, 20), ("portraits.png", 28, 20)):
        ap = os.path.join(OUT, fn)
        atlas = Image.open(ap).convert("RGBA")
        rows = (len(forms) + cols - 1) // cols
        if atlas.size[1] < rows * size:
            grown = Image.new("RGBA", (atlas.size[0], rows * size)); grown.paste(atlas, (0, 0)); atlas = grown
        for slug, i, sheet in new:
            atlas.paste(head(sheet, size), ((i % cols) * size, (i // cols) * size))
        atlas.save(ap, optimize=True)
    ij = os.path.join(OUT, "icons.json")
    meta = json.load(open(ij)); meta["have"] = sorted(set(meta["have"]) | {i for _, i, _ in new})
    json.dump(meta, open(ij, "w"), separators=(",", ":"))
    json.dump(d, open(path, "w"), separators=(",", ":"))
    print("added/updated", [s for s, _, _ in new], "->", len(forms), "forms,", len(chars), "characters")


main()
