# Prompt: 30+ animated anime stages for Cupcake Clash (paste everything below into GPT)

You are a pixel-art environment artist and game designer. Make **32 fighting-game stages**, each inspired by a specific anime world, and deliver them as image files plus one JSON file. The game is Cupcake Clash, a 2D side-view pixel anime fighter (think Smash/Street Fighter): two fighters on a flat floor, camera fixed, 320x180 pixel canvas. Stages are not backdrops. Each one is a **living arena that does things to the fighters**.

## 1. The 32 stages
Pick 32 different anime worlds, no two from the same series. Must include: Attack on Titan (Wall Maria, a titan walking up behind the wall), Demon Slayer (Infinity Castle), Jujutsu Kaisen (Shibuya / Domain), One Piece (Marineford or a ship), Naruto (Valley of the End), Dragon Ball (Tournament arena that breaks), Bleach (Soul Society / Hueco Mundo), Chainsaw Man, Evangelion (Geofront), My Hero Academia (USJ), Fullmetal Alchemist, Hunter x Hunter (Heavens Arena), Fate (Holy Grail War field), Death Note, Tokyo Ghoul, Sword Art Online (Aincrad), Re:Zero, Konosuba, Spy x Family, Frieren, Dandadan, Solo Leveling, Vinland Saga, One Punch Man, Black Clover, Fire Force, Haikyuu gym, Bocchi the Rock live house, Doki Doki Literature Club clubroom (glitching), Nier Automata (flooded city), Darling in the Franxx, Madoka (witch labyrinth). Fill the rest with your own picks. Draw the place, not the characters: no recognisable copyrighted character in the scene, but their world's landmarks and mood.

## 2. Art spec (per stage, all PNG, nearest neighbour, no smoothing, no AA gradients)
- `stage.png`: 320x180. Mid and foreground plus the floor. The floor line sits at **y = 150**; fighters stand with feet on it. Keep the area y 70 to 150 readable: no busy detail behind the fighters.
- `far.png`: 320x180 distant background that scrolls slowly. Seamless horizontally if the stage scrolls.
- `frames`: 4 to 8 frame loop for animated parts, as `anim-<name>-<n>.png` sheets (a horizontal strip, one cell per frame, each cell the size of that element). Water, fire, banners, lights, crowd, titan steam, rain, glitch. Animation must be visible at 6 to 12 fps.
- Props (breakable things): each prop is `<id>-intact.png` and `<id>-broken.png`, same size, 20 to 60 px wide. 3 to 5 per stage. Plus 3 debris colours.
- Palette: max 24 colours per stage, strong silhouette, high contrast against the floor so fighters read. Lowercase, warm, no text in the art, no em dashes in anything you write.

## 3. What every stage MUST do (the point of the project)
Every stage has a **stage event system** made of 2 to 4 timed events from the vocabulary below. Events trigger on a timer (every N seconds, with a visible 1 second warning), on a condition (a prop is broken, a fighter is cornered, the round passes half time), or on a big hit. They must be **dodgeable, telegraphed and fair**. Invent your own events beyond the list.

Event vocabulary (the engine will implement these; describe parameters in the JSON):
- `shift`: the whole floor slides left, right, up or down for a few seconds (`dir`, `px`, `secs`). Fighters slide with it; an edge can become a wall, a cliff or a hazard.
- `push`: a stage object attacks and shoves fighters toward the other side (a titan hand sweeping in from the left edge, a wave, a wind gust, a train, a giant tentacle). Has `from` (left, right, top, bottom), `damage`, `knockback`, and a 1s tell.
- `strike`: an object slams a spot (titan fist, falling debris, spear, lightning, a boot, a cursed hand). Marks the target x first.
- `collapse`: a floor span or building breaks and falls; leaves a hole or a lower platform. Provide `collapse: [x0, x1]` and the prop to break.
- `rise` / `sink`: floor height changes (water level, lava, platforms rising) for a few seconds.
- `cut`: a stage-wide cutscene moment, e.g. the screen goes dark and a domain pattern appears, the background changes phase (day to night, calm to storm).
- `buff` / `debuff` zones: a lit area that heals, a poisoned area that drains, ice that makes the floor slippery, low gravity, a speed lane.
- `crowd`: spectators in the far layer cheer and throw something in when a combo passes 8 hits.
- `phase`: the stage changes form at 50% round time (`phase2` art swap), so one stage plays two different ways.

Each stage needs at least **one big signature event** that people will describe to a friend. Examples to match in spirit, do not copy blindly:
- Wall Maria: a Colossal Titan's face looks over the wall; every 15s its hand sweeps in from the right and pushes both fighters left across the floor, damaging anyone in the swipe. If someone is cornered against the left wall they take extra damage. Steam blocks the view for 2s after.
- Infinity Castle: every 12s the whole room rotates; floor, walls and ceiling swap, so the arena flips up/down and fighters re-land on the new floor.
- Shibuya: buildings collapse one by one from the left; each collapse drops rubble that stuns and opens a pit.
- Marineford: the ice wall on one side grows toward the middle, squeezing the arena smaller, then shatters.
- Valley of the End: the two statues' water level rises and falls; low tide exposes a slippery stone floor.
- Geofront: platforms slide left and right like elevators, and a giant hand-shaped light sweeps across.
- Hueco Mundo: sand sinks under the feet in one half; the ground moves towards a pit.

## 4. Output format
For each stage give a folder `stages/<NN>-<slug>/` with the PNG files, plus **one `stages.json`** with an entry per stage:

```json
{
  "id": 8, "slug": "wall-maria", "name": "Wall Maria", "series": "Attack on Titan",
  "mood": "dusk, heavy, stone",
  "files": { "stage": "stage.png", "far": "far.png", "anim": [{"name":"steam","frames":6,"fps":8,"x":240,"y":60,"w":64,"h":48}] },
  "floorY": 150, "surface": "stone", "fallDamage": 6, "respawn": [90, 230],
  "props": [{"id":"wall-gate","label":"gate","x":20,"y":96,"width":44,"height":54,"hp":120,"weakness":"blunt","collapse":[10,70],"intact":"wall-gate-intact.png","broken":"wall-gate-broken.png","debrisColors":["#8d8a82","#5f5c57","#c9c4b8"]}],
  "events": [
    {"type":"push","from":"right","every":15,"tell":1.0,"secs":1.4,"damage":9,"knockback":260,"art":"anim-titan-hand","note":"colossal titan hand sweeps left"},
    {"type":"strike","every":22,"tell":1.0,"damage":12,"art":"anim-fist","note":"fist slams a random x near the middle"}
  ],
  "phase2": {"at": 0.5, "far": "far-night.png", "note": "sky turns red, a second titan appears"},
  "music": "dark orchestral, 100 bpm"
}
```
Fields `floorY`, `surface` (stone, grass, ice, water, sand, metal, glass, wood), `fallDamage`, `respawn` (the x range a fighter drops back in), and the props list match the engine's existing stage format, so keep those names exactly.

## 5. Rules
1. Every one of the 32 stages must play differently: not 32 reskins. No two stages may share the same signature event.
2. Events have a visible 1 second tell (a flash, shadow, shake, or sound cue note). Nothing may one-shot a fighter; max single event damage 14 on a 100 HP fighter.
3. Fairness: events must hit both fighters equally (a push moves both, a strike picks a random x).
4. Animated and dynamic: at least 3 looping animated elements per stage, plus the event art.
5. Do the 8 hardest and most spectacular first (Wall Maria, Infinity Castle, Shibuya, Marineford, Valley of the End, Geofront, Hueco Mundo, Tournament Arena), review, then continue with the rest in batches of 8. After each batch stop and wait for review.
6. Put a `contact.png` per batch showing all stages side by side, labelled.
7. At the end, list anything the engine would need that is not in the event vocabulary, so we can add it.
