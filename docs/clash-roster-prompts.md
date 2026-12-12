# Clash roster brief: every character, every form

167 characters, 359 forms (the whole roster in public/clash/roster.json today; add 6 more and they slot in at the end).
Each entry has a **look** (what ChatGPT draws), a **GIMMICK** (a mechanic that is theirs alone) and a
**ULT** (a one-of-a-kind ultimate animation). Paste one entry into the master prompt below.

## Game words the gimmicks use

| word | meaning in Clash |
| --- | --- |
| ult bar | the 0 to 100 meter; 100 pops an ultimate, 50 is a roman cancel |
| ki | the resource blasts and specials spend |
| guard | the guard meter; breaking it stuns |
| health bars | each fighter has 4 to 6 stacked bars |
| push | knocks the enemy across the map |
| stun | the enemy cannot act for a moment |
| props | breakable stage objects and floor spans |

## Master prompt A: the 48-cell battle sheet

```text
Pixel-art fighting-game sprite sheet. CHARACTER: [NAME] ([SERIES]), form [FORM]. LOOK: [LOOK].
Chibi proportions (head about 1/3 of body), selective dark outline, 2-3 flat shades per colour, no gradients, no anti-aliasing, no blur.
Transparent background, character faces RIGHT in every cell, feet on the same baseline in every cell, nothing crosses a cell edge.
Grid: 8 columns x 6 rows = 48 cells, each 192x216 px (a 64x72 sprite at 3x). Total 1536x1296 PNG.
Cells in order: 0-3 idle loop, 4-7 walk, 8-11 walk back, 12 jump up, 13 jump down, 14 block, 15 crouch,
16-18 punch combo, 19-21 kick combo, 22 uppercut, 23 sweep, 24 charging ki, 25 firing a blast, 26 special wind-up, 27 special release,
28 ultimate wind-up, 29 ultimate hero pose, 30 grab, 31 toss, 32 parry, 33 dash, 34-35 roll, 36 blink (thin streak of light),
37 hit, 38 air hit, 39 knocked down, 40 getting up, 41 KO fall, 42 KO lying, 43-44 victory, 45 air punch, 46 air kick, 47 dive attack.
Same character and palette in all 48 cells. Show the GIMMICK visually where it fits (aura, weapon, marks): [GIMMICK].
```

## Master prompt B: the ultimate animation (cut-in film)

```text
Pixel-art ULTIMATE CUT-IN for a fighting game, 16:9. A 4x4 grid of 16 keyframes, each 480x270 px (total 1920x1080), read left to right, top to bottom, in order of time.
Style: crisp pixel art, no blur, limited palette per frame, big readable silhouettes, speed lines and impact frames allowed, dramatic framing like a 90s anime finisher.
Fighter: [NAME] ([SERIES]) in form [FORM], look: [LOOK]. The target is a generic rival in a neutral gi.
Story in 16 beats: keyframes 1-3 build-up and aura, 4-6 the signature windup, 7-10 the strike/attack itself, 11-13 the impact and the world reacting, 14-16 the aftermath and finishing pose.
The ULTIMATE: [ULT]. Every keyframe must differ clearly from the last so it can be tweened into a smooth 30 fps loop.
```

---

# DRAGON BALL

**GOKU**
- **Base** (orange gi, spiky black hair). GIMMICK: *Training Combo*: each unblocked hit in a row adds 1% damage and 1 ki, resets on being hit. ULT *Kamehameha*: the camera orbits as the blue wave carves a trench through three layers of the horizon, the final frame is the trench lit from inside.
- **Kaioken** (red aura, red-shifted gi). GIMMICK: *Times Mode*: tap special to stack x2/x3/x4; each stack hits harder but drains 1 HP a second. ULT *Kaioken Times Four*: his body sheds afterimages in red rings, each ring a hit, the stage colours invert on the last.
- **Super Saiyan** (gold spikes, green eyes). GIMMICK: *Sparking Rage*: below 50% HP the aura thickens and normals gain a second hit. ULT *Namek Meteor*: a rolling punch storm pins the enemy to the sky as a planet cracks behind them.
- **Super Saiyan 2** (gold, lightning arcs). GIMMICK: *Static Field*: lightning on a successful dodge zaps nearby enemies for chip damage. ULT *Lightning Ascension*: he climbs a ladder of thunder bolts, each bolt a kick, and the last drives down like a spear.
- **Super Saiyan 3** (long gold hair, no eyebrows). GIMMICK: *Third Form Strain*: ki cost halves for blasts but he loses 1 ki a second; at 0 ki he drops to base. ULT *Dragon Fist*: a golden dragon of ki coils around him and bites through the enemy.
- **Super Saiyan God** (crimson hair, soft red aura). GIMMICK: *Divine Calm*: standing still for 2 seconds fully recharges 10 ki. ULT *God Kamehameha*: the wave is red-gold fire shaped like a phoenix that sweeps the arena twice.
- **Super Saiyan Blue** (blue hair, ice aura). GIMMICK: *God Ki Burst*: dashing through a projectile absorbs it as ki. ULT *God Blue Kamehameha*: the sky turns deep blue, the beam splits into seven threads that braid into one.
- **Ultra Instinct Sign** (silver-tinged hair, glowing eyes). GIMMICK: *Auto Counter Gauge*: a small gauge under the HP bar fills as he guards; when full, the next hit he takes is dodged and he teleports behind the enemy, shoving them across the entire map and stunning for 1.5 seconds. ULT *Sliding Kamehameha*: silver afterimages slide around the enemy, each firing a mini beam at once.
- **Mastered Ultra Instinct** (silver hair, silver aura, calm face). GIMMICK: *Silver Autopilot*: every normal dodged by him within 2 seconds auto-counters with a free combo; gauge never drains. ULT *Autonomous Onslaught*: the screen goes silent and monochrome; only his motion is colour, hundreds of afterimage strikes, the sound returns on the last blow.

**VEGETA**
- **Base** (blue spandex, armour, scouter off). GIMMICK: *Pride Meter*: taunting fills the ult bar 5% but opens him up for 1 second. ULT *Galick Gun*: purple beam fired from a hand-over-hand pose, the beam outline copies his scowl.
- **Super Saiyan** (gold hair, widow's peak). GIMMICK: *Prince's Pressure*: close-range hits push 20% further. ULT *Big Bang Attack*: a glowing sphere forms over his palm, the camera falls into it, and a star explodes inside.
- **Super Saiyan 2** (gold, lightning). GIMMICK: *Royal Spark*: parrying releases a lightning ring. ULT *Final Flash*: yellow beam with a split-second white flash that cuts to a long shot of a destroyed horizon.
- **Majin Vegeta** (M on forehead, black aura). GIMMICK: *Defiant Mark*: once a round, at 1 HP he explodes with 8 ki and a damage boost. ULT *Final Explosion*: he gathers a pink-red aura, grabs the enemy in a bear hug and detonates; the screen whites out, he is gone, a single boot remains.
- **Super Saiyan Blue** (blue hair, blue armour glow). GIMMICK: *Calibrated Ki*: blocked blasts refund 3 ki. ULT *Gamma Burst Flash*: twin hands, twin beams, a flash that leaves a crescent moon-shaped scorch.
- **Ultra Ego** (purple-pink aura, scowl, bloody grin). GIMMICK: *Battle Appetite*: taking an unblocked hit grants 2 ki and +3% damage, stacks 5 times. ULT *Sphere of Destruction*: a violet sphere of destruction grows until the arena warps, he flicks it with two fingers.

**GOHAN**
- **Kid** (purple gi, headband, red cape). GIMMICK: *Piccolo's Training*: air normals grant a second jump. ULT *Masenko*: a double-hand beam that leaves a ghost of Piccolo behind him for a second.
- **Teen Super Saiyan 2** (torn gi, golden spikes, lightning). GIMMICK: *Casting Stance*: standing still 0.6 seconds makes specials cost 2 ki less. ULT *Father-Son Kamehameha*: a translucent Goku stands behind him, their hands overlap, the beam is doubled.
- **Ultimate Gohan** (white hair, Z sword grip, orange gi). GIMMICK: *Potential Unleashed*: the first hit taken each round fills 15% ult bar. ULT *Potential Unleashed*: the world flashes white as an unseen force lifts him, he strikes once and the whole stage splits in a perfect straight line.
- **Beast** (white spikes, long hair, glowing red eyes). GIMMICK: *Beast Rage*: below 40% HP all his hits stun for 0.3 seconds. ULT *Beast Special Cannon*: a spinning drill beam, white core with purple outline, drilling through the screen.

**PICCOLO**
- **Base** (green skin, turban and cape). GIMMICK: *Namekian Regen*: heals 3 HP after 4 seconds without being hit. ULT *Special Beam Cannon*: two fingers on his forehead, a drill beam, a pierced wall in silhouette.
- **Orange Piccolo** (orange skin, huge). GIMMICK: *Giant Hold*: his grab range is 50% larger. ULT *Orange Demonic Crush*: he grows to fill the screen, an enormous palm crushes down, tiny stars scatter.

**FRIEZA**
- **First Form** (horned, big, hovering). GIMMICK: *Tyrant's Float*: hovers for 0.2 seconds at the apex of jumps. ULT *Death Ball*: a purple ball grows on a raised finger until the whole cloud sky is a shadow.
- **Final Form** (white and purple, sleek). GIMMICK: *Cold Psycho*: charged blasts home in on the enemy. ULT *Nova Strike*: a luminous orb of pink-white energy, he crashes into the enemy through a meteor-like burst.
- **Golden Frieza** (all-gold, tail raised). GIMMICK: *Golden Reserves*: ki refills 25% when he blocks. ULT *Earth Breaker*: a golden disc he throws at the planet; the cracks form his silhouette.
- **Black Frieza** (black body, gold trim, lightning). GIMMICK: *Mirror Ink*: his hits leave a black stain that slows the enemy 20%. ULT *Ten-Year Death Strike*: a shadow of ten years of training is shown as ten fast flashes before a single impact.

**FUTURE TRUNKS**
- **Base** (lavender hair, jacket, sword). GIMMICK: *Scabbard Timing*: walking forward lengthens the next sword hit. ULT *Burning Attack*: both hands burn into a fireball with a rotating ring of flame.
- **Super Saiyan** (gold, black jacket). GIMMICK: *Draw Window*: perfect parries grant a free sheathed slash. ULT *Final Flash Draw*: draws the sword and the cut is the beam, a horizontal wave.
- **Rage Super Saiyan** (bulging, veins, gold). GIMMICK: *Rage Meter*: the more HP missing, the bigger his sword reach. ULT *Sword of Hope*: the blade lifts to the sky, a column of light drops, the enemy is sliced into two shadows.

**ANDROID 18**
- **Base** (blonde bob, denim, scarf). GIMMICK: *Infinite Reserve*: every 2 seconds of walking gives 2 ki, but she cannot use the ult bar for blasts. ULT *Sadistic Dance*: a rhythmic kick-and-twirl choreography, the screen shows her in a dance floor of light.


# NARUTO

**NARUTO**
- **Base** (orange jacket, whisker cheeks, headband). GIMMICK *Clone Swap*: special spawns one clone for 4s; tap special again to swap places with it (dodges anything). Clone dies in one hit and gives +3 ki when it does. ULT *Wind Rasenshuriken*: a clone holds the sphere, Naruto throws it, the four wind blades unfold like a flower; inside the explosion the horizon is a pinwheel of tiny cuts.
- **Sage Mode** (orange eye bars, red toad cloak). GIMMICK *Nature Sense*: after standing still 1s, the next projectile or melee hit is auto-dodged and slides him forward. Moving cancels it. ULT *Sage Wind Shuriken*: two toad statues rise out of the ground on either side and chant, the shuriken is huge and carved like a toad.
- **Kurama Chakra Mode** (gold cloak, fox ears, tails). GIMMICK *Chakra Arm*: every punch also fires a half-speed ghost arm that hits again. ULT *Tailed Beast Bomb*: the nine-tailed fox silhouette fills the sky behind him and swallows the sun; the bomb is black with a white rim, cut to a silent wide shot of the blast.
- **Baryon Mode** (full gold chakra aura, steam). GIMMICK *Life Burn*: loses 1 HP a second but hits 40% harder and is immune to knockback. Pops out at 15% HP and he falls to a knee. ULT *Baryon Last Burst*: his body glows from the inside until the skeleton shows through, one punch as a gold flash, the stage ground melts into liquid.
- **Six Paths Sage Mode** (white-gold robe, black truth-seeking orbs). GIMMICK *Orb Guard*: two orbs orbit him and auto-block the first two hits, then return in 6s. ULT *Six Paths Shuriken*: the orbs float up and become a ring of black moons, the shuriken passes through and each moon fires one beam.

**SASUKE**
- **Base** (blue shirt, white rope belt, katana). GIMMICK *Chidori Edge*: first dash each exchange leaves a lightning trail that zaps for chip damage. ULT *Kirin Thunderfall*: the sky goes black, a single bolt shaped like a dragon coils downward, the exposure flashes negative.
- **Curse Mark** (grey skin, black flame marks, wings). GIMMICK *Curse Rise*: marks spread over the body in stages as HP falls; each stage +10% speed, -5% defence. ULT *Cursed Chidori*: black lightning crawls over the screen like veins, the enemy is pinned by a hand of black chakra.
- **Mangekyo Sharingan** (red eyes, bleeding tears). GIMMICK *Amaterasu*: special sets a black flame on the enemy that burns 3s and cannot be extinguished by guard. ULT *Kagutsuchi Spikes*: a spreading ring of black flame that forms spikes, one spike per frame, enemy impaled in silhouette.
- **Susanoo** (purple ghost armour, bow). GIMMICK *Ribcage Shield*: a ghost ribcage absorbs 20 damage, then breaks and leaves him open for 1s. ULT *Indra's Arrow*: the full-body Susanoo draws a flaming arrow that lights the entire map, the arrow leaves a trail like a comet.
- **Rinnegan** (ripple eyes, black cloak, horn). GIMMICK *Shinra Tensei Gauge*: a gauge under the HP bar fills as he blocks; when full, a shockwave pushes the enemy across the whole map and stuns 1.5s. ULT *Planetary Devastation*: rocks lift into the sky, form a moon, and he pulls it down, the enemy visible in a crater.

**KAKASHI**
- **Base** (mask, silver hair, one eye covered). GIMMICK *Copy Ninja*: after being hit by a special, can copy it for one free use. ULT *Raikiri Pursuit*: a lightning hound runs along the floor, its howl is a speech bubble.
- **Mangekyo Sharingan** (red eye, scar). GIMMICK *Kamui*: dodge key makes him intangible 0.4s and swaps places with the enemy's shadow. ULT *Kamui Warp Crush*: space twists into a spiral, the enemy is half-vanished into a purple vortex and returns missing a piece.
- **Susanoo** (blue ghost armour). GIMMICK *Ghost Guard*: guard has no meter damage but costs ki. ULT *Susanoo Raikiri*: a ghost samurai hand holds a giant lightning blade through three screens of the stage.

**ITACHI**
- **Base** (Akatsuki cloak, red clouds, crow). GIMMICK *Crow Feint*: special turns him to crows and re-forms behind the enemy. ULT *Tsukuyomi*: the world turns to a red-black negative, the enemy is tied to a cross and stabbed 72 times in one second, frames flicker.
- **Susanoo** (red ghost armour, mirror). GIMMICK *Yata Mirror*: reflects the first projectile every 8s. ULT *Totsuka Seal*: a sword of sealing drawn through the enemy, the soul drains into a gourd drawn in ink.
- **Edo Tensei** (cracked grey skin). GIMMICK *Reanimated*: regains 2 ult bar per second out of combat. ULT *Edo Moon Thread*: thin threads descend from a blood moon and tie the enemy like a puppet, each thread snaps one by one.

**SAKURA**
- **Base** (pink hair, red top, black gloves). GIMMICK *Healing Palm*: crouch heals 1 HP a second, and she can mend a stage prop. ULT *Crater Palm*: a punch that sinks the ground into a perfect circle crater, the camera tilts down.
- **Strength of a Hundred Seal** (diamond mark, glowing lines). GIMMICK *Seal Release*: spends 30% HP to double damage 5s. ULT *Hundred Seal Quake*: the mark spreads across her body, the strike makes the whole map drop one floor.

**HINATA**
- **Base** (lavender eyes, dark hair, jacket). GIMMICK *Gentle Fist*: hits drain 2 ki each. ULT *Eight Trigrams 64*: a trigram floor spreads, 64 white strikes in rhythm, the enemy's chakra points light up as stars.
- **Byakugan Twin Lion Fist** (blue lion heads on her hands). GIMMICK *Lion Guard*: a successful block bites back with a free chakra lion. ULT *Twin Lion Palms*: two blue lions roar and chase from both sides, meet in the middle.

**MINATO**
- **Base** (yellow hair, white cloak, 3-prong kunai). GIMMICK *Raijin Mark*: special throws a kunai; press again to teleport to it. ULT *Flying Raijin Split*: a hundred marked kunai fill the screen, each flash a teleport strike, he appears in 8 spots in 1 second.
- **Nine-Tails Chakra Mode** (gold cloak). GIMMICK *Chakra Chain*: chains pin the enemy in place for 1s at the end of a combo. ULT *Kurama Twin Rasengan*: two giant spheres form on two chakra arms and are slammed together on the enemy.

**ROCK LEE**
- **Base** (green jumpsuit, bowl cut, bandages). GIMMICK *Taijutsu Only*: no ki, but +50% dash speed and unlimited dashes. ULT *Hidden Lotus*: bandages unwind to bind, he spins the enemy up into the sky, and drops in a lotus pattern.
- **Eight Gates (Gate of Death)** (red aura, steam, bulging veins). GIMMICK *Gate Count*: each 8s opens another gate: +10% speed, -5 HP. At gate 8 he is too fast to see but dies at 0 HP. ULT *Red Steam Lotus*: a red-blur sequence, skeleton visible, the final impact is a steam explosion in the shape of a lotus.

**GAARA**
- **Base** (red hair, gourd, kanji). GIMMICK *Sand Shield*: absorbs the first hit each round. ULT *Sand Burial*: a hand of sand rises from the ground and closes, the enemy is a puppet in a cube.
- **Sand Armor** (armoured in sand, third eye). GIMMICK *Counter Spikes*: blocking releases sand spikes. ULT *Sand Coffin Dome*: a dome encloses the stage, a sand pyramid, the stars shine through the tiny holes.

**MADARA**
- **Base** (spiked black hair, red armour, war fan). GIMMICK *Gunbai Reflect*: reflects projectiles at double speed. ULT *Heavenly Obstruction*: he fans a meteor from the sky, the impact lights the camera.
- **Susanoo** (huge purple skeletal giant). GIMMICK *Giant Stance*: armour on all specials. ULT *Mountain Splitter*: a mountain-sized sword cleaves the ground in two, the halves slide.
- **Six Paths Madara** (white hair, horns, Rinnegan). GIMMICK *Truth Orbs*: seven orbs reflect any projectile. ULT *Infinite Tsukuyomi*: a moon eye opens above the stage, everyone is entranced in a white dream.

**JIRAIYA**
- **Base** (white mane, red vest, scroll). GIMMICK *Toad Summon*: calls Gamabunta's foot to block a lane. ULT *Toad Flame Torrent*: a huge toad spits oil and fire, a frog's mouth fills the screen.
- **Sage Mode** (toad marks, red cloak). GIMMICK *Natural Energy*: standing still builds armour. ULT *Sage Art Great Ball*: a giant spinning ball of hair and sage chakra, rolls across the stage.

# ONE PIECE

**LUFFY**
- **Base** (straw hat, red vest, rubber limbs). GIMMICK *Rubber Body*: projectiles bounce off him back at half power. ULT *Elephant Gatling*: the fists are drawn as cartoon speed blurs that fill the frame, the last fist is a giant elephant stamp.
- **Gear 2** (steaming pink skin). GIMMICK *Blood Pump*: +30% speed, loses 1 HP a second. ULT *Jet Gatling*: fists leave steam trails that spell JET across the frame.
- **Gear 3** (giant inflated fist). GIMMICK *Bone Balloon*: after a Gear 3 hit he deflates and moves slowly for 1.5s. ULT *Grizzly Magnum*: a giant fist shaped like a bear's head, the roar is a speech bubble.
- **Gear 4 Boundman** (black-and-gold muscle). GIMMICK *Boundman Bounce*: rebounds off walls and hits again. ULT *King Kong Gun*: a gorilla-shaped fist in a comic panel, the enemy flies out of the frame.
- **Gear 4 Snakeman** (long coiling arms). GIMMICK *Snake Pass*: attacks pass through guard for 30% chip. ULT *Black Mamba*: a cobra of black haki strikes six times from six angles.
- **Gear 5 (Nika)** (white hair, cloud body, drums). GIMMICK *Toon Force*: random cartoon effects (stretch, squash, anvil) on hits; a gauge fills to a joyous freeze frame. ULT *Bajrang Gun*: a cartoon giant fist lands, the stage becomes a drum, the enemy bounces like rubber.

**ZORO**
- **Base** (green hair, three swords, green haramaki). GIMMICK *Three Blades*: a stack counter: each sword hit adds a notch, three notches is a free triple slash. ULT *Three Thousand Worlds*: three slashes, each as a purple moon-crescent, the world is cut into three layers that slide apart.
- **Three-Sword Style / Asura** (nine-headed demon behind him, sword in mouth). GIMMICK *Asura Phantom*: two shadow arms swing alongside free. ULT *Dead Man's Game*: three demon faces rise behind him and bite from three directions.
- **Enma Haki** (black coating on blade, Enma). GIMMICK *Enma Drain*: each swing costs 2 ki, but each hit refunds 3. ULT *King of Hell*: a black wave of haki, a king's crown of fire.

**SANJI**
- **Base** (black suit, cigarette smoke, never uses hands). GIMMICK *Kick Rhythm*: three kicks in a row without being hit makes the fourth a free launcher; his punches do nothing. ULT *Concasse Kick*: the enemy is drawn as a butcher's diagram with dotted cut lines, each kick lands on one line and the enemy comes apart into plated cuts, a restaurant bell dings.
- **Diable Jambe** (leg burning white-hot, red-glowing shoe). GIMMICK *Overheat Leg*: every kick burns for 2s, but the leg gets hotter; at 5 stacks he must stop kicking for 2s. ULT *Flambage Shot*: he spins on one hand like a break-dancer, a flame wheel grows until the stage floor is an orange disc, one kick makes the disc a comet.
- **Germa Raid Suit** (red-blue armour cape, black visor). GIMMICK *Invisible Shell*: dash makes him invisible 1.5s; the first hit from invisibility is a guaranteed crit. ULT *Stealth Sky Crush*: the arena goes dark, only his glowing visor eyes blink across the sky three times, a single massive heel from above.

**NAMI**
- **Base** (orange hair, bikini top, Clima-Tact staff). GIMMICK *Weather Dial*: the staff cycles sunny, rain, thunder each 6s; rain slows everyone, thunder adds chip damage to her blasts. ULT *Thunderbolt Tempo*: she draws a cloud on the stage like a doodle, the cloud comes alive and drops a bolt shaped like her signature.
- **Zeus Thunder Tempo** (small storm cloud mascot on her shoulder). GIMMICK *Zeus Charge*: Zeus charges whenever she is hit; at full he fires a free lightning bolt. ULT *Zeus Thunderbolt*: Zeus puffs up into a face-sized thunder cloud with a crown, the lightning is a thick golden road to the enemy.

**ACE**
- **Base** (orange cowboy hat, freckles, tattoos). GIMMICK *Fire Body*: enemies who touch him take chip damage; he cannot be grabbed. ULT *Great Flame Emperor*: a giant sun spawns over the stage, shrinks to his palm, he flicks it like a coin.
- **Fire Fist** (flame body, hat flames). GIMMICK *Ember Trail*: dashes leave fire 3s. ULT *Fire Fist*: a fist made of a phoenix-shaped fire, the enemy is a silhouette inside a cross.

**TRAFALGAR LAW**
- **Base** (spotted hat, huge sword). GIMMICK *Room Swap*: swaps places with the enemy once per round. ULT *Room Amputate*: a blue dome grows, the enemy's body is cut into cubes and swapped in the wrong order, the head ends on the chest.
- **Room (Gamma Knife)** (hands raised, translucent cage). GIMMICK *Room Zone*: inside the dome he is 25% faster and all his projectiles can be teleported once. ULT *Room Surgical Collapse*: the dome shrinks until it is a lab table, a scalpel icon, and the enemy is the patient on screen.

**SHANKS**
- **Base** (red hair, one arm, black cloak). GIMMICK *Haki Pressure*: standing still 2s makes the enemy's guard meter shake and drop 20%. ULT *Divine Departure*: the screen stands still, then a diagonal crack spreads from his sword across the whole frame like glass.
- **Conqueror's Haki** (red-black lightning aura). GIMMICK *Conqueror's Ring*: special sends a wave that knocks everyone down and drains 20 ult bar. ULT *Departure Thunder*: black-red lightning branches in the sky into a dragon silhouette that slams the stage.

**BOA HANCOCK**
- **Base** (black hair, snake cape, heart earrings). GIMMICK *Love Stone*: an enemy who lands 3 hits in a row on her turns to stone for 1s. ULT *Love Love Beam*: a pink heart beam, the stone statues of the enemy appear in a row.
- **Mero Mero Mellow** (golden perfume aura). GIMMICK *Perfume*: enemy ult gain is halved while she is in neutral. ULT *Perfume Arrow Storm*: a thousand golden heart arrows fall in a rain, each carries a smile face.

# ONE PUNCH MAN

**SAITAMA**
- **Base** (bald, yellow suit, white cape, red gloves). GIMMICK *Casual Hit*: every hit does only 1 damage, but each hit adds a boredom stack; at 5 stacks the next punch is a One Punch that removes a full health bar. ULT *Serious Punch*: the screen is a dull flat colour for 2s while he does nothing, then one punch, the frame cuts to silence and the clouds on the whole screen part.
- **Serious Mode** (same, eyes narrowed, sweat). GIMMICK *Serious Series*: all normals are fixed 4-hit combos that cannot be blocked on hit 4. ULT *Serious Punch Squared*: the punch is shown twice, second on top of first, the planet-sized shockwave is drawn in a flat comic style with halftone dots.

**GENOS**
- **Base** (blond cyborg, black core). GIMMICK *Burning Core*: blasts burn; each use heats a gauge; at full he must vent for 1.5s. ULT *Incineration Cannon*: a countdown 3-2-1 on his chest, a white-orange beam that evaporates the background to blank paper.
- **Upgraded Genos** (new silver armour, dual cores). GIMMICK *Dual Core*: blasts fire two at once at a slight angle. ULT *Dual-Core Incineration*: two beams spiral around each other like DNA and merge to a single pillar.
- **Incinerate Mode** (cracked armour, white flames). GIMMICK *Overload*: after 12s he explodes and loses a bar, but all damage x1.6. ULT *Ten-Second Cannon*: a ten-digit timer fills the screen, each frame he shaves off one second, the last frame is the explosion.

**TATSUMAKI**
- **Base** (green curls, black dress, floating). GIMMICK *Levitation*: never touches the ground, immune to the floor hazards; she can fling stage props. ULT *Psychic Vortex*: debris, rocks and the stage props rise into a ring, spinning faster, a green eye of the storm.
- **Full Power** (green aura, tears). GIMMICK *Kinetic Cage*: holds the enemy mid-air for 1s on special. ULT *Psychic City Lift*: a whole city skyline lifts off the ground and she folds it like paper onto the enemy.

**GAROU**
- **Base** (white spiky hair, black gi, scar). GIMMICK *Flowing Water*: a perfect guard counters at 3x and builds the ult bar by 15. ULT *Roaring Aura Fist*: a tiger of white aura circles him, every punch is a roar, tiger and fist hit together.
- **Monster Garou** (red skin, fangs, claws). GIMMICK *Monster Absorb*: heals 2 HP per hit. ULT *Monster Calamity Fist*: the arm splits into a dozen monster arms, each hits with a different roar.
- **Cosmic Fear Mode** (starry body, halo of light). GIMMICK *Cosmic Copy*: copies the last move used against him, once per round. ULT *Gravity Knuckle Rift*: a rip in space with stars flowing through it, the fist tears the screen like paper.

**SONIC**
- **Base** (purple ninja, blade). GIMMICK *Afterimage*: dash leaves a decoy that explodes after 1s. ULT *Tenfold Shadow Slash*: ten identical copies of Sonic slash in sync, the screen cut into ten diagonal strips that slide.

# BLEACH

**ICHIGO**
- **Shikai** (giant cleaver, black shihakusho). GIMMICK *Getsuga Charge*: every third swing releases a wave. ULT *Twin Moon Sever*: two crescent waves cross and form an X, between them a Hollow mask flickers.
- **Bankai** (thin black blade, long coat). GIMMICK *Speed Burst*: +40% speed, -20% defence. ULT *Black Getsuga*: black and red wave, the stage turns to ink.
- **Hollow Mask** (half skull mask). GIMMICK *Hollow Timer*: 15s of +50% damage, then 3s of weakness. ULT *Masked Moon Wave*: a red wave; the mask cracks and a dark Ichigo cackles.
- **Vasto Lorde** (white skin, horns). GIMMICK *Regeneration*: heals 1 HP a second when not hit. ULT *Vasto Lorde Cero*: a huge red cero charged in his mouth, ground destroyed.
- **Final Getsuga Tensho** (black cloak, bandaged). GIMMICK *Final Sacrifice*: ults cost 0 but after each he is stunned 2s. ULT *Mugetsu*: the whole stage is consumed by black, he becomes a sword of darkness, then silence.

**RUKIA**
- **Shikai** (white sword with a long white ribbon, short black hair). GIMMICK *Slick Floor*: special freezes a 120px patch of ground for 5s; enemies who dash on it slide past their target and get stunned on the wall. ULT *White Moon Circle*: a snowflake appears on the ground and widens into a white disc, the enemy is frozen inside it as a silhouette in an ice crystal, a single bell tone.
- **Bankai** (all-white kimono, ice-ribbon wings). GIMMICK *Absolute Zero*: the first hit each round freezes the enemy's ki regeneration for 6s. ULT *Hakka no Togame*: everything on screen turns white-blue except her, the ice shatters all at once from the middle outward like a glass pane.

**BYAKUYA**
- **Shikai** (white scarf, pink petal blades). GIMMICK *Petal Orbit*: blades orbit him and chip enemies who approach; they scatter on being hit. ULT *Petal Blades Array*: thousands of pink blades swarm the stage in a storm and spell a sakura tree shape, the blade tree falls on the enemy.
- **Bankai** (a hundred hovering blades in two rows, white kenseikan). GIMMICK *Curtain Guard*: blocks cost no guard meter while blades are up; they refill in 10s. ULT *Shukei White Emperor*: the blades merge into a single giant white katana held by a huge ghostly emperor.

**KENPACHI**
- **Base** (eyepatch, spiked bell hair, ragged haori). GIMMICK *Limiter*: his damage starts at 60% and rises to 130% as his health falls; he never blocks, only trades. ULT *Nozarashi Cleave*: one huge horizontal sword swing drawn in a thick brush stroke across the frame, the enemy cut in half and each half keeps fighting for a beat.
- **Unleashed** (bone-white fang reiatsu aura, eyepatch gone). GIMMICK *Bloodlust*: every hit he takes fills ult bar; at full he cannot be stunned. ULT *Scarlet Nozarashi*: a red arena lit by a red sun, he and the enemy exchange swings in slow motion until one ends.

**AIZEN**
- **Base** (glasses, hair swept back, white coat). GIMMICK *Perfect Hypnosis*: the first hit each round hits a decoy, then the enemy is stunned 0.5s when they notice. ULT *Kyoka Suigetsu*: the enemy sees many Aizens in a mirror hall, the screen shows a mirror hall; the real one steps out of the reflection.
- **Hogyoku Fusion** (cocoon of flesh, wings). GIMMICK *Regeneration*: heals 2 HP a second while no hits land. ULT *Cocoon Rupture*: a cocoon pulses on screen, cracks, black ooze, a grin and a beam from inside.
- **Final Form** (long white hair, dark skin, pure white clothes). GIMMICK *Transcendence*: the first attack on him each round passes through him. ULT *Radiant Fragor*: the sky is white and then golden, a single bright orb he lifts, a world-ending bloom.

**GRIMMJOW**
- **Base** (blue spiky hair, white jacket, jaw bone). GIMMICK *Feral Dash*: dashes chain: each hit on a dash adds one more dash. ULT *Gran Rey Cero*: a fanged blue cero that his hand drags like a leash, the beam turns into a panther at the end.
- **Resurreccion Pantera** (leopard-armoured, blue claws, tail). GIMMICK *Claw Rush*: sprints in straight lines; hitting a wall bounces him back at the enemy with a free slash. ULT *Desgarron*: five blue claw slashes fill the frame, the enemy is cut into a clawed grid.

# JUJUTSU KAISEN

**GOJO**
- **Blindfold** (white hair, black blindfold, uniform). GIMMICK *Infinity*: the first hit of every exchange is blocked for free; the shield drops for 3s after he attacks. ULT *Hollow Purple*: red and blue orbs slide in from opposite sides of the frame, merge into a purple one, the frame is a black void with one purple dot that swallows the horizon.
- **Six Eyes Open** (blindfold off, glowing blue eyes). GIMMICK *Six Eyes*: his ki cost for specials is halved, and he sees an enemy's next move as a ghost outline (visual cue on the enemy 0.3s before they attack). ULT *Six Eyes Redline*: the screen shows a numbers readout of the cursed energy flow, a hail of tiny red dots converge into a single blue point.
- **Domain Expansion** (hands in a cross seal). GIMMICK *Domain*: once a round, the arena becomes a white void for 6s; the enemy cannot guard. ULT *Unlimited Void*: infinite white space, the enemy surrounded by floating information icons, text scrolls faster, he is pinned still.
- **Hollow Purple** (both hands, purple orb). GIMMICK *Purple Charge*: holding special charges a purple orb up to 3s; at full it erases props. ULT *Imaginary Purple*: a purple that eats the camera, the frame shows the enemy deleted pixel by pixel.

**ITADORI**
- **Base** (pink spiky hair, school jacket). GIMMICK *Black Flash Timing*: hitting the second punch exactly 0.15s after the first lights up a black flash for 2.5x damage. ULT *Black Flash String*: a string of black-lightning flashes, each one cracks the frame like a camera flash.
- **Black Flash** (black lightning around the fist). GIMMICK *Zone*: after a black flash he enters zone for 5s; every hit is a black flash attempt. ULT *Divergent Black Flash*: punch, delayed second impact, third impact.
- **Sukuna Possessed** (face marks, black eyes, grin). GIMMICK *Two Minds*: every 5s the controls briefly flip; when Sukuna surfaces he does a free slash. ULT *Vessel Cleave Storm*: the cleave arcs appear from a hand that is not his, Itadori's face is shown surprised.

**SUKUNA**
- **Base** (pink hair, tattoos, white kimono). GIMMICK *Cleave and Dismantle*: every normal fires a cut line across the stage; the enemy takes chip damage when crossing them. ULT *Shrine of Slashes*: the enemy is carved with lines in a grid, a number tallies the cuts like a counter.
- **Four-Armed True Form** (four arms, extra eyes). GIMMICK *Four Hands*: his combos have two extra hits; the enemy can only guard one side. ULT *World-Cutting Slash*: one slash that cuts the horizon, the horizon line is displaced.
- **Malevolent Shrine** (shrine behind him, skull). GIMMICK *Open Domain*: the arena is the shrine, every second takes 2 HP from all. ULT *Malevolent Shrine*: a skull temple rises from the ground, the whole stage is a slash storm.

**MEGUMI**
- **Base** (black hair, dark uniform). GIMMICK *Shikigami*: two shadow beasts (dogs) fight beside him for 5s. ULT *Ten Shadows Flood*: a pool of shadow, dogs, a toad, an elephant, all spill from it and run over the enemy.
- **Chimera Shadow Garden** (domain of shadows). GIMMICK *Shadow Swap*: sink into his shadow and surface behind the enemy. ULT *Chimera Shadow Garden*: a garden of pure black and white where shadow beasts bloom out of the floor like trees.

**NOBARA**
- **Base** (orange hair, hammer, nails). GIMMICK *Straw Doll*: each hit leaves a nail mark; after 3 marks, special explodes them. ULT *Straw Doll Echo*: a voodoo doll is hammered, the enemy is shown in a parallel panel feeling every nail.

**MAKI**
- **Base** (green glasses, ponytail, spear). GIMMICK *Cursed Tools*: special picks a random weapon (spear, chain, axe) with a different range. ULT *Playful Cloud Rally*: she pulls tools out of a scroll in a flurry, each tool strikes once, the enemy is hit by a blade rain.
- **Heavenly Restriction** (scarred, no glasses). GIMMICK *Zero Ki*: cannot use ki but +50% speed and damage and invisible to projectiles. ULT *Zenin Armory Sweep*: a sweeping cut as fast as the film frame rate.

**TOJI**
- **Base** (scarred mouth, black shirt, tattoo). GIMMICK *Inventory Pull*: special pulls a random weapon from his mouth (spear, chain, pistol); each gives a different free attack. ULT *Inventory Breakout*: a swallowed-in-shadow cut sequence, a knife flashes out of his mouth in each frame, the enemy dies in three strokes.

# MY HERO ACADEMIA

**DEKU**
- **Base** (green hair, green suit, freckles). GIMMICK *Broken Bones*: smash attacks deal huge damage but break a bone; each use costs 5% max HP until the next round. ULT *United States Smash*: a single punch with a green aura; his arm breaks in a white flash, the sky parts.
- **Full Cowl** (green lightning on his body). GIMMICK *Cowl Percent*: ramps from 5% to 20% speed over 6s of moving; resets when hit. ULT *Full Cowl Barrage*: he bounces off walls, every hit at 100 km/h.
- **One For All 100%** (green lightning, red eyes, wings of light). GIMMICK *Predecessor Quirks*: random quirks fire on special (a gust, a whip, a smoke screen). ULT *One For All Smash*: nine ghost figures behind him throw their punches at once.
- **Blackwhip** (black tendrils). GIMMICK *Whip Grab*: pulls the enemy toward him. ULT *Blackwhip Slingshot*: whips fire him across the arena like a slingshot.

**BAKUGO**
- **Base** (spiky blond hair, black mask, orange grenade gauntlets). GIMMICK *Sweat Charge*: every dash charges the gauntlets; at full charge the next hit explodes for a short knockback and he is thrown backward too (self-pushback makes him a rushdown with a retreat). ULT *Stun Grenade Burst*: white flash frames cut to a sparkler-style firework, the explosion shape is a flower with a skull in the middle.
- **Howitzer Impact** (full spin, gauntlets glowing). GIMMICK *Spin Dive*: air special becomes a spinning dive that bounces off the floor and the first prop it hits. ULT *Howitzer Impact*: he becomes a screw of fire, the explosion drills through three layers of the arena background.

**TODOROKI**
- **Base** (half red half white hair, scar over left eye). GIMMICK *Left or Right*: special toggles ice or fire stance: ice blasts slow, fire blasts burn; switching is free but the opposite side is cold for 2s. ULT *Twin Thermic Front*: ice rises on the left, fire on the right, the enemy stands between them at the moment the sides meet in steam.
- **Fire And Ice** (both sides blazing, frost on the right arm). GIMMICK *Dual Pressure*: ice and fire at once: enemies standing near him are slowed and burned. ULT *Phosphor Avalanche*: a mountain of ice that is lit from inside by flame, it falls like an avalanche then melts into a lake of steam.

**ALL MIGHT**
- **Muscle Form** (huge, blond V-hair, blue-red suit). GIMMICK *Symbol of Peace*: below 50% HP his ult bar fills at triple speed and he cannot be knocked back. ULT *United Smash*: comic-book panels flash his smile, then a single punch the entire stage ripples from.
- **Skinny Form** (thin, sunken eyes, yellow suit). GIMMICK *Time Limit*: starts at 60% power; for every 10s he survives he transforms bigger, up to Muscle Form. ULT *Symbol's Final Gust*: a weak smile, a heavy punch that blows the smoke away, the sky lights up.
- **Plus Ultra** (maximum, steam, scars). GIMMICK *Plus Ultra*: after losing a health bar he gets +30% power and a full guard meter, once per round. ULT *United States of Smash*: a rain of a hundred punches drawn as bright impact stars, the last one is a US-flag-style red-white-blue burst.

**URARAKA**
- **Base** (brown bob, pink suit, cheeks). GIMMICK *Zero Gravity*: touching an enemy floats them for 1s, during which they cannot guard. ULT *Home Run Comet*: she floats a hundred rocks, taps each with a finger, then hurls the swarm, the camera follows a single comet.
- **Meteor Storm** (floating debris). GIMMICK *Float Props*: every stage prop becomes a projectile she can fling. ULT *Meteor Storm*: she falls and releases all the floating rocks at once, the screen is a field of falling stones.

**ENDEAVOR**
- **Base** (red hair, flame beard). GIMMICK *Hellflame Heat*: each hit adds heat; at full heat the next hit burns for 3s and he overheats, losing 2 HP. ULT *Prominence Lance*: a lance of flame like a rocket, the lance is a pillar that ignites the whole background.
- **Hellflame Prominence Burn** (flame all over). GIMMICK *Pyre*: standing still raises the heat around him, damaging nearby enemies 1 HP a second. ULT *Prominence Burn*: a vast arc of fire covers the entire map in a flaming wave, drawn in thick orange layers.

**SHIGARAKI**
- **Base** (grey hands on his face and body, blue hair). GIMMICK *Decay Touch*: the first hand-touch on the enemy starts a decay stack; each stack deals 1 HP a second and 5 touches end a health bar. ULT *City Crumble*: a five-finger touch, cracks spread through the ground, the entire horizon crumbles like sand.
- **All For One Awakened** (black bodysuit, many tentacles). GIMMICK *Quirk Steal*: special steals the enemy's last special for 5s. ULT *Awakened Decay*: veins of black decay crawl across the screen, the enemy's silhouette turns to dust.

# DEMON SLAYER

**TANJIRO**
- **Base** (checkered haori, scar, hanafuda earrings, black blade). GIMMICK *Smell of Openings*: a scent trail marks where the enemy will dash next; guarding right then counters. ULT *Constant Flux*: water ribbons spin around him like a flowing dress, the enemy is washed through each ring, the frame is drawn in indigo ink strokes.
- **Water Breathing** (blue water dragons). GIMMICK *Flow Stance*: each dodge stores a water charge; at 3 charges the next hit is a free launcher. ULT *Water Dragon Flow*: a dragon of water, each scale a mini wave, the dragon swims around the stage three times.
- **Hinokami Kagura** (red flame sword, flame marks). GIMMICK *Breath Rotation*: each dash switches sun forms (hit-and-fire patterns); the twelfth form needs the full circle. ULT *Sun Halo Dragon*: a red-orange halo of fire, a dragon enters it and exits as a sunrise.
- **Demon Slayer Mark** (red-black mark on cheek, fire). GIMMICK *Mark Burn*: +40% to all stats for 20s but loses 1 HP a second; the mark costs 25% max HP at the end. ULT *Thirteenth Sun Form*: a loop of all 12 sun forms, each shown in a different colour on a clock face, and the 13th is the one that unites them all.

**NEZUKO**
- **Base** (bamboo muzzle, pink kimono, long hair). GIMMICK *Kick Spring*: can kick without ki, tiny but fast; crouching bounces her up. ULT *Exploding Blood*: pink blood bursts into flames that dance, drawn like paper cuts.
- **Demon Form** (horn, veins, pink eyes). GIMMICK *Regenerate*: loses 1 bar of HP but heals 40% of it back after 4s. ULT *Demon Blood Blaze*: a red-pink fire that shapes into a bamboo grove and burns it.
- **Blood Demon Art** (flower patterns). GIMMICK *Blood Bloom*: every hit plants a bloom that explodes later. ULT *Blood Art Bloom*: a field of pink flowers, one for each enemy hit, bursting in chain.

**ZENITSU**
- **Base** (yellow haori, blond hair, sleepy face). GIMMICK *Sleep Mode*: hold block for 3s and he falls asleep, becoming fast and unstoppable for 6s after waking. ULT *Thunderclap Sixfold*: six flashes of yellow lightning, each is a dash cut that appears as a lit line across the frame.
- **Thunder Breathing** (lightning body). GIMMICK *One Move*: only has a single dash attack but it is 2x fast and bounces. ULT *Thunderclap Eightfold*: eight lightning lines each leaves a trail of shadow, then they converge.
- **Godspeed** (gold aura, electric eyes). GIMMICK *Godspeed*: his time runs 2x; every hit he lands removes a frame from his combo. ULT *Flaming Thunder God*: a dragon of thunder, one cut that takes a single frame.

**INOSUKE**
- **Base** (boar-head mask, bare chest, two jagged swords). GIMMICK *Feral Sense*: after standing still 1s he senses the enemy's next dash and slides through them, ending behind them. Moves are erratic: his normals have a random +/-10% reach. ULT *Crazy Cutting*: drawn as a scribbled blur of two toothed swords, the enemy ends up in a cage of crossed cuts, the boar mask grins at the camera.
- **Beast Breathing** (wild stance, claws out, blood red dust). GIMMICK *Wall Run*: can jump off walls and props for a free dive. ULT *Beast Fangs Barrage*: a pack of ghost boars leaps from the corners of the frame and tackles from four directions at once.

**RENGOKU**
- **Base** (flame-tipped hair, long flame haori, flame katana). GIMMICK *Set Your Heart Ablaze*: standing still charges a flame aura that heals 1 HP a second and burns anyone who touches him. ULT *Flame Tiger*: a roaring tiger of flame rushes across the stage, the eyes are two suns, the last frame is his wide grin.
- **Ninth Form Flame Breathing** (full fire aura, torn haori). GIMMICK *Last Stand*: at 10% HP every attack becomes unblockable and he cannot be stunned. ULT *Rengoku Ninth Form*: the screen turns to a sunset with a single sword silhouette, the cut is a red horizontal line across the sun.

**GIYU**
- **Base** (half-checkered haori, black uniform, calm face). GIMMICK *Still Water*: blocking stores a water ring; at three rings a perfect counter deals triple damage and pushes the enemy back a full screen. ULT *Flowing Water Wall*: a wall of water rises like a theatre curtain, the enemy is behind it, and the curtain drops to show a different world.
- **Demon Slayer Mark** (wave marks on his face). GIMMICK *Tide Pulse*: every 5s a pulse pushes everyone back; he is immune. ULT *Eleventh Form Tide*: a perfectly calm lake, a single ripple, the tide arrives like a wall at the end of the frame.

**SHINOBU**
- **Base** (butterfly haori, purple eyes, a thin sword). GIMMICK *Venom Stacks*: each stab adds a venom stack; at 3 stacks the enemy's ult bar drains 30. She deals little damage on her own. ULT *Dragonfly Dance*: six precise lunges leave purple butterfly outlines in the air, the enemy is a pin board.
- **Insect Breathing** (butterfly wings of light, poison). GIMMICK *Poison Mist*: special leaves a cloud that poisons for 5s. ULT *Dance of the Centipede*: she spins a long chain of strikes, each slash a centipede leg, the final frame shows a centipede made of cuts.

**MUZAN**
- **Human Form** (pale, white suit, hat). GIMMICK *Hidden Strike*: standing still 2s makes him invisible; his first hit from invisibility is a free combo. ULT *Demon Blood Web*: thin red threads spread across the stage like cobwebs, pulling the enemy into a cocoon of blood.
- **Demon King** (huge, many mouths, spiny body). GIMMICK *Split Body*: spawns 3 mini-clones that attack for 5s. ULT *Blood Spine Storm*: his body explodes into a thousand spines, drawn like a sea urchin filling the whole frame.

# ATTACK ON TITAN

**LEVI**
- **Base** (black hair, green cloak, scarf). GIMMICK *Gas Dash*: each dash uses a gas charge (3 total, refill 4s); chaining two dashes cuts through the enemy. ULT *Titan Nape Run*: a spiral slash around a giant tower, Levi appears on a different spot of the tower in each frame.
- **ODM Gear Combat** (full gear, twin blades, hooks). GIMMICK *Grapple*: grapples to walls and props and swings in. ULT *Ackerman Blade Spiral*: twin blades spin him like a drill, trails of steel, the enemy's silhouette is cut into slices.

**EREN**
- **Human** (survey jacket, green cloak, angry). GIMMICK *Rage Surge*: the lower the HP, the stronger; at 1 bar he turns into a Titan hit that costs him 2 HP. ULT *Coordinate Roar*: he screams, the sky cracks, vast hands reach from the sky.
- **Attack Titan** (huge, steaming, exposed muscle). GIMMICK *Hardened*: cannot be knocked back, but is slow. ULT *Titan Roar Rush*: he roars, the screen shakes, steam is drawn in thick white.
- **Founding Titan** (skeletal giant, bone spine). GIMMICK *Rumbling*: the floor shakes continually, stunning enemies who stand still. ULT *The Rumbling*: a wall of ten thousand giants marches across the horizon, the enemy is a tiny speck.

**MIKASA**
- **Base** (red scarf, black hair, twin blades). GIMMICK *Scarf Tether*: while the scarf is on she regains HP from guarding; losing it (when hit) disables it for 5s. ULT *Crimson Tether Run*: she runs along a red scarf thread like a tightrope, the enemy is wrapped.
- **Ackerman Awakening** (glowing eyes, gas bursts). GIMMICK *Awakened Power*: a flash makes her 30% faster. ULT *Red Seam Cut*: a red seam draws across the screen and opens like a zipper.

**ARMIN**
- **Base** (blond bob, survey jacket, thin). GIMMICK *Battle Plan*: standing still 2s chalks the enemy's last two moves as arrows over their head; if they use either one within 8s, Armin auto-counters (0.4s invulnerable) into a free 4-hit combo worth 18 damage and the marks clear. Being hit clears the marks. His normals do 25% less damage, so the plan is the whole game. ULT *Colossal Steam*: a blackboard grid fills the screen and chalk arrows are drawn by hand over six keyframes; each arrow lights up in turn and steam floods the board to pure white, then the arrows run through the enemy's silhouette from six angles at once and every one is a hit. Last frame: a tiny Armin in the corner, chalk still raised.
- **Colossal Titan** (huge skinless giant, steaming muscle). GIMMICK *Steam Aura*: a 70 px steam ring pulses every 2s for 1 HP and a 12 px push away; inside it enemy normals miss 20% of the time because they cannot see him. He cannot jump or block and walks 40% slower, so a spaced projectile is how you beat him. ULT *Colossal*: a wall far in the distance, two frames of pure white, then a dome drawn as a clean white ring that sweeps outward over the arena; outside the ring the colours are inverted, inside everything is flattened. When the ring passes, the stage is a bare smoking plain and the enemy is a speck at the centre.

**ERWIN**
- **Base** (blond parted hair, one arm, green cloak). GIMMICK *Charge Order*: tap special to call a charge; for 4s he is +40% speed with armour on every normal (no knockback), then 2s at 30% slow as the cost of leading from the front. Cooldown 12s; landing 3 hits during the charge refunds half of it. ULT *Survey Charge Line*: four ranks of silhouetted soldiers sprint across the frame in parallax layers against a low sun, each rank passing the enemy is one hit; the camera pulls back until the last rank is gone and Erwin stands alone with a raised hand, flag in the wind.

**REINER**
- **Base** (broad, blond, scarred, survey jacket). GIMMICK *Shield Wall*: guarding takes 50% less guard-meter damage and returns 2 ki per blocked hit; releasing guard within 0.3s of a block fires a shield bash worth 8 damage and a push. He walks 20% slow and his jump is half height, so he wins by letting you come to him. ULT *Armored Breach*: a straight shoulder charge through three layers: a wooden fence prop, a stone wall, then the stage backdrop itself, which cracks like a painted board. The enemy ends embedded in the last layer, and the final frame is seen from behind the wall through a hole shaped like Reiner.
- **Armored Titan** (plated giant, hardened skin). GIMMICK *Hardened Plate*: six plates (head, chest, both arms, both legs) each absorb 12 damage at 70% reduction, then crack and fall off, leaving steaming flesh that takes 20% extra damage. A plate regrows every 6s he stands still. Plates crack visibly, so the player can read what is left. ULT *Armored Titan Charge*: a train-like shoulder tackle along a perspective floor grid that splinters in sequence; plates fly past the camera as foreground objects, each hit shakes the screen harder than the last, and the final frame is a single plate spinning to a stop on the flattened floor.

# SWORD ART ONLINE

**KIRITO**
- **Base** (black coat, black hair, one sword). GIMMICK *Skill Chain*: hitting the next sword skill within 0.5s of the last chains for +15% each, up to 5. ULT *Starburst Stream*: 16 blue-white slashes drawn as a glowing grid, each slash has a number, the last is a flash.
- **Dual Wield** (two swords, blue-black coat). GIMMICK *Dual Overdrive*: alternate left and right normals to build a gauge; at full, hits become unblockable for 4s. ULT *Eclipse Bladework*: 27 hits drawn as a solar eclipse, a black disc with gold edges.
- **Alfheim Spriggan** (black wings, green accents). GIMMICK *Free Flight*: can hover for 3s and dive. ULT *Spriggan Night Dive*: a swoop from the moon, the whole screen dark except a slash line.
- **Underworld Blue Rose Sword** (white-blue sword, ice). GIMMICK *Frost Zone*: each hit freezes a patch of floor. ULT *Night Sky Frost*: a night sky of ice stars, a rose of frost blooms around the enemy.
- **GGO Avatar** (futuristic coat, photon blade, pistol). GIMMICK *Bullet Line*: sees projectile paths as red lines and can slash bullets. ULT *Photon Blade Rush*: green-lit digital wireframe corridor, he cuts through it.

**ASUNA**
- **Base** (red-white knight outfit, long brown hair, rapier). GIMMICK *Flash Thrust*: all her attacks are thrusts with long reach; a perfect-spaced hit gives crit. ULT *Mother's Rosario*: 11 thrusts in a perfect line, each a gold spark, a rosary of light.
- **Alfheim Undine** (blue hair, water sprite). GIMMICK *Healing Water*: special heals 8 HP over 4s but she cannot attack while casting. ULT *Water Rapier Rush*: a rapier of water, a stream through an underwater cathedral.

**SINON**
- **Base** (cyan hair, scarf, cat ears). GIMMICK *Snipe Focus*: crouch and hold to steady a shot; the longer, the more damage. ULT *Phantom Bullet*: a bullet viewed in slow motion flying through three obstacles to the target.
- **Hecate II Sniper Mode** (huge rifle). GIMMICK *Anti-Materiel*: shots pierce props and guard. ULT *Hecate Anti-Materiel*: a scope view with crosshair, one shot, a long bullet trail.

# JOJO'S BIZARRE ADVENTURE

**JOTARO**
- **With Star Platinum** (long black coat, cap, Star Platinum behind). GIMMICK *Stand Rush*: attacking with a Stand hits twice; if the Stand is hit, he takes 30% damage. ULT *Platinum Barrage*: Star Platinum's fists drawn in a blur of 'ORA' text, each hit a manga katakana letter, the final ORA is a full-screen word.
- **Star Platinum: The World** (same). GIMMICK *Time Stop*: once a round he can stop time for 2s; he moves, the enemy and projectiles freeze. ULT *Star Platinum World*: the screen goes grey with a clock tick, he walks calmly, darts hang in the air, time restarts with a clock chime.

**DIO**
- **Vampire (Part 1)** (shirtless, blond hair, cape). GIMMICK *Blood Drain*: grabs heal him by 20% of the damage. ULT *Space Ripper Ray*: his eyes fire two thin beams that cut a line across the stage.
- **The World** (yellow jacket, The World behind). GIMMICK *Time Stop*: stops time for 3s once per round, throws knives that hover. ULT *The World*: a clock face on the sky, he stops time and throws knives, a road roller falls on the enemy.
- **Heaven Ascension** (white, glowing, floating). GIMMICK *Heaven's Gravity*: pulls the enemy into the air. ULT *Heaven's Falling Hour*: stars shift in the sky, time folds, the enemy aged.

**GIORNO**
- **Gold Experience** (blond curls, pink suit, Stand). GIMMICK *Life Giver*: special creates plants that heal him and block shots. ULT *Gold Experience Rush*: a rush of ten fists, each hit makes a flower bloom on the enemy.
- **Gold Experience Requiem** (golden Stand, serpent). GIMMICK *Return to Zero*: the first fatal hit each round is nullified and the enemy is stunned 2s. ULT *Requiem Reversal*: an arrow pierces the frame, the enemy's attack plays backwards.

**JOSUKE**
- **Crazy Diamond** (pompadour, school uniform). GIMMICK *Restore*: his punches repair stage props, which then fire pieces at the enemy. ULT *Restoration Smash*: the arena is broken in pieces, each piece flies back into place and crushes the enemy.

**JOLYNE**
- **Stone Free** (green hair, buns, strings). GIMMICK *String Trap*: special leaves strings that stun when crossed. ULT *Jailbreak Web*: the stage is a spiderweb of her own body unraveled into string.

**JOSEPH JOESTAR**
- **Young Hermit Purple** (brown hair, scarf, Hamon). GIMMICK *Hamon Overdrive*: touching the enemy shocks them. ULT *Hamon Overdrive*: a golden sun-lit shock, he shouts the lines and predicts the enemy's next move.
- **Old** (white hair, coat, cane). GIMMICK *Predict Move*: his speech bubble shows what the enemy will do next. ULT *Hermit Overdrive*: a purple vine web that shocks.

# FULLMETAL ALCHEMIST

**EDWARD**
- **Base** (blond braid, red coat, automail arm). GIMMICK *Clap Alchemy*: claps hands to turn the floor into a wall, blade or pillar; each is a different move. ULT *Stone Fist Foundry*: a fist made of stone rises and pounds, alchemy circles flash.
- **Automail Blade Arm** (arm blade). GIMMICK *Blade Arm*: punches get +30% reach, and blocking with the arm parries any projectile in a 0.2s window and returns it for 6 damage. After 4 parries the blade snaps and he spends 3s reforging it with no clap alchemy. ULT *Automail Spiral*: the arm opens into visible gears and the blade spins like a drill; each gear ring that expands from the tip is one hit, the floor is pulled up into a screw-thread vortex around the enemy, and the last frame is the blade tip as the still centre of the spiral.
- **Philosopher's Stone Alchemy** (red glow, no clap). GIMMICK *No Clap*: instant alchemy with zero startup, chainable twice in a row, but each use costs 2 HP as the stone burns a little of him. A third use within 3s is locked out. ULT *Philosopher's Fault*: the ground splits in a ring around the enemy and the ring slowly collapses inward; red lightning draws a transmutation circle in the sky arc by arc, each arc a hit, and the completed circle opens a faint silhouette of a gate over the enemy.

**ALPHONSE**
- **Armor** (huge suit of armour, empty). GIMMICK *Hollow Body*: his head can be knocked off; he fights on for 5s until it is replaced. ULT *Alchemist Bastion*: a bastion of walls built on the stage.
- **Restored Body** (young boy, thin). GIMMICK *Quick Hands*: the fastest of the Fullmetal cast, +25% speed and an air dash; a 5-hit combo grants a free clap so his next special has no startup. He has 20% less HP than the armour. ULT *Alkahestry Rampart*: gold circles light on the floor one by one; each stands up as a gold wall until a rampart rises around the enemy, hollow like a cup. The walls then collapse inward in a single beat and Al stands on top of the rubble.

**ROY MUSTANG**
- **Base** (black hair, blue uniform, ignition gloves). GIMMICK *Spark Snap*: snaps leave a flame at the enemy's position. ULT *Pinpoint Inferno*: a tiny spark, then oxygen flickers, the entire frame becomes a wall of orange.
- **Flame Alchemy Full Power** (flames). GIMMICK *Oxygen Control*: E toggles it (1 ki per second). Enemy projectiles that come within 40 px burn out and refill 3 ki each, and his own fire hits for +20%. While it is on he cannot block, since both hands are snapping. ULT *Flame Alchemy Cascade*: a staircase of flame falls from the top left to the enemy, each step a hit; as it burns the background shifts from red to white to black ash as if the oxygen is being consumed, and the last frame is silent white with a single spark.

**SCAR**
- **Base** (scarred face, tattooed arm, sunglasses). GIMMICK *Destruction Touch*: touching a prop destroys it into shrapnel. ULT *Destruction Faultline*: a crack along the ground in a straight line to the enemy.
- **Destruction Arm** (tattooed arm glows). GIMMICK *Decompose*: every hit on a guarding enemy removes an extra 15% of their guard meter, and the fourth breaks it and stuns for 1s. He has no projectile and walks slower, so he must get in. ULT *Destruction Arm*: a hand fills the frame and the fingers close, cracks radiating like glass until the frame itself shatters into shards, each shard showing the enemy's silhouette from a different angle. He holds the pose with the arm glowing red against black.

# HUNTER x HUNTER

**GON**
- **Base** (green jacket, spiky black hair, fishing rod). GIMMICK *Jajanken Dial*: special cycles rock (slow heavy punch), paper (ranged wave), scissors (fast cut); a match to the enemy's last move deals double. ULT *Rock Paper Scissors*: a fist charges rock, a hand opens paper, two fingers cut; the three shapes drawn as big icons.
- **Jajanken** (aura fist, glowing). GIMMICK *Aura Charge*: holding special charges the fist, 3s max, but he stands still. ULT *Full Power Jajanken*: a giant aura fist that fills the screen, drawn as a 3D wireframe.
- **Adult Gon** (tall, long spiky hair, black aura). GIMMICK *Life for Power*: loses 2 HP a second, but all attacks are unblockable. ULT *Final Jajanken*: a black-red giant hand that eats the horizon.

**KILLUA**
- **Base** (white spiky hair, cat eyes, yo-yos). GIMMICK *Assassin Step*: a dash leaves an afterimage that holds the enemy's attention 0.4s. ULT *Thunderbolt Chain*: yo-yos tangle the enemy in electric wire.
- **Godspeed (Thunderbolt Mode)** (lightning hair, blue aura). GIMMICK *Reflex Mode*: every dodge is instant and he gets a free 1-hit counter, but his nerves cost 1 HP per dodge. ULT *Godspeed Thunderbolt*: a white-blue line crosses the screen 8 times, each line leaves a thin lightning outline.

**KURAPIKA**
- **Base** (blond hair, blue tabard, chain nails). GIMMICK *Chain Judgment*: marks an enemy with a chain on hit; the chain pulls them back toward him once. ULT *Judgment Chain*: a chain of the judgment piercing the chest.
- **Scarlet Eyes (Emperor Time)** (red eyes, golden aura). GIMMICK *Emperor Time*: uses all chain types for 6s; the cost is drained health. ULT *Emperor Judgment*: five chains, five colours, each a different effect.

**HISOKA**
- **Base** (red hair, clown face, card deck). GIMMICK *Card Trap*: throws cards that stay on the stage; stepping on one triggers an effect. ULT *Elastic Deck*: a deck of cards flies, each is a mini-slash, drawn as a magician's trick.
- **Bungee Gum** (pink elastic aura). GIMMICK *Bungee Pull*: pulls the enemy to him or himself to the enemy. ULT *Bungee Gum Web*: pink threads fill the stage like a spider web.

**MERUEM**
- **Base** (green-grey skin, antennae, wings, hair in a mane). GIMMICK *Royal Dominance*: the first 2 hits each round cannot stun him, and every time he is hit he stores 3% damage reduction (max 30%). ULT *Royal Checkmate*: the stage becomes a chess board seen from above, the enemy is a pawn, he moves a piece and the matching square explodes, three moves, checkmate text.
- **Final Form** (dark purple-black skin, spiked white hair, glowing eyes). GIMMICK *Evolution*: gains +10% damage every 10s of the round and never loses it. ULT *Royal Rage Blast*: a violet energy ring around his chest, the beam is drawn as a rectangle of dark light that wipes the stage left to right.

# CHAINSAW MAN

**DENJI**
- **Base** (blond hair, school-uniform shirt, a cord on his chest). GIMMICK *Blood Transfusion*: holding special drinks his own blood to heal 10 HP over 2s but he cannot move; being hit during it cancels it. ULT *Ripcord Rampage*: he pulls the cord, a lot of blood shows as a red filter, the screen glitches to a comic panel and he leaps in with both saws.
- **Chainsaw Man** (chainsaw head, chainsaw arms, grin). GIMMICK *Rev*: holding attack spins the saws; each hit while revving shreds for +1 damage per second held, up to 10, and he is vulnerable while revving. ULT *Chainsaw Shredder*: the frame shakes like a saw, scraps of tooth and blood across the screen, the camera runs through the enemy.

**MAKIMA**
- **Base** (red-orange hair in a braid, ringed yellow eyes, black suit). GIMMICK *Obey*: the first time she is hit each round, the enemy is forced to repeat the same move for 2s (they cannot change input). ULT *Sacrificial Pressure*: a ringed eye on the sky, a ripple of yellow rings, the enemy kneels, the words 'kneel' shown as a subtitle.
- **Control Devil** (floating, ringed eyes, no expression). GIMMICK *Control*: flips the enemy's left-right controls for 3s. ULT *Control Procession*: a line of dead soldiers and monsters marches in from the horizon in silhouette, each takes a hit at her wave of hand.

**POWER**
- **Base** (blond hair, two horns, pink eyes, necktie). GIMMICK *Blood Weapons*: each weapon (spear, hammer, axe) costs 4 HP but replaces her next special with a stronger one. ULT *Blood Weapons Rain*: she spills blood on the floor, a hundred spears of blood grow up from it in rows, the enemy is a pincushion.
- **Blood Fiend** (large, red horns, bloodied). GIMMICK *Bloodlust*: each hit heals her 2 HP, but she cannot block. ULT *Blood Fiend Storm*: she shapes a huge blood hammer and an axe at once, spins both like a typhoon.

**AKI**
- **Base** (black hair, black suit, katana, tired eyes). GIMMICK *Fox Contract*: special gives up his next 5 seconds of ki regen to summon a fox head that bites the enemy's feet. ULT *Fox Head Bite*: a huge fox head drawn like a shadow puppet bites the stage in half, a giant mouth.
- **Fox Devil** (fox mask, long black coat). GIMMICK *Kon*: every bite steals 2 ult bar from the enemy. ULT *Kon Fox Contract*: a contract page with a red stamp flies, the fox devil is drawn in a single thick brush stroke, the enemy is swallowed.

# FAIRY TAIL

**NATSU**
- **Base** (pink spiky hair, scale scarf, flame fist, vest). GIMMICK *Fire Eater*: standing in fire (his own or the enemy's) refills ki 1 per second and boosts damage 20%. ULT *Crimson Lotus Fist*: a lotus of flame opens around his fist, the petals are fists, the stem is a dragon.
- **Dragon Force** (red scales on face and arms, flame aura). GIMMICK *Dragon Force*: a 10s window with +30% speed; ends with 3s of exhaustion. ULT *Dragon King Demolition*: a fire dragon in a cathedral of flame, each blow breaks a pillar.
- **Lightning Flame Dragon Mode** (yellow lightning and flame, dark skin, white scarf). GIMMICK *Double Element*: alternate attacks between flame and lightning; a lightning hit that follows flame stuns, a flame hit after lightning explodes. ULT *Lightning Flame Lotus*: a lotus of lightning that blooms into a lotus of fire, two colours, the enemy in the centre.

**ERZA**
- **Base** (long red hair, plate armour, sword). GIMMICK *Requip Swap*: special swaps armour mid-combo: a free change of her next move (sword, spear, axe). ULT *Heaven's Wheel*: a ring of a hundred swords opens like a clock behind her.
- **Heaven's Wheel Armor** (angel-wing armour, flying blades). GIMMICK *Sword Ring*: six swords orbit her; each absorbs one projectile and is spent, returning after 4s. If all six are still out she can fire them as a fan worth 3 damage each. She is 15% slower under the wings. ULT *Circle Sword Rain*: a top-down view with the enemy at the centre of still water; rings of blades fall from her halo one after another like ripples, each ring lands one hit and the last ring is gold and lands all at once.
- **Flame Empress Armor** (red armour with flame). GIMMICK *Flame Edge*: three unblocked hits in a row ignite her sword; ignited normals add burn at 2 HP per second for 3s and stack to three. While lit she takes 1 HP per second from the heat, and getting hit twice puts it out. ULT *Flame Empress Cleave*: the camera slows as flame gathers along the blade until the blade is a screen-wide line; the single cut leaves a vertical seam of fire that opens into two wings of flame with the enemy between them, then closes like a book.
- **Black Wing Armor** (black armour, bat wings). GIMMICK *Moon Cut*: air normals throw a crescent (6 damage, travels diagonally down, 2 per jump, 0.6s cooldown), and a dive lands a ground crescent. Grounded attacks do 10% less and she takes 20% more damage while airborne, so staying in the air is a gamble. ULT *Black Wing Moon*: night falls and the stage drains to black and blue; a full moon rises behind the enemy and she flies up in front of it as a silhouette. The cut splits the moon and the halves fall like shutters, leaving the enemy framed in the gap.

**LUCY**
- **Base** (blond side-ponytail, whip, key ring). GIMMICK *Spirit Key*: special rotates among three spirits (a bull that smashes, a ram that puts the enemy to sleep, a maid that heals); each has its own cooldown. ULT *Urano Metria*: a galaxy surrounds the stage, planets cross, she points and stars collide in a flash.
- **Star Dress** (star-print costume). GIMMICK *Star Power*: each hit puts a star mark on the enemy (max 5, fading after 4s without a hit); at 5 marks her special becomes a free Star Beam worth 14 damage and clears the marks. The dress has 15% less HP. ULT *Star Dress Torrent*: the sky becomes a star map and the enemy's marks join as constellation lines; each line segment lights and fires a beam along itself, and the final constellation is shaped like her key.

**GRAY**
- **Base** (black hair, shirtless, ice-make stance). GIMMICK *Ice-Make Shapes*: special cycles between a floor wall, a lance, and a hammer. ULT *Ice-Make Lance*: a hundred ice lances fall as constellations.
- **Ice Devil Slayer** (white and blue, dark ice marks). GIMMICK *Devil Ice*: each hit chills the floor under the enemy for 4s (30% slow, max 3 patches); on his own ice Gray's dash is +25% and slides. The form drains 1 ki per second, and with 0 ki new patches stop forming. ULT *Silver's Ice Cataclysm*: a thin line of frost races along the floor and freezes the stage layer by layer (foreground, mid, background) as a glacier seam; an ice dragon of white and violet erupts from it. The map ends as one blue-white sheet and holds a silent beat before it shatters.

# BLACK CLOVER

**ASTA**
- **Base** (short spiky white-ash hair, black tank top, five-leaf grimoire, anti-magic sword). GIMMICK *Anti-Magic*: his sword cancels any projectile it touches and refunds 2 ki; he has zero ranged moves. ULT *Black Meteorite*: a black sword grows to the size of a comet, the camera shows the swing from inside the blade, black flames split the sky.
- **Black Asta Demon Slayer Sword** (black cracked skin, black flame hair, red eyes). GIMMICK *Black Surge*: below 50% HP all swings grow a black afterimage that hits again 0.3s later. ULT *Demon Slayer Black*: a giant black blade with an X-shaped sword slash, the sky is torn by two diagonal lines.
- **Demon Dweller Form** (demon horns, horns of black, huge demon behind him). GIMMICK *Rebound*: any hit he absorbs is returned to the enemy at +50%, but his own HP does not heal. ULT *Dweller Rebound*: the demon takes the enemy's attack, grins, hits back in the same animation, drawn as a mirrored twin frame.

**YUNO**
- **Base** (black hair, Golden Dawn robe, four-leaf grimoire). GIMMICK *Wind Mirror*: the first projectile each exchange is bent around him and fired back at 70% power. ULT *Spirit Storm*: a tornado made of ten thousand green blades, the top is an eye, the enemy is lifted into the eye.
- **Spirit of Zephyr** (green wings, wind armour, elf-like face). GIMMICK *Zephyr Wings*: air dashes leave a wind blade. ULT *Spirit of Zephyr*: a green spirit with a long robe unfolds from his back and conducts a symphony of wind, the stage is a stormy sea.

# NEON GENESIS EVANGELION

**REI AYANAMI**
- **Plugsuit** (pale blue hair, red eyes, white plugsuit). GIMMICK *AT Field*: holding guard creates a hex-pattern field that absorbs one projectile fully; recharge 8s. ULT *AT Field Burst*: orange hex walls expand from her feet, each wall a hit, the stage warns EMERGENCY in katakana.
- **Unit 00** (blue-grey mech, single eye). GIMMICK *Lance of Longinus*: a thrown spear that pierces guard; she cannot attack for 3s after. ULT *Unit Zero Lance*: a red lance leaves the earth, goes through a moon, comes back in a ring of light.

**ASUKA**
- **Plugsuit** (red twintails, red plugsuit, headset). GIMMICK *Sync Ratio*: a visible sync number rises with combos (up to 400%) and boosts damage; getting hit resets it. ULT *Crimson Sync Rush*: red-lit hallway, her sync number counts up on screen, kicks from every side.
- **Unit 02 Beast Mode** (red mech, four eyes, ripped armour). GIMMICK *Berserker Bite*: below 40% HP she gains lifesteal on each bite but cannot block. ULT *Unit Two Wild Hunt*: the mech runs on all fours, four-eyed, tearing through the stage, the enemy is hunted down.

**SHINJI**
- **Plugsuit** (dark hair, blue plugsuit). GIMMICK *Pilot Hesitation*: standing still for 3s gives him a free guard bonus; being hit midair costs ki. ULT *Synchronization Break*: grey-blue noise, his reflection splits into a dozen Shinjis, each throws a punch.
- **Unit 01 Berserk** (purple mech, glowing eyes, jaw open). GIMMICK *Berserk*: below 30% HP, loses control: attacks auto-fire in a combo but he cannot be guarded. ULT *Unit One Breakout*: the mech tears off its restraints, the screen shows blood-red noise and a roar, then a cut to a silent white.

# COWBOY BEBOP

**SPIKE SPIEGEL**
- **Base** (green suit, blue shirt, messy hair, pistol). GIMMICK *Jeet Kune Do*: a perfect parry reverses into a free combo, and his punches are all quick jabs. ULT *Last Hallway*: slow-motion shot in a hallway, his silhouette in the doorway, a gunshot, he falls back in a fade, the colour palette stays jazz-blue.

**FAYE VALENTINE**
- **Base** (short dark hair, yellow vest, pistol). GIMMICK *Gambler's Luck*: each attack has a 25% chance of a crit and a 10% chance of a miss. ULT *Red Tail Crossfire*: cards and bullets scattered in a spin, a poker hand appears over the enemy and it is a royal flush.

# DEATH NOTE

**LIGHT YAGAMI**
- **Student** (brown hair, school uniform). GIMMICK *Plan Gauge*: standing in neutral fills a plan gauge; when full, the next enemy attack is predicted and countered. ULT *Kira's Judgment*: a notebook flips to a page, the enemy's name is written, a heart-attack clutch with sound off.
- **Kira** (black coat, red-eyed grin). GIMMICK *Death Note Page*: special writes the enemy's name; if he then avoids being hit for 8s, they lose a full health bar (a countdown shows over them). ULT *Names in the Dark*: a pitch-black screen, only a pen scratching, names scroll up in white like end credits, one name turns red, and the enemy's health bar drops in the silence.

**L**
- **Base** (messy black hair, white shirt, crouching). GIMMICK *Detective Deduction*: studying the enemy for 3s reveals their ult bar and slows the gain. ULT *Detective Trap*: a string of evidence photos and red lines, a final photo of the enemy, a sugar cube.

# MOB PSYCHO 100

**MOB**
- **Base** (bowl cut, school uniform, blank). GIMMICK *Emotion Meter*: a hidden % rises when he is hit; at 100% the form changes. ULT *Psychic Pressure*: a psychic blob of pink-blue light, the enemy squashed against the wall, pastel style.
- **100% Rage** (white-blue aura, glowing). GIMMICK *Rage Unleashed*: a 100% counter that fills as he is hit; at full, all attacks have super armour for 6s and the screen edge pulses pink. ULT *One Hundred Pressure*: the frame warps like a TV losing signal, the aura expands from a tiny dot to a sphere of pink-blue light with his silhouette in it, and the picture goes back to normal with the enemy gone.
- **??? Awakened** (black hair, red-eyed dark aura). GIMMICK *Hidden Power*: each hit rolls a random effect (stun, push, freeze, ki drain) and the chance of a miss is 0. ULT *Psychic Blackout*: the stage lights switch off one by one until only his eyes glow, a black wave from his body erases the stage in a circle, drawn as a bold black ring.

**REIGEN**
- **Base** (black suit, red tie, slick hair). GIMMICK *Bluff*: special fakes a move; if the enemy blocks, they are stunned. ULT *Special Technique*: a salt shaker toss, the enemy flinches at nothing and is hit by a dramatic effect, his ad banner flashes.

# CODE GEASS

# CODE GEASS

**LELOUCH**
- **Student** (black hair, school uniform, purple eyes). GIMMICK *Chess Plan*: standing still marks 3 squares on the floor; whoever the enemy steps on first triggers a free trap. ULT *Obey the Order*: his eye with the red bird sigil fills the screen, the enemy's body turns and walks into a wall by itself.
- **Zero** (black cape, mask with a visor). GIMMICK *Black Knights Call*: summons 2 allies who each hit once and vanish. ULT *Black Knights Ambush*: a map of the stage with chess pieces, a pincer closes, each piece fires.
- **Geass Emperor** (white-purple robe, red-glowing eye). GIMMICK *Absolute Order*: once a round, forces the enemy to stop attacking for 2s; costs half the ult bar. ULT *Emperor's Command*: a throne rises, his voice echoes as text, the enemy bows and the screen cracks.

**C.C.**
- **Base** (long green hair, white outfit, pizza). GIMMICK *Immortal Contract*: when KO'd she revives once at 40% HP, and the enemy loses 50 ult bar. ULT *Code Resonance*: a bright white-blue room of floating memories, the enemy views them and is drained.

**SUZAKU**
- **Student** (brown hair, school uniform). GIMMICK *Parkour Fighter*: wall-runs and air-dashes; every extra jump deals +5% damage. ULT *Live Command Roundhouse*: the world flashes red with a 'live' command, a spinning kick that cuts through the frame.
- **Knight of Zero** (white knight uniform, mech). GIMMICK *Lancelot Armor*: his hits are heavy and he is slow; the mech parries once per round. ULT *Lancelot Albion Charge*: a white mech with green slash harkens, the stage a battlefield, one thrust shown from 8 camera angles.

# YU YU HAKUSHO

**YUSUKE**
- **Base** (slick black hair, green school uniform, pointing finger). GIMMICK *Spirit Gun Shots*: special loads up to 4 shots (one per second); each shot is weak, but all 4 fired together become a 'shotgun'. ULT *Spirit Mega Cannon*: a finger gun, a soft blue ball grows until it is bigger than the stage, then he shoots it with a tiny 'bang' and the beam fills the screen in white.
- **Demon Awakening** (black markings, purple skin, silver hair). GIMMICK *Demon Blood*: his punches heal him 2 HP, but each use costs ki. ULT *Demon Spirit Gun*: a dark purple beam with a skull in its tip, the sound of heartbeats.
- **Spirit Gun Max** (glowing blue aura, full-power stance). GIMMICK *Max Charge*: charging a spirit gun can go to 8 shots at the cost of 1 HP per shot; being hit cancels it and wastes everything. ULT *Spirit Gun Maximum*: eight shots become eight separate blue beams that cross into a star on the enemy.

**HIEI**
- **Base** (black spiky hair with a white streak, black cloak, sword). GIMMICK *Speed Cuts*: each dash leaves a trail that cuts anyone who crosses it 1s later. ULT *Darkness Flame Dragon*: a black flame wraps his arm, the dragon bursts out and roars with a drawn-on-parchment look.
- **Jagan Eye** (third eye open on forehead, white bandage gone). GIMMICK *Evil Eye*: staring 2s at the enemy lets him read their next move; his next hit is a guaranteed counter. ULT *Jagan Shadow Rift*: a purple eye on the forehead opens, the stage splits to a mirror image, and the enemy is cut in both worlds.
- **Dragon of the Darkness Flame** (black dragon arm, flame). GIMMICK *Black Dragon*: the dragon arm fires a free projectile every 4s but he takes 3 damage each time. ULT *Black Dragon Release*: the dragon eats the lights of the stage, a black-and-white silhouette world, the enemy is bitten.

**KURAMA**
- **Human Shuichi** (red hair, school uniform, rose). GIMMICK *Rose Whip*: flicks a rose to an arc that stays on stage as a trap. ULT *Death Plant Bloom*: a tiny seed, a grotesque flower with eyes grows from the enemy's feet and eats them.
- **Youko Kurama** (long silver hair, fox ears, silver tails). GIMMICK *Thorn Garden*: leaves 3 plants that bloom after 5s and root the enemy for 1s. ULT *Youko Death Tree*: a giant tree with a face rises, drops fruit that explodes, the sky is purple leaves.

# INUYASHA

**INUYASHA**
- **Half-Demon** (long silver hair, dog ears, red haori, Tessaiga). GIMMICK *Wind Scar Read*: slashing the sword at the right time reveals the 'wind scar' (a cut line in the air); hitting the line with the second slash does triple. ULT *Wind Scar*: a golden-yellow set of claw lines rips along the ground to the enemy, one sword swing, the wind lines drawn as thin lightning.
- **Full Demon** (red eyes, purple jaw stripes, claws). GIMMICK *Blood Lust*: no control: auto-attacks nearest enemy, ignores guard, loses control if hit 3 times. ULT *Full Demon Rake*: a berserk slash with a wolf scream, the screen turns red-black.

**KAGOME**
- **Base** (school uniform, black hair, bow). GIMMICK *Sacred Arrow*: charge a shot to purify; at full she hits all enemy buffs and clones. ULT *Sacred Light Rain*: a rain of pink-white light arrows from a pure sky.
- **Sacred Archer** (miko outfit, glow). GIMMICK *Barrier*: a pink dome that takes 20 damage. ULT *Sacred Archer Burst*: a single arrow becomes a burst of light that purifies the stage.

**SESSHOMARU**
- **Base** (long silver hair, white and red robe, fluffy boa). GIMMICK *Poison Whip*: his claw whip poisons for 3s; he deals more damage the further the enemy is. ULT *Dragon Strike*: a light-green whip, a dragon of poison in a line.
- **True Dog Demon** (giant white dog). GIMMICK *Giant Stomp*: slow but huge reach. ULT *Giant Poison Fang*: a gigantic white dog bites down with a poisonous green mist.

# RUROUNI KENSHIN

**KENSHIN**
- **Rurouni** (red hair, cross scar, pink gi, reverse-blade sword). GIMMICK *Non-Lethal*: his sword never takes the last bar of HP; instead the enemy is knocked out for 3s. ULT *Amakakeru Slash*: a draw cut at the speed of light, the frame shows the sheathing click before the enemy falls.
- **Battosai** (fierce amber eyes, same clothes, no smile). GIMMICK *Killer Mode*: attacks are 30% faster, he stops using non-lethal. ULT *Hiten Flash*: a flash of speed with 9 simultaneous hits, an afterimage grid.

# GINTAMA

**GINTOKI**
- **Base** (silver permed hair, blue-white kimono, wooden sword). GIMMICK *Lazy Fighter*: his attack power grows the longer he does not attack; a 5s wait doubles his next hit. ULT *White Demon Rush*: a comedy-drama panel with a cut to a serious silhouette, the wooden sword glints.
- **Shiroyasha** (white haori with flame, red eyes). GIMMICK *Demon Aura*: all enemies near him lose 2 guard per second. ULT *Joui War Dance*: a dance of a hundred cuts on a battlefield of old war corpses, he wipes blood from his cheek.
# FATE

**ARTORIA**
- **Saber** (blond hair in a bun, blue dress and silver armour, invisible sword). GIMMICK *Invisible Air*: her sword has no visible blade; the enemy's guard reacts to a slightly random distance. Her charge meter builds from guarding. ULT *Excalibur*: a golden sword is raised, the sky is lit by a column, the beam is cut with a horizontal line of light that wipes the stage.
- **Saber Alter** (black armour, pale skin, dark aura). GIMMICK *Corrupted*: her attacks drain the enemy's ki; she loses 1 HP a second. ULT *Excalibur Morgan*: a black-red beam, the sword burning with dark flames, the camera trembles.

**GILGAMESH**
- **Base** (blond hair, golden armour, red eyes). GIMMICK *Gate of Babylon*: gold portals open behind him; every combo spawns one free sword that fires at the enemy. ULT *Enuma Elish*: a rotating three-cylinder sword, red wind, the world gets torn into layers like paper.
- **Golden Armor** (full gold). GIMMICK *Gold Armor*: takes 25% less, 5% of damage reflected. ULT *Ea World Cleave*: a thousand golden gates open, a hundred swords drop, then one huge Ea from the centre cuts the ground.

**EMIYA**
- **Base** (white hair, dark skin, red cloak, twin swords). GIMMICK *Trace On*: holding special traces a random weapon (spear, sword, bow); each has a different range. ULT *Unlimited Blade Works*: a barren field of swords and burning sky, he walks, picks a sword and throws it, ten thousand follow.
- **Unlimited Blade Works** (reality marble open). GIMMICK *Sword Field*: the whole stage has swords stuck in the ground; props explode into projectiles. ULT *Blade Works Arsenal*: gear wheels in the sky and a flood of blades.

# RE:ZERO

**REM**
- **Base** (blue hair, maid dress, morning star). GIMMICK *Flail Spin*: she swings her flail; the flail ball stays out until she recalls it. ULT *Oni Flail Dance*: her flail is drawn as a blue blur, a dance, an Oni horn grows.
- **Oni Mode** (horn, blue aura). GIMMICK *Oni Power*: +40% damage, +15% speed, but guard cannot be used. ULT *Oni Rem Rampage*: a rampage with a blue demon silhouette behind her and a rain of flail balls.

**EMILIA**
- **Base** (silver hair, purple eyes, white-and-purple outfit). GIMMICK *Ice Shards*: small blasts leave shards on the floor that slow the enemy. ULT *Frozen Garden*: a garden of ice flowers, the enemy a statue in the middle.
- **Frozen Spirit Form** (bright ice crystals). GIMMICK *Spirit Link*: Puck, a cat spirit, floats beside her and fires a small beam every 3s. ULT *Spirit Ice Cathedral*: an ice cathedral grows with Puck as a giant ice cat.

**SUBARU**
- **Base** (black hair, tracksuit). GIMMICK *Return by Death*: revives up to 3 times when KO'd, back at full health, each reset gives the enemy 20 ult bar; he is weak otherwise. ULT *Invisible Providence*: invisible hands show as dark ghost outlines, a tug-of-war of the screen.
- **Witch's Curse Return by Death** (black hands, red eyes). GIMMICK *Rewind*: a rewind of 3 seconds on KO. ULT *Return by Death*: a loop, the screen rewinds with a clock, the death is replayed and avoided.

# KONOSUBA

**MEGUMIN**
- **Base** (brown hair, black witch hat and cape, staff). GIMMICK *Explosion Only*: she has no blast or special; her ult bar charges 3x faster, she collapses 3s after using it. ULT *Explosion*: a dramatic chant, each line fills a magic circle, she says 'EXPLOSION' and a wide white nova.
- **Explosion Mode** (red eyes, glowing hat). GIMMICK *Mana Overflow*: the ult has bigger radius but she loses 20% HP. ULT *Greater Explosion*: a multi-layer red-white explosion with a crater in the shape of her hat.

**AQUA**
- **Base** (long blue hair, blue dress). GIMMICK *Party Trick*: special rolls a die (shown as a popup): 1 heals her 8, 2 soaks the floor (slow 2s), 3 a fountain push, 4 a bubble that absorbs one hit, 5 confetti that makes enemy attacks miss for 1s, and 6 she trips and is stunned 1.2s. Cooldown 8s. ULT *God Blow Festival*: a rooftop festival at night; each punch is a firework shell that rises as a trail and bursts into a star shape, lanterns drift past, and the last punch is a gold firework that bursts on the enemy.
- **Goddess Mode** (white aura, wings). GIMMICK *Purify*: special clears every debuff on her and every buff on the enemy, including their form meter, for 30 ki. She is in a prayer pose for 0.8s with one hit of armour, and the cooldown is 15s. ULT *Sacred Flood Festival*: water rises like a tide from the bottom of the frame in a clean blue line, lifting the enemy upward; rainbows form in the spray, and at the top the water folds into a halo around her.

**DARKNESS**
- **Base** (blond ponytail, heavy armour, sword). GIMMICK *Masochist Guard*: she takes hits at 80% damage with no knockback and no hit-stun, and every hit taken adds 3% ult bar (double rate). 25% of her swings miss wide with a popup, so she wins by outlasting. ULT *Last Bastion*: three rows of tower shields rise one by one; the enemy slams into each row and the screen shakes harder every time, and the last row opens to reveal her kneeling with her eyes closed, blushing.
- **Crusader Armor** (shining silver armour). GIMMICK *Aegis*: blocking reflects 20% of the blocked damage back as chip, and her guard meter never falls below 20%. She walks 30% slower and cannot dash. ULT *Unyielding Crusade*: she plants a banner and a straight armoured charge pushes the enemy across three stage layers, each with a different prop; the banner is left standing in the wake with sun rays behind it.

**KAZUMA**
- **Base** (brown hair, green cape, short sword). GIMMICK *Steal*: special is a short grab one tile ahead; on hit it takes 15% of the enemy's ult bar for himself, and a 5% lucky roll (popup 'lucky') takes their special for his next use. A whiff leaves him open for 0.6s and the cooldown is 6s. ULT *Cunning Ambush*: the screen goes dark with only a flashlight cone; the cone finds the enemy on the left, then on the right as Kazuma slips behind, then catches him in mid-air above them. Lights on: the enemy is tied in a net and the credits-style freeze frame shows him pointing.
- **Steal Mode** (wild eyes, thief). GIMMICK *Snatch*: a dash within 8 px of a projectile catches it (one held at a time) and the next blast fires it back at 150% speed. While holding he cannot block. ULT *Thief's Reversal*: a three-cup shuffle: the cups cross and the enemy's health bar and his fly across the screen and swap places. It swaps health percentages when theirs is higher (otherwise it deals 25%), and he is left with 0 guard for 3s.
# ISEKAI AND DARK FANTASY

**RIMURU**
- **Slime** (a blue slime blob with a smile). GIMMICK *Predator*: absorbs the enemy's first projectile each round and fires it back as a copy. ULT *Megiddo Rain*: the slime splits into thousands of tiny slimes, each fires a beam from the sky.
- **Human** (long blue hair, gold eyes, black coat). GIMMICK *Skill Copy*: copies the last special the enemy used for 8s. ULT *Predator's Torrent*: a black liquid wave swallows the stage, the enemy is eaten and recreated.
- **Demon Lord** (black wings, horns, crown). GIMMICK *Harvest*: killing blow heals him fully; every hit steals 1 ki. ULT *Harvest Festival Rain*: a rain of black stars, a dark sun, a coronation.

**ANOS VOLDIGOAD**
- **Base** (black hair, red eyes, black coat). GIMMICK *Reverse Magic*: a counter that returns any projectile at double power. ULT *Source Ruin Beam*: a black-red beam that deletes anything in its path, drawn as blank white.
- **True Demon King** (horned crown, lightning). GIMMICK *Death Is Beneath Me*: once a round, revives at 50% HP. ULT *Egil Grone Angdroa*: a black sun and a demon king's roar, the stage rewritten.

**AINZ OOAL GOWN**
- **Base** (skeleton in a black robe, purple flame eyes). GIMMICK *Undead Resilience*: cannot be poisoned or bled; revives once at 40%. ULT *Fallen Down*: a giant magic circle of 12 black suns.
- **World Item Armor** (gold-black armour, many ornaments). GIMMICK *World Item*: gains a different relic each round (a shield, a staff, a ring). ULT *Goal of All Life*: a death god's scythe, an ominous choir.

**ALUCARD**
- **Base** (black hair, red coat, red eyes, hat, huge pistol). GIMMICK *Regenerate*: heals 3 HP a second when not hit. ULT *Crimson Hound Tide*: his shadow becomes a thousand red hounds with eyes.
- **Level 0 Release** (black tendrils, many eyes). GIMMICK *Release*: lowers max HP to gain absorption. ULT *Level Zero Release*: a sea of eyes and shadows, the screen reads 'RELEASED'.

**KANEKI**
- **Base** (black hair, one red-black eye, white mask pieces). GIMMICK *Rinkaku Reach*: red tentacle hits from behind his back: every punch also fires a delayed tentacle 0.3s later. ULT *Scarlet Rinkaku*: a dark room, one eye glowing red, four red tentacles lash out in the shape of a spider, the final frame is a white mask half-covered in blood.
- **Centipede Kakuja** (armoured centipede body, jagged plates, spine). GIMMICK *Segment Armour*: each of 4 plates absorbs 1 hit then breaks and slowly regrows; with plates gone he is slow. ULT *Centipede Kakuja Rush*: the armoured body coils around the whole stage like a snake, one bite, the screen is a spiral of black plates.
- **One-Eyed King** (white hair, black-and-red armour, a crown). GIMMICK *Ghoul King*: each hit steals 2 ki and adds it to him; his guard has no meter. ULT *One-Eyed Throne*: a throne of bones grows up from the stage, he sits, bony hands lift the enemy toward him, a king's grin.

**SUNG JINWOO**
- **E-Rank** (black hair, plain clothes, two daggers). GIMMICK *Level Up*: each round won adds +10% to all stats for the rest of the match; a pop-up window shows the level. ULT *Arise Legion*: a game-like blue system window, the word 'ARISE', shadow soldiers climb out of the floor in silhouette.
- **Shadow Monarch** (black armour, purple eyes and flames, cape). GIMMICK *Shadow Exchange*: swaps places with one of his 3 shadow soldiers to dodge anything. ULT *Monarch's Shadow Army*: an army of a thousand shadows with glowing eyes fills the screen, the enemy is swallowed by a black tide, 'ARISE' flashes in the corner.

# FRIEREN: BEYOND JOURNEY'S END

**FRIEREN**
- **Base** (long white twin-tails, pointed ears, white mage coat, staff). GIMMICK *Mana Suppression*: her ult bar is hidden from the enemy, and she can fake a low reading; standing still raises damage by 10% per second up to 50%. ULT *Zoltraak Purge*: a thin magic circle appears, a clean white beam cuts a perfect line across the stage, the stage splits in a line and the lines of grass part.
- **Offensive Magic** (staff glowing, lines of runes). GIMMICK *Spell Book*: special cycles through 3 spells (a flower field that heals her, a flame arc, a mist that hides her). ULT *Frieren's Zoltraak*: a library of floating spell pages, she flips through them as each page casts, the enemy is hit by a rainbow of seven.

**FERN**
- **Base** (long purple hair, black dress, staff). GIMMICK *Rapid Cast*: blasts have no windup and cost 1 less ki. ULT *Zoltraak Salvo*: a machine-gun of small beams, each firing in rhythm like drumming, the enemy is in a lattice of lines.
- **Zoltraak** (casting stance, magic circle). GIMMICK *Calm Focus*: cannot be flinched while casting; stands rooted. ULT *Fern's Zoltraak Array*: a grid of 20 magic circles on the sky, each fires one beam, the beams cross in a net.

**STARK**
- **Base** (red hair, huge axe, brown armour, nervous face). GIMMICK *Coward's Resolve*: starts with half damage and a shaking animation; each health bar he loses gives +15% damage and removes the shake. ULT *Lightning Axe Fault*: he trembles, closes his eyes, an enormous axe swing makes the ground lightning-fork.
- **Resolve** (steady stance, no shaking). GIMMICK *Stand Firm*: cannot be knocked down, but is slow. ULT *Warrior's Resolve*: a single step forward, the axe lifted with both hands, and the whole stage seems to wait for the strike.

# SPY X FAMILY

**LOID FORGER**
- **Twilight Spy** (slicked blond hair, round glasses, grey suit). GIMMICK *Disguise*: dash swaps his outfit; his next hit hits from the enemy's blind side. ULT *Twilight Crossfire*: a rotating spotlight room, bullets drawn as thin red lines, each shot ricochets off a prop and hits.
- **Base** (home outfit, apron). GIMMICK *Family Man*: blocking heals 1 HP a hit and boosts his guard. ULT *Forger's Extraction*: a quick smash into a picture frame of a family, a grab and a toss from the frame.

**YOR FORGER**
- **Civilian** (black hair, red sweater, shy). GIMMICK *Secret Strength*: clumsy and weak until she is hit; then a hidden assassin awakens for 5s. ULT *Quiet Protective Rush*: a hushed rush with stabs drawn as thin red lines, she says 'sorry' in a speech bubble.
- **Thorn Princess** (black dress, red roses, golden daggers). GIMMICK *Assassin Step*: attacks from behind do double. ULT *Princess's Rose Waltz*: a dance of blades in a dark ballroom, rose petals drawn as red slashes.

**SAILOR MOON**
- **Base** (blond odango twin tails, sailor suit, tiara). GIMMICK *Tiara Boomerang*: a thrown tiara returns for another hit; she can catch it in a pose. ULT *Moon Healing Spiral*: a pink spiral, a transformation sequence with ribbons, then a heal-beam.
- **Super Sailor Moon** (wings, long white skirt). GIMMICK *Heart Charge*: every third hit or block drops a heart (max 3, fading after 8s). Special spends them all: 1 heart is +25% damage, 2 is +50% and ignores 30% of guard, 3 is +75% and heals 8 HP. Her guard meter is 20% smaller. ULT *Rainbow Moon Heart*: the staff draws a heart outline in seven colours, each stroke a hit, then the heart fills and the beam takes its shape; the finish is a 90s star-wipe iris closing on her wink.
- **Eternal Sailor Moon** (angel wings, white dress, crystal). GIMMICK *Crystal Light*: crouching still for 1s opens a pillar of light for 5s; she heals 1.5 HP per second inside it and enemies inside cannot build ult bar. She cannot use blast or special while the pillar is open, and the cooldown is 12s. ULT *Silver Moon Crystal*: a crystal opens in the sky like a flower and one petal of light falls per hit; a choir is drawn as stacked rows of silhouetted voices. The stage washes to white-pink and colour returns only on the last hit.

**HINATA SHOYO**
- **Base** (small, orange hair, black jersey, volleyball). GIMMICK *Quick Spike*: a leaping dive attack in 0.2s with a ball; hitting a ball launches it as a projectile. ULT *Quick Spike Rally*: a rally across the screen, the ball goes back and forth like a ping-pong, speed doubles each time, the last spike is a streak.
- **Super Hinata** (jersey number 10, glow). GIMMICK *Little Giant Jump*: a high jump with a free air attack. ULT *Little Giant's Spike*: a huge jump to the sky, the sun behind him, a spike that shakes the stage.

# DANDADAN, PLUNDERER, NEKOPARA

**MOMO**
- **Base** (long dark hair with a gold tip, school uniform). GIMMICK *Psychic Grip*: holds the enemy in place with a pink psychic hand for 0.8s; costs ki per second. ULT *Psychic Giant Grip*: a giant pink hand rises, grabs the enemy, squeezes, then throws them across the stage.
- **Psychic Burst** (pink aura, glowing eyes). GIMMICK *Burst Wave*: each hit builds a pink wave; at full, a burst pushes the enemy across the map. ULT *Psychic Spiral Press*: a spiral of pink light, the enemy is pressed like a spring.

**OKARUN**
- **Base** (black hair, glasses, school uniform). GIMMICK *Turbo Wind*: dashes grant 25% speed for 2s. ULT *Turbo Granny Rush*: a rush in a stream of white, trail of a long-haired ghost.
- **Turbo Granny Possessed** (yellow hair, horns, body of a ghost). GIMMICK *Ghost Speed*: each dash leaves a ghost trail hitting enemies for chip damage; moving continuously builds speed. ULT *All-Out Turbo Run*: a run through the stage in one long line, the whole stage is blurred in speed lines, ending with a heavy hit.

**HINA**
- **Base** (Plunderer, short hair, school uniform). GIMMICK *Count*: a HUD counter tracks hits landed on and by him; his 7th landed hit does double damage, and being hit twice in a row resets it. Low base damage. ULT *Count of Trust*: the counter at the top of the screen climbs from 1 to 100 as a chain of friendly strikes, each tenth number a bigger flash, and at 100 the final blow lands.

**LYNN MAY**
- **Base** (Plunderer, blue hair, medic outfit). GIMMICK *Healing Count*: each unblocked hit she lands or takes adds 1; at 5 she heals 5 HP and resets, and while the count is 3 or more her normals have +15% knockback. ULT *Count of Kindness*: a warm gold counter ticks from 1 to 100 as gentle hits land, each tick healing her 0.5; at 100 a burst of flowers hits and heals a final 10.

# NEKOPARA (the six catgirl sisters, TV-anime designs)

**CHOCOLA**
- **Base** (long black hair, red ribbon, black cat ears and tail, maid outfit). GIMMICK *Pounce Dash*: a clean dash opens a free pounce; she is the fastest and weakest of the sisters. ULT *Red Ribbon Rush*: her red ribbon unrolls across the stage like a racing line, she runs along it on all fours, a trail of paw prints, ending in a big pounce with a cat 'nyaa' in a speech bubble.

**VANILLA**
- **Base** (long white hair, blue ribbon, white cat ears, calm face). GIMMICK *Ribbon Bind*: a landed special ties the enemy with a ribbon and slows them 30% for 3s. ULT *Blue Ribbon Lock*: blue ribbons lace the whole stage into a cat's cradle, the enemy is caught in the web, she pulls it tight with one finger.

**AZUKI**
- **Base** (brown hair, red ribbon, sleepy, a Japanese sweet motif). GIMMICK *Sweet Stock*: collects bean-sweets from hits; at 3 she eats one and heals 8 HP. ULT *Red Bean Rally*: a pastry shop rally, red bean buns shower like a rain, each hit is a thump, the enemy is stuffed.

**MAPLE**
- **Base** (blond long hair, gold ribbon, elegant, tea set). GIMMICK *Hostess*: blocking serves tea that heals 2 HP and her next special is cheaper. ULT *Golden Service*: a golden tea table sets itself on the stage, silver trays fly like blades, the enemy ends as the tea.

**CINNAMON**
- **Base** (light purple hair, lavender ribbon, shy, tail curled). GIMMICK *Hide Away*: crouch hides her in a box for 1s (invulnerable), then a free hit. ULT *Lavender Room*: a lavender bedroom opens on the stage, soft light, a pillow fight with pillows as hammers, the enemy falls asleep.

**COCONUT**
- **Base** (short tan hair, green ribbon, energetic, tropical). GIMMICK *Sugar Rush*: each combo adds a sugar gauge: +5% speed per stack, then a crash of 2s at 10 stacks. ULT *Palm-Sugar Thunder*: a tropical storm, palm leaves, a coconut like a bomb, thunder in a sugar-pink sky.

# ORIGINAL MARTIAL ARTISTS

**AYA KUROGANE**
- **Base** (black bob, white gi, wind-themed, red sash). GIMMICK *Wind Vault*: jumps off walls three times in a row; each vault adds a gust that pushes the enemy. ULT *Eight Wind Vaults*: eight parkour jumps across the arena, each leaving a green wind ring, the last is a spinning kick that cuts the ring.

**MARA VOSS**
- **Base** (tall, red short hair, kick-boxing outfit). GIMMICK *Roundhouse Count*: each roundhouse that lands adds a count; the 7th is a stun with huge knockback. ULT *Seven Roundhouses*: seven kicks in seven angles, a number appears each time, the last kick shatters the number 7.

**RIKA VALE**
- **Base** (broad, wrestler, blond braid, a belt). GIMMICK *Grapple Armour*: during grabs she cannot be hit; grabs ignore guard. ULT *Avalanche Suplex*: she lifts the enemy over her head, a mountain of snow falls behind her, the suplex shakes the stage and snow explodes.

**IMANI REED**
- **Base** (dark skin, twin braids, boxer, yellow trim). GIMMICK *Corner Trap*: pushes the enemy to a wall; at the wall her hits have +50% damage and a free stun. ULT *Lightning Corner Trap*: a boxing ring, a bell, a flurry that follows the enemy corner to corner, a knockout count 1-2-3.

# DRAGON BALL SUPER

**WHIS**
- **Base** (lavender skin, tall hair, blue robe, staff). GIMMICK *Angel Timing*: after an angel dash, evades the next punish and answers with a free palm; he can rewind 3 seconds once per round. ULT *Temporal Do-Over*: the clock rewinds, the stage re-plays the last 3 seconds in reverse, then he acts differently.

# LITERATURE CLUB (original)

**POPPY BELL**
- **Base** (short pink hair, hair clips, cardigan, book). GIMMICK *Bookmark*: leaves a bookmark; teleports back to it once. ULT *Last Line Punch*: a punchline written in a page, the punch is a typeset line, the page turns.

**REINA WREN**
- **Base** (long dark blue hair, glasses, school blazer, fountain-pen sword). GIMMICK *Ink Spacing*: hits at the edge of her reach grant 3 ki and leave ink that slows. ULT *Ocean in the Margins*: a blue ocean spills across the margins of a book page, waves of ink wash the stage.

**MINA QUILL**
- **Base** (blond hair, quill, oversized sweater). GIMMICK *Unwritten Page*: special writes a blank page: the enemy's next special is cancelled. ULT *The Unwritten Page*: a blank white page, he draws a line, a world appears on it and the enemy is erased with an eraser.

**IRIS ROWAN**
- **Base** (silver hair, lantern, library dress). GIMMICK *Lantern Light*: special sets lanterns that reveal invisible enemies and burn. ULT *Library of Lights*: a library of floating lanterns, each shelf opens with a beam, a rain of books.

# GUN GALE ONLINE

**LLENN**
- **Base** (pink bodysuit, pink beret, tiny, P-Chan SMG). GIMMICK *P-Chan Spray*: the form key sprays an SMG 5s with fast shots; tiny hurtbox. ULT *Pink Devil Spray*: a pink neon firing range, she weaves around bullets, a hundred pink bullets form a heart.

**PITOHUI**
- **Base** (long black hair, pale, red beret, huge smile, KTR-09). GIMMICK *Snipe and Spray*: a red laser marks the enemy for 2s, then a 25-damage shot; she is crazy and takes 5% extra damage. ULT *Kill Them All*: a crazy smile, a blood-red room, a hundred bullets fired as a laugh, the screen is spattered.

# SCHOOL LIFE AND SPECIALS

**HOMURA**
- **Base** (long black hair, purple soldier outfit, shield with gears). GIMMICK *Time Stop*: a shield flip stops time for 1.5s; the enemy and projectiles freeze, she throws grenades. ULT *Shield of Time*: gears turn, the world goes monochrome, grenades hang in the air, the stop ends in an explosion.

**BOCCHI**
- **Base** (pink hair, tracksuit jacket, guitar). GIMMICK *Anxiety Meter*: it grows when hit and reduces damage, but at 100 she stops everything; tapping to rhythm in ults boosts damage. ULT *Rhythm Finale*: a stage with a spotlight, she shakes and plays a solo as the camera zooms into her sweat, the audience.

**MAI**
- **Base** (long black hair, bunny-girl outfit, black tights). GIMMICK *Invisible*: half-there; after a dash, she is nearly invisible for 2s; her ult darkens the stage 5s. ULT *Vanishing Chase*: the screen darkens, only her bunny silhouette flickers, a chase through empty corridors, then she is behind the enemy.

**OSAKA**
- **Base** (brown hair, school uniform, sleepy). GIMMICK *Daydream*: random moments she spaces out; hits during that are ignored but she misses a turn. ULT *Sleep Snores*: she falls asleep and a dream bubble opens: a funny cartoon stage with giant sheep, the enemy is bonked.

**KAGUYA**
- **Base** (black hair, red ribbon, student council uniform). GIMMICK *Love is War*: whoever acts first in a clash ('FIRST!') is marked; the other side's next move becomes a dud for 5s. ULT *How Cute*: a high-society dinner table, a gentle smile, the enemy is struck by a heart attack drawn as a comic panel.

**KOMI**
- **Base** (long black hair, school uniform, silent). GIMMICK *Hush*: her combos are silent: no hit counter, no hit sound, and the enemy cannot read her combo count. ULT *Hundred Friends*: a notebook with a hundred names, each friend appears as a chibi sticker and helps hit, the enemy is overwhelmed by kindness.

**MIKU**
- **Base** (long teal twin tails, tech outfit). GIMMICK *Beat*: a beat metronome shows on the HUD; a hit on the beat deals 30% more for either fighter. ULT *Concert Finale*: a stage of glowing teal lights, a thousand audience light sticks, six meteors fall in time to the song.

**2B**
- **Base** (white hair, black dress, blindfold, sword). GIMMICK *Pod Support*: a floating pod fires a free shot with each combo; her ult leaves her at 1 HP. ULT *Self Destruct*: a blast of white-light, the screen goes 'ERROR', the explosion leaves her as a tiny memorial flower.

**MONIKA**
- **Base** (long brown hair, big white ribbon, school uniform). GIMMICK *Controls Scramble*: hitting scrambles the enemy's buttons (left, right, punch, kick randomised for 3s) and a green '!' appears. ULT *Monika.chr*: the screen glitches, text boxes, a file is deleted, the enemy is a deleted character, the dialogue box reads 'just Monika'.

**ZERO TWO**
- **Base** (long pink hair, red horns, pilot suit). GIMMICK *Partner Link*: with a partner on the bench she gains power; without one, she burns 1 HP per second. ULT *Strelizia Rush*: a red-white mech with a pink dragon, a lance, a rush through a stained-glass stage, a kiss on the helmet.
