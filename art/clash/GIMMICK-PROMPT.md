# Prompt: build a Cupcake Clash gimmick fighter (copy everything below into another Claude)

You are making one fighter for Cupcake Clash, a 320x180 pixel-art anime fighter. Do the characters one at a time. For each character produce a sheet, a notes file and 3 ultimate previews, then stop and wait for review.

## 1. Pick a gimmick first
Every fighter changes how the match is played. Decide the one rule that makes them themselves BEFORE drawing. Not everyone gets a projectile: Bocchi hides in a box, Mai goes invisible, Osaka does random things. Write it down as one sentence.
Examples already built: Monika deletes a move and rewrites the arena rules; Homura stops time and holds her bullets in the air; Bocchi's anxiety rises near the enemy until she does a solo; Mai turns invisible every 10s; Osaka picks a random move; Kaguya baits first attackers; Komi fights silently and the HUD hides her combos; Miku's hits are stronger on the 128 bpm beat; 2B's pod fires on its own and her ult leaves her at 1 HP; Zero Two burns her own HP until she partners up, and E summons Strelizia.

## 2. Sprite sheet: `sheet.png`, 512x432, transparent, nearest neighbour
Grid 8 columns x 6 rows of 64x72 cells, feet at (32,66), facing right, one outline colour, 4 to 6 colours per area. Cell order (index = row*8+col):
idle 0-3, walk 4-7, walk back 8-11, jump up 12, jump down 13, block 14, crouch 15, punch 16-18 (wind-up, strike, strike2), kick 19-21, uppercut 22, sweep 23, ki charge 24, ki fire 25, special wind-up 26, special go 27, ult wind-up 28, ult go 29, throw grab 30, throw toss 31, parry 32, dash 33, roll 34-35, blink 36, hit 37, air hit 38, down 39, get up 40, KO fall 41, KO lie 42, win 43-44, air punch 45, air kick 46, dive 47.
Every cell must be a DIFFERENT drawing. The engine picks punch 17 or 18 at random each swing (and kick 20 or 21), so those pairs must both look like good strikes. Draw real acting, not recolours. Do not leave placeholder or copied art (two of the last batch were identical).

## 3. `notes.json`
`{ "slug": "monika", "name": "Monika", "series": "Doki Doki Literature Club", "title": "...", "gimmick": "one sentence", "kit": { "blast": {...}, "special": {...}, "special2": {...}, "ult": {...} } }`

## 4. Kit: events the engine understands
Each move is a name, a damage number, a cost and a list of timed events `{t: ms, k: kind, ...}`. Kinds: hit (dmg, kb, stun, reach), proj (speed, r, shape, pierce, homing, life), shoot, dash, warp (behind/forward), beam, pillar, meteor, strike, nova, heal, fx, counter_stance, armor, buff, debuff, trap, summon, float, tstop, inv, and `gimmick` with `what` one of: delete, tstop_hold (a = seconds), box (a), invis (a). A new gimmick needs a new `what`; list it and describe what it should do, the engine side is written by the owner. Impact times of the ultimate go in `imp` (ms list, 3 to 40 entries). Ult name must be 2 to 4 words.
Give each move a purpose in the character's rule, not just damage. Blast = cheap pressure, special = the gimmick set-up, special2 = the payoff, ult = a 4 to 7 second cinematic where the character is on screen the whole time and ends on them.

## 5. Ultimate previews
3 silent mp4 clips of the ult (the attacker's frames only, 60fps feel, camera moves, afterimages, hit freezes). They are reference for the owner; the game plays the ult live from the sheet.

## 6. Delivery
Put each character in `review/gimmick-batch-NN/<slug>/` with `sheet.png`, `notes.json`, `ultimate-1..3.mp4`. Then the owner runs `python3 scripts/clash-gimmick.py <batch dir>`, which copies the sheet, builds the cut-in and head icons, and registers the roster entry from `notes.json`.
Rules: lowercase warm copy, no em dashes, no text bigger than 1x in the art, nobody copies another fighter's silhouette.

## 7. Video format (required)
Encode every ultimate clip as H.264 **yuv420p** (`-pix_fmt yuv420p -colorspace bt709 -movflags +faststart`), 960x540, silent. 4:4:4 / RGB H.264 shows green or fails in browsers. Name them `ultimate-<1-3>-variant-<1-3>.mp4` (variant 1 plays 70% of the time, 2 25%, 3 5%). The game picks the variant once when the ultimate starts; the three ultimates are chosen with T, Down+T and Up+T.
