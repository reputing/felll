# Prompt: regenerate the rest of the Cupcake Clash roster (sprites, animations, gimmicks) — paste into GPT / another Claude

You are redoing the other ~157 fighters of Cupcake Clash (a 320x180 pixel anime fighter) to the standard of the ten new "gimmick" fighters: Monika, Homura, Bocchi, Mai, Osaka, Kaguya, Komi, Miku, 2B, Zero Two. Each fighter gets (A) a full sprite sheet, (B) eight-frame attack strips, (C) a gimmick kit with **its own passive mechanic**, and (D) three ultimates with three cinematic variants each. Do them in **batches of 5 fighters (each with all of their forms)**, then stop for review.

Inputs you are given: `roster.json` (every fighter, slug, series), `art/clash/GIMMICKS.md` (what each already does), `art/clash/GIMMICK-PROMPT.md` (the ten-fighter format), the existing sheets in `public/clash/f/<slug>/`. Keep each fighter's existing identity: same hair, outfit, palette, silhouette. This is a quality regen, not a redesign.

## A. Sprite sheet `sheet.png` — 512x432, transparent, nearest neighbour
8 columns x 6 rows of 64x72 cells, feet at (32, 66), facing right, one dark outline, 4 to 6 colours per area, selective outlines, big readable head. Cell order (index = row*8 + col):
idle 0-3, walk 4-7, walk back 8-11, jump up 12, jump down 13, block 14, crouch 15, punch 16-18, kick 19-21, uppercut 22, sweep 23, ki charge 24, ki fire 25, special wind-up 26, special go 27, ult wind-up 28, ult go 29, throw grab 30, throw toss 31, parry 32, dash 33, roll 34-35, blink 36, hit 37, air hit 38, down 39, get up 40, KO fall 41, KO lie 42, win 43-44, air punch 45, air kick 46, dive 47.
**Every cell is a different drawing with real acting**: no recolours, no copied cells, no sheet that is a copy of another fighter. Punch 17 and 18, and kick 20 and 21, are picked at random per swing, so both must be good strikes. Weapons: exactly one, never doubled. Heads and twin-tails never duplicated. Nothing cropped at the 64x72 edge.

## B. Attack strips `atk.png` — 512x576 (8 frames x 8 rows, 64x72 cells)
One row per normal, eight frames each (wind-up, anticipation, 2 to 3 active frames with the smear, follow-through, recovery). Rows: 0 jab (p1), 1 second punch / low kick (p2, k1), 2 third punch / second kick (p3, k2), 3 finisher punch / third kick (p4, k3), 4 smash and lunge, 5 uppercut and sweep, 6 spare (a signature normal if the fighter has one), 7 air attacks (airp, airk, dive, spike). Each row must feel like a different move: height, reach, stance. Weapons users swing the weapon; gun users fire; magic users cast.

## C. Gimmick kit (this is the core: no two fighters play the same)
Every fighter has **four moves** (blast, special 1, special 2, ultimate) and **one passive/gimmick mechanic** unique to them. Not everyone gets a projectile: a fighter who cannot shoot has a blast that is a body move or has armour on it (the engine gives projectile-less blasts armour automatically). Moves are lists of timed events using the engine vocabulary: hit, proj, shoot, dash, warp (behind/forward), beam, pillar, meteor, strike, nova, heal, fx, counter_stance, armor, buff, debuff, trap, summon, float, tstop, inv, and `gimmick` events with a `what` the engine will implement (describe each new `what` in the notes).

### The passive: chance, condition and payoff
Write each fighter's passive in this shape, in the notes: `{ trigger, chance, condition, effect, cooldown }`. Make the numbers specific. Examples of the level of detail required:
- **Goku**: Ultra Instinct. When hit, 15% chance to dodge and counter automatically (a huge counter hit, 28 damage). Under 30% HP the chance rises to 30%. Cooldown 1.5s so it cannot loop. Popup "AUTO DODGE".
- **Luffy**: Gear shifts. Every 10 landed hits he advances Gear 2 (+20% speed), Gear 3 (+30% knockback, slower), Gear 4 (armour on all normals). Taking 5 hits drops a gear.
- **Subaru**: Return by Death. Once per round, a lethal hit has a 100% chance to rewind him 8 seconds (HP, position and meter restored) and the enemy keeps what they used.
- **Saitama**: Serious meter. Gains almost no ult meter; each unanswered punch he lands adds 1% to a hidden serious chance. At 25% a hit becomes a one-shot.
- **Sukuna / Gojo / Shigaraki / Madara and the like**: a real, mechanic-changing passive in the same spirit.
Passive vocabulary the engine can run (mix and invent): `chance_counter` (auto dodge/counter with a % that rises at low HP), `crit` (% for x1.5 to x3, optionally on every Nth hit), `stacking` (hits build a meter that unlocks a buff), `comeback` (stronger below 30% HP), `lifesteal`, `revive` (once per round), `rewind`, `armor_below_hp`, `parry_reward`, `random_effect` (a random move or status), `first_strike` (first hit of an exchange does more), `streak` (win-streak or no-damage-streak buffs), `zone` (leaves areas that buff them or hurt the enemy), `transform_at` (changes form at an HP or meter threshold), `aura` (passive damage or slow when close), `bind` / `lock` (takes away one of the enemy's moves or inputs), `stance` (tap a key to swap stance; each stance changes the whole kit).
Rules: chances must be visible to the player (a popup or bar); no passive may exceed 35% proc chance except one-per-round effects; max single-hit damage from a passive 30% of a 100 HP bar; **every passive must give the player something to play around**, not only a stat bonus; keep the fighter's anime identity (a counter fighter counters, a speedster is fast and fragile, a tank has armour).

## D. Ultimates: three per fighter, three cinematic variants each
Each fighter has three named ultimates (hold nothing = 1, Down + ult = 2, Up + ult = 3), each a different move from their canon (use real move names where they exist; invent names in the same voice otherwise). Gameplay (damage, timing) is the same within the kit, with different flavour and impact timing, **but the three cinematics must look clearly different from each other**. For each ultimate produce **three MP4 variants**: variant 1 (plays 70%) about 9 seconds, variant 2 (25%) about 11 seconds, variant 3 (5%, the rare one) about 14 seconds with extra spectacle.
Video spec: 960x540, 60 fps, silent, H.264 **yuv420p** (`-pix_fmt yuv420p -colorspace bt709 -movflags +faststart`). Never 4:4:4 or RGB: it shows green or fails in browsers. File names: `ultimate-<1-3>-variant-<1-3>.mp4`. The fighter is on screen the whole time and the clip ends on them. Camera moves, afterimages, hit freezes, a background that changes. No copyrighted frames, no real text, no other fighter's sprite.

## E. Deliverable per fighter
`review/regen-batch-NN/<slug>/` containing: `sheet.png`, `atk.png`, `notes.json`, `ultimate-{1-3}-variant-{1-3}.mp4` (9 clips).
`notes.json`: `{ slug, name, series, archetype, title, hp, speed, power, gimmick: "one sentence", passive: { trigger, chance, condition, effect, cooldown }, kit: { blast, special_1, special_2, ult: { name, dmg, imp: [ms list], ... } with timed events }, ultimate_cutscenes: [{ name, style, file, variants: [{ file, chance, duration_seconds }] }] , new_gimmick_whats: [ "description of any engine behaviour that does not exist yet" ] }`.
Also one `contact.png` per batch (idle, strike and ult pose of all 5, labelled).

## G. Forms (transformations): every form is redone too
The roster has ~349 forms across the ~167 characters (Goku: Base, Super Saiyan, Blue, Ultra Instinct; Ichigo: Shikai, Bankai, Hollow; Luffy: Gear 2 to 5; Subaru: normal and Return by Death; and so on). Take the form list from `roster.json` (`forms` with the same character index `c`) and regenerate **every one of them**, not only the base. In the game the form key swaps the fighter into the next form when their form gauge is full, so each form must feel like a power step with its own look and rules.
Per form, deliver in `<slug>/` (every form has its own slug, e.g. `goku-ssj`, `goku-ui`):
1. `sheet.png` (48 cells) and `atk.png` (8 rows x 8 frames) as in sections A and B. Same character, clearly escalated: new hair, aura colour, outfit damage, weapon state, bigger stance. The idle and walk cycles must show the form's aura or posture so the player can tell them apart at 64x72.
2. `notes.json` with `form: "Super Saiyan"`, `form_index`, `forms_of: <character slug>`, and what it changes versus the previous form: `{ hp_mult, speed_mult, power_mult, drain_per_sec (how fast the form burns its own HP or ki), duration (seconds, or 0 for permanent until KO), revert_at (hp or meter threshold) }`. Higher forms are stronger but **must have a cost or a risk**: a time limit, HP drain, no guard, a slower recovery. Never a pure upgrade.
3. A **form passive** that replaces or upgrades the base passive: Goku base has a small counter chance, Ultra Instinct has the 15% / 30%-when-low auto-counter; Super Saiyan has +dmg and a cooldown on ki; and so on. Use the same `{ trigger, chance, condition, effect, cooldown }` shape and the section C limits, per form.
4. A **transformation sequence**: a 4-frame `transform.png` strip (64x72 cells: power-up, flash, burst, settle) played when the form starts. Plus a 1 second "revert" frame strip if the form has a drop-out.
5. Ultimates: the base form gets the full three ultimates with nine clips (section D). Every other form gets **one signature ultimate, the form's own named move, with the three variants** (9, 11, 14 seconds), in the same video spec. So the form is not a palette swap: it has its own ultimate name and its own look.
6. Moves: the form's blast, special 1, special 2 and ultimate events may differ from the base (Blue has faster kamehameha, UI dodges); say which ones change and keep the rest.
Rules for forms: each form's sheet must differ from the previous form's in at least the head, outline colour, aura and stance, so `md5` and a side by side check must prove it; a form never inherits a cell unchanged; a one-form character (Zoro, say) only needs its base. Do the base and all forms of one character together, in the same batch, so they read as one family.

## F. Quality gate: check these before you hand a batch over
1. Open the sheet and look at all 48 cells; list any cropped, duplicated or wrong-character cells and **fix them**.
2. md5 every sheet: no two fighters share an image.
3. Weapon count, head count and hair count correct in every cell.
4. `ffprobe` every MP4: yuv420p, 960x540, 60 fps, duration within 1s of target; extract a frame from each and check it is not green, black, cropped or a different character.
5. Passive numbers and ranges obey section C.
6. Same-series fighters must still look like one cast (same line weight, same shading), but each one has its own silhouette and moveset.
7. Every form of each character in the batch is present and visibly different from the form before it.
8. Report anything incomplete rather than hiding it.

Order of work (always a character with all of their forms together): first the 40 most popular fighters (Goku, Luffy, Naruto, Saitama, Gojo, Sukuna, Tanjiro, Levi, Eren, Mikasa, Subaru, Rem, Deku, All Might, Light, L, Ichigo, Zoro, Sanji, Vegeta, and so on), then the rest. After each batch of 5, stop and wait for "approved" before the next.
