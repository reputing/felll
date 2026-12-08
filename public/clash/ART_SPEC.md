# Cupcake Clash: pixel art spec

Everything in the game is drawn by code until a PNG replaces it. Drop files here and run
`node scripts/clash-manifest.mjs` (it writes `manifest.json`, which tells the game what exists). Anything
missing keeps its drawn version, so art can arrive one fighter at a time.

The game's logical canvas is **320x180**. Art can be made at any whole multiple (1x, 3x, 4x, 8x). It is
snapped back to the logical grid on load (majority colour per pixel, hard alpha), so a slightly wobbly 3x
export from an AI tool still comes out clean. Real pixel art at exactly 1x is best.

File names use the **slug**: the character's name lowercased with every non-letter removed
("Naruto Uzumaki" becomes `narutouzumaki`). `ROSTER.md` lists the slug for every fighter.

## Fighter sheet: `chars/<slug>.png`
8 columns x 6 rows of **64x72** cells = **512x432** logical px. Facing **right**, transparent background.
Feet stand at the bottom centre of every cell: x = 32, soles on y = 66 (6 px empty below). Never crop.
Height from feet to top of head: about 52 to 56 px. Same palette in every frame (max 16 colours).
`sheet-template.png` shows the grid, the feet line and the frame names.

| row | cells |
|---|---|
| 1 | 0-3 idle A-D, 4-7 walk 1-4 |
| 2 | 8-11 back-walk 1-4, 12 jump rising, 13 jump falling, 14 block (crouched guard), 15 crouch |
| 3 | 16 punch wind-up, 17 punch extended, 18 punch recover, 19 kick wind-up, 20 kick extended, 21 kick recover, 22 rising uppercut, 23 low sweep |
| 4 | 24 ki charge, 25 ki blast, 26 special wind-up, 27 special release, 28 ultimate wind-up, 29 ultimate release, 30 throw grab, 31 throw toss |
| 5 | 32 parry, 33 dash, 34 dodge roll A, 35 dodge roll B, 36 blink, 37 hit stun, 38 launched in air, 39 knocked down flat |
| 6 | 40 get-up, 41 KO falling, 42 KO lying, 43 victory A, 44 victory B, 45 air punch, 46 air kick, 47 dive kick |

Cell 36 (blink) is reserved; it is not drawn yet. When a sheet exists the game uses its frames for
lying down, rolling and diving instead of rotating a standing sprite.

## Portrait: `portraits/<slug>.png`
**28x28** logical px, head and shoulders, slight 3/4 view facing right, transparent background. Used in the
roster grid, the life bars and the cut-ins.

## Ultimate cut-in: `cutins/<slug>.png`
**160x90** logical px (the game draws it at 2x full screen in the middle of the ultimate cut-in), transparent
background, character about 70% of the height. Up to 24 colours.

## Stage: `stages/<n>.png`
**320x180** logical px, opaque, no characters. The fighting floor line is at **y = 150**.
Stages 2 (Sky Peak), 5 (Lava Wasteland) and 7 (Star Arena) are cliff stages: the code draws the void past
x = 34 and x = 286 over the bottom edge, so keep the platform within those lines.

| n | stage | arena rule |
|---|---|---|
| 0 | Sunset City | walls |
| 1 | Moonlit Dojo | walls |
| 2 | Sky Peak | cliff + lightning |
| 3 | Neon Street | electric walls |
| 4 | Sakura Temple | walls |
| 5 | Lava Wasteland | lava edges + geysers |
| 6 | Frost Cavern | ice floor + falling rocks |
| 7 | Star Arena | cliff + meteors |
