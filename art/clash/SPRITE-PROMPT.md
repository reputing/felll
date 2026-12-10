# Prompt: regenerate the small sprites around each character's kit

Paste everything below the line into Claude together with `GIMMICKS.md` and the roster pack (`CLAUDE-HANDOFF.md`, `engine-index.json`, `fighters/<slug>/fighter.json`).

---

You are redrawing the in-fight sprites for Cupcake Clash, a 320x180 pixel anime fighter. Use the attached `GIMMICKS.md` as the source of truth for what each character does. **The sprites must show the gimmick.** A character is defined by the one thing they do that nobody else does, and their animations should make that readable from across the screen. Do not give everyone the same punch, kick and fireball.

## The rule that matters most

**Not every character needs a long-range attack.** Do not draw a "ki blast" pose for a character who never fires one. Pick the kit from `GIMMICKS.md` and draw only the moves that kit needs:

- Zoner or gunner (Sinon, Spike, Sasuke, Frieza): a real ranged pose, with the weapon or hand visible.
- Rushdown (Sonic, Killua, Rock Lee, Sanji): no blast pose at all. The B button becomes a dash, a rush or a leap. Draw motion smears and a lunge.
- Grappler (Reiner, Rika, Zenitsu asleep): the B button is a grab. Draw the reach and the hold, not a projectile.
- Trickster (Aizen, Itachi, Hisoka, Monika): the B button sets something up (a decoy, a gum line, a delete). Draw the casting gesture.
- Summoner (Megumi, Lucy, Sung Jinwoo, Ainz): draw the call, plus a small summon sprite.
- Tank or counter (Darkness, Saitama casual, Alphonse): a hard guard stance and a counter, not a wind-up.
- Setplay (Edward, Roy, Kurama, Minato): the pose that places the trap, the clap, the snap, the seed.

If a character has no ranged move, reuse the cell for their gimmick pose instead. Say in your notes which of the 4 archetypes you chose for each character and why.

## Technical spec (keep exactly)

- One frame is **64x72 px** at 1x. The feet sit at **(32, 66)**. The character faces **right**. Transparent background, no anti-aliasing, a limited palette per character (max about 24 colours), a 1px dark outline.
- Sheet: **8 columns x 6 rows = 48 frames**, in this cell order:
  - 0-3 idle, 4-7 walk, 8-11 walk back, 12 jump up, 13 jump down, 14 block, 15 crouch,
  - 16-18 punch, 19-21 kick, 22 uppercut, 23 sweep,
  - 24 ki charge, 25 ki fire (the ranged pose; see the rule above), 26 special wind, 27 special go, 28 ult wind, 29 ult go,
  - 30 grab, 31 toss, 32 parry, 33 dash, 34-35 roll, 36 blink,
  - 37 hit, 38 air hit, 39 down, 40 get up, 41 KO fall, 42 KO lie,
  - 43-44 win, 45 air punch, 46 air kick, 47 dive.
- Attack strips (`attacks.png`): 8 columns, one row per normal route in this order: jab, jab 2, hook, launcher, forward, down, back, air. Every row is 8 frames with clear anticipation, a contact frame that sells the hit, and recovery. The contact frame should be where the hitbox is.
- Portraits are untouched. Do not change the faces.
- Colours: keep the character's iconic palette (hair, outfit, signature item). Do not copy official art. Re-draw the shapes at this size.

## What to draw for each character

For every character in `GIMMICKS.md`, in order:

1. Read their line. Name the one gimmick.
2. Choose which cells carry it: usually 26-27 (special), 24-25 (blast or charge), the stance in 0-3 (idle can show it: Gojo's floating, Mikasa's ready crouch), and the hit strips.
3. Draw the whole sheet. Make the idle readable first. If you cover the face and look at only the silhouette, you should know who it is.
4. Mark the weapon or limb in a separate transparent layer (`weapon.png`) when the kit swaps it (Erza's armours, Marin's cosplay, Luffy's gears, Kirito's dual swords).

## Forms

Forms that change the playstyle (Luffy gears, Goku forms, Erza armours, Ichigo Bankai, Eren Titan) are not recolours. Redraw their silhouette and their normals to match the new kit: bigger and slower, or thinner and faster. Recolour-only forms are allowed only where the kit does not change.

## Order of work

1. The ten characters that change the rules (Monika, Homura, Bocchi, Mai, Osaka, Kaguya, Komi, Miku, 2B, Zero Two).
2. Existing roster characters with a ★.
3. Everyone else.

After each batch, produce a contact sheet with each character's idle, special and ult cells side by side, and list which archetype you chose. Stop after each batch for review.

## Don'ts

- Do not make everyone throw an energy ball.
- Do not give melee characters a fake ranged pose.
- Do not put a gun in the hand of anyone who does not use one. LLENN, Pitohui, Sinon, Spike, Faye, Alucard, Loid and Revy are the only gun users.
- Do not use text or UI inside sprites.
- Do not draw sexualised proportions. These are small fighting sprites.
