# Clash roster brief: every character, every form

167 characters, 359 forms (the repo roster today; the 6 forms you counted past that are slots to fill, see the end).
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

**URARARA**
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
- **Base** (blond bob, survey jacket). GIMMICK *Plan*: marks an enemy habit; counters it afterwards with a free hit. ULT *Colossal Steam*: a wall of steam, the enemy cannot see.
- **Colossal Titan** (huge skinless, steam). GIMMICK *Steam Aura*: damages enemies nearby. ULT *Colossal*: a blast of steam and fire.

**ERWIN**
- **Base** (blond parted hair, one arm, green cloak). GIMMICK *Charge Order*: his dash buffs allies; solo it makes him unflinching. ULT *Survey Charge Line*: a line of soldiers run in a row across the frame.

**REINER**
- **Base** (broad, blond, soldier). GIMMICK *Shield Wall*: guarding absorbs 50% more. ULT *Armored Breach*: a charge.
- **Armored Titan** (plated). GIMMICK *Plate*: armour. ULT *Armored Titan Charge*: a plated charge.

