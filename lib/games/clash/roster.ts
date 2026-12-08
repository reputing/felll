// The roster: 120 original anime-style fighters, generated from a fixed seed so everyone gets the same cast.
// Nothing here copies an existing character; archetypes are the classic shonen roles (ki fighter, ninja, swordsman, mage...).
import { mulberry } from "./gfx-core";

export type Arch = "ki" | "ninja" | "sword" | "mage" | "brawler" | "speed" | "dark" | "light" | "gun";
export type UltKind = "beam" | "flurry" | "barrage" | "meteors" | "domain" | "nova" | "fist" | "wave";
export interface Elem { id: string; name: string; hue: number; sat: number }
export const ELEMS: Elem[] = [
  { id: "fire", name: "Fire", hue: 10, sat: .85 }, { id: "ice", name: "Ice", hue: 195, sat: .8 }, { id: "thunder", name: "Thunder", hue: 52, sat: .95 },
  { id: "wind", name: "Wind", hue: 150, sat: .6 }, { id: "earth", name: "Earth", hue: 32, sat: .6 }, { id: "shadow", name: "Shadow", hue: 275, sat: .6 },
  { id: "light", name: "Light", hue: 48, sat: .9 }, { id: "water", name: "Water", hue: 215, sat: .8 }, { id: "plasma", name: "Plasma", hue: 320, sat: .8 },
  { id: "nature", name: "Nature", hue: 110, sat: .65 },
];
export interface Char {
  id: number; name: string; title: string; arch: Arch; elem: Elem; seed: number;
  skin: number; hairStyle: number; hairHue: number; hairSat: number; hairL: number; eyeHue: number;
  outfit: number; c1: [number, number, number]; c2: [number, number, number]; acc: number; build: number;
  hp: number; speed: number; power: number; special: string; ult: string; quote: string;
  ultKind: UltKind; featured: boolean; from?: string;
  /** costume id for hand-dressed featured fighters (see featuredCostume in gfx.ts); generated fighters dress from outfit + seed */
  look?: string;
}
export const ARCH_NAME: Record<Arch, string> = { ki: "Ki Fighter", ninja: "Ninja", sword: "Swordsman", mage: "Mage", brawler: "Brawler", speed: "Speedster", dark: "Reaper", light: "Hero", gun: "Gunner" };
export const ARCHS = Object.keys(ARCH_NAME) as Arch[];
export const SKINS: [number, number, number][] = [[28, .55, .82], [25, .5, .72], [22, .5, .6], [20, .45, .46], [18, .4, .34], [30, .5, .88]];

const FIRST = ["Akira", "Ren", "Kaito", "Sora", "Yuki", "Daichi", "Rin", "Haru", "Kenji", "Sakura", "Taro", "Nami", "Shin", "Mei", "Jin", "Tsubasa", "Noa", "Hayate", "Aoi", "Kuro", "Shiro", "Momo", "Isamu", "Chihiro", "Yuma", "Fubuki", "Gale", "Zephyr", "Ember", "Ayame", "Hotaru", "Kagami", "Takumi", "Reina", "Kaede", "Sumire", "Tora", "Hana", "Eiji", "Mizuki", "Kou", "Daiki", "Emi", "Futaba", "Gen", "Hiro", "Itsuki", "Jun", "Kai", "Lan", "Makoto", "Nozomi", "Osamu", "Ritsu", "Saki", "Tomo", "Utau", "Wataru", "Yoshi", "Zero", "Aya"];
const SYL = ["ka", "ri", "to", "sa", "mi", "yu", "ren", "zan", "hi", "ko", "na", "shi", "ro", "ya", "mo", "ke", "tsu", "ha", "ju", "ze", "ra", "do", "fu", "ge", "ni", "pe", "wa", "xi", "vo", "lu", "ta", "se", "no", "ma", "ki"];
const TITLES: Record<Arch, string[]> = {
  ki: ["Ki Master", "Sky Fist", "Aura Breaker", "Star Warrior", "Spirit Fighter"], ninja: ["Shadow Ninja", "Night Blade", "Mist Walker", "Silent Fang", "Hidden Shinobi"],
  sword: ["Blade Saint", "Wandering Sword", "Moon Slasher", "Iron Edge", "Duelist"], mage: ["Arcane Mage", "Flame Sorcerer", "Frost Witch", "Storm Caller", "Star Sage"],
  brawler: ["Iron Fist", "Mountain Breaker", "Street King", "Titan Boxer", "Grappler"], speed: ["Wind Runner", "Blitz Striker", "Flash Step", "Swift Gale", "Lightning Kick"],
  dark: ["Night Reaper", "Void Walker", "Curse Weaver", "Grim Scythe", "Shadow Lord"], light: ["Holy Knight", "Dawn Hero", "Radiant Blade", "Star Idol", "Guardian"],
  gun: ["Dead Eye", "Sniper", "Gunslinger", "Desert Hunter", "Bullet Dancer"],
};
const EWORD: Record<string, string[]> = {
  fire: ["Crimson", "Inferno", "Phoenix"], ice: ["Frozen", "Glacial", "Absolute Zero"], thunder: ["Thunder", "Volt", "Storm"], wind: ["Tempest", "Gale", "Sky"],
  earth: ["Titan", "Quake", "Mountain"], shadow: ["Void", "Eclipse", "Umbra"], light: ["Radiant", "Aurora", "Solar"], water: ["Tidal", "Abyss", "Ocean"],
  plasma: ["Neon", "Prism", "Nova"], nature: ["Verdant", "Thorn", "Bloom"],
};
const NOUN: Record<Arch, string[]> = {
  ki: ["Cannon", "Wave", "Burst"], ninja: ["Clone Rush", "Vanishing Strike", "Hundred Cuts"], sword: ["Moonfall Slash", "Blade Storm", "Edge Dance"],
  mage: ["Meteor Rain", "Cataclysm", "Starfall"], brawler: ["Giant Fist", "Earthbreaker", "Knockout"], speed: ["Overdrive", "Afterimage", "Rush"],
  dark: ["Domain", "Judgement", "Requiem"], light: ["Nova", "Judgment Ray", "Blessing"], gun: ["Barrage", "Last Stand", "Bullet Storm"],
};
const SPECIAL: Record<Arch, string[]> = {
  ki: ["Charge Beam", "Spirit Blast"], ninja: ["Shadow Warp", "Flash Step"], sword: ["Dash Slash", "Rising Cut"], mage: ["Flame Pillar", "Rune Burst"],
  brawler: ["Charge Punch", "Rocket Fist"], speed: ["Rush Combo", "Blink Barrage"], dark: ["Soul Drain", "Curse Grab"], light: ["Healing Light", "Mend"], gun: ["Snipe Shot", "Frag Grenade"],
};
const DEFAULT_ULT: Record<Arch, UltKind> = { ki: "beam", ninja: "flurry", sword: "flurry", mage: "meteors", brawler: "fist", speed: "flurry", dark: "domain", light: "nova", gun: "barrage" };
const QUOTES = ["i won't lose!", "let's go!", "here i come!", "feel the power!", "don't blink.", "my turn!", "get ready.", "time to shine!", "show me more!", "no mercy.", "never give up!", "this is my path."];
const HAIR_HUES = [0, 8, 20, 30, 45, 55, 100, 140, 175, 200, 220, 250, 280, 300, 330, 350, 25, 40];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);


// ---- the crossover cast: hand-built pixel interpretations of well-known anime fighters ---------------------------------------
type FH = [number, number, number];
const E = (id: string) => ELEMS.find((e) => e.id === id)!;
function F(name: string, from: string, title: string, arch: Arch, el: string, hs: number, hair: FH, skin: number, eye: number, outfit: number, c1: FH, c2: FH, acc: number, build: number, special: string, ult: string, ultKind: UltKind, quote: string, hp = 105, power = 1.05, speed = 1): Omit<Char, "id"> {
  return { name, from, title, arch, elem: E(el), seed: name.length * 7919, skin, hairStyle: hs, hairHue: hair[0], hairSat: hair[1], hairL: hair[2], eyeHue: eye, outfit, c1, c2, acc, build, hp, speed, power, special, ult, quote, ultKind, featured: true, look: name.toLowerCase().replace(/[^a-z]+/g, "") };
}
const FEATURED: Omit<Char, "id">[] = [
  F("Goku", "Dragon Ball", "Earth's Hero", "ki", "light", 13, [235, .2, .12], 1, 20, 0, [28, .95, .52], [215, .8, .4], 0, 1, "Instant Transmission", "Kamehameha", "beam", "i'm gonna beat you!", 110, 1.1, 1.05),
  F("Super Saiyan Goku", "Dragon Ball", "Golden Warrior", "ki", "thunder", 14, [52, .98, .6], 1, 170, 0, [28, .95, .52], [215, .8, .4], 0, 1, "Spirit Burst", "Dragon Fist", "fist", "this is my limit!", 112, 1.2, 1.08),
  F("Vegeta", "Dragon Ball", "Prince of Pride", "ki", "plasma", 15, [235, .2, .1], 1, 235, 3, [50, .1, .92], [225, .8, .38], 0, 1, "Big Bang Attack", "Final Flash", "beam", "i am the prince!", 108, 1.12),
  F("Naruto", "Naruto", "Orange Ninja", "ninja", "wind", 25, [50, .97, .6], 1, 215, 2, [24, .95, .55], [225, .7, .3], 1, 1, "Shadow Clones", "Rasengan Barrage", "flurry", "believe it!", 110, 1.05, 1.1),
  F("Sasuke", "Naruto", "Last Avenger", "ninja", "thunder", 16, [235, .3, .14], 5, 350, 2, [225, .35, .42], [225, .5, .2], 0, 0, "Fireball Jutsu", "Chidori Stream", "flurry", "hmph. weak.", 98, 1.12, 1.12),
  F("Saitama", "One Punch Man", "Caped Baldy", "brawler", "light", 12, [30, .1, .8], 1, 30, 6, [52, .95, .55], [0, .85, .5], 0, 1, "Consecutive Punches", "Serious Punch", "fist", "just a hobby hero.", 130, 1.35, .95),
  F("Genos", "One Punch Man", "Demon Cyborg", "ki", "fire", 10, [50, .85, .62], 5, 50, 3, [215, .12, .32], [0, 0, .14], 0, 1, "Machine Gun Blow", "Incineration Cannon", "beam", "i will destroy it.", 100, 1.08),
  F("Luffy", "One Piece", "Straw Hat Pirate", "brawler", "fire", 10, [235, .1, .1], 1, 20, 5, [0, .85, .48], [215, .65, .4], 9, 0, "Gum-Gum Pistol", "Gatling Storm", "flurry", "i'll be king!", 108, 1.0, 1.08),
  F("Zoro", "One Piece", "Three-Sword Style", "sword", "wind", 4, [125, .6, .4], 2, 30, 0, [60, .18, .86], [125, .6, .3], 6, 1, "Dragon Slash", "Three-Sword Rush", "flurry", "nothing happened.", 112, 1.1),
  F("Ichigo", "Bleach", "Substitute Reaper", "sword", "shadow", 30, [28, .97, .55], 1, 25, 4, [240, .1, .13], [0, 0, .8], 0, 1, "Crescent Fang", "Black Moon Wave", "wave", "i'll protect them!", 106, 1.1, 1.04),
  F("Gojo", "Jujutsu Kaisen", "The Strongest", "mage", "plasma", 24, [200, .3, .93], 5, 200, 2, [235, .2, .12], [230, .3, .22], 10, 1, "Blue Orb", "Hollow Purple", "beam", "relax. i've got this.", 100, 1.15, 1.05),
  F("Itadori", "Jujutsu Kaisen", "Cursed Vessel", "brawler", "fire", 28, [345, .6, .68], 1, 10, 2, [240, .25, .2], [350, .8, .5], 0, 1, "Divergent Fist", "Black Flash", "fist", "i'll fight for them!", 112),
  F("Deku", "My Hero Academia", "Future Number One", "brawler", "nature", 20, [140, .6, .3], 1, 140, 0, [140, .7, .32], [0, .8, .5], 0, 1, "Delaware Smash", "Detroit Smash", "fist", "plus ultra!", 104, 1.1),
  F("Bakugo", "My Hero Academia", "Explosion Hero", "ki", "fire", 22, [50, .85, .62], 1, 0, 5, [30, .3, .24], [28, .95, .5], 0, 1, "Explosive Blast", "Howitzer Impact", "nova", "die!", 102, 1.12),
  F("Tanjiro", "Demon Slayer", "Water Breather", "sword", "water", 31, [350, .5, .22], 1, 5, 4, [150, .55, .3], [0, 0, .15], 6, 0, "Water Wheel", "Sun Breathing Dance", "flurry", "i won't give up!", 106, 1.06),
  F("Levi", "Attack on Titan", "Humanity's Strongest", "sword", "wind", 17, [230, .25, .12], 5, 215, 2, [150, .3, .3], [30, .3, .35], 0, 0, "Spin Cut", "Whirlwind Slash", "flurry", "tch. filthy.", 98, 1.12, 1.18),
  F("Kirito", "Sword Art Online", "Black Swordsman", "sword", "shadow", 7, [240, .1, .1], 1, 240, 4, [240, .08, .1], [0, 0, .2], 0, 0, "Vorpal Strike", "Starburst Stream", "flurry", "let's end this.", 104, 1.08, 1.1),
  F("Kirito (GGO)", "Gun Gale Online", "Phantom Bullet", "gun", "shadow", 26, [240, .1, .1], 1, 240, 5, [225, .15, .22], [210, .2, .16], 0, 0, "Photon Sword Dash", "Phantom Barrage", "barrage", "ammo's plentiful.", 98, 1.05, 1.12),
  F("Asuna", "Sword Art Online", "Flash", "speed", "light", 26, [25, .75, .5], 5, 25, 2, [0, 0, .93], [0, .75, .45], 0, 0, "Linear", "Flashing Penetrator", "flurry", "i'll stand with you!", 98, 1.0, 1.2),
  F("Sinon", "Gun Gale Online", "Ice Sniper", "gun", "ice", 21, [185, .6, .62], 5, 190, 5, [180, .4, .5], [170, .2, .28], 4, 0, "Hecate Snipe", "Cold Sniper's Last Shot", "barrage", "one shot.", 94, 1.15, 1.0),
  F("Anos Voldigoad", "The Misfit of Demon King Academy", "Demon King", "dark", "shadow", 26, [260, .25, .1], 5, 355, 4, [265, .3, .13], [350, .8, .4], 0, 1, "Ruin Orb", "Demon King's Annihilation", "domain", "i am the demon king.", 125, 1.3, .98),
  F("Jotaro", "JoJo's Bizarre Adventure", "Star Platinum", "brawler", "plasma", 29, [230, .3, .12], 1, 170, 4, [230, .4, .2], [50, .8, .5], 11, 1, "Star Finger", "ORA ORA ORA", "flurry", "yare yare daze.", 115, 1.2),
  F("Edward", "Fullmetal Alchemist", "Alchemist", "mage", "earth", 18, [48, .92, .62], 1, 45, 4, [5, .8, .4], [0, 0, .1], 0, 0, "Alchemic Spear", "Grand Transmutation", "meteors", "i'm not short!", 98, 1.05, 1.06),
  F("Killua", "Hunter x Hunter", "Lightning Assassin", "speed", "thunder", 23, [200, .15, .92], 5, 200, 5, [270, .35, .5], [270, .2, .3], 0, 0, "Thunderbolt Palm", "Godspeed", "flurry", "let's play.", 92, 1.0, 1.22),
  F("Megumin", "KonoSuba", "Explosion Mage", "mage", "fire", 3, [20, .5, .22], 5, 350, 4, [350, .65, .3], [350, .2, .12], 11, 0, "Mana Burst", "Explosion!", "nova", "explosion!!", 90, 1.35, .9),
  F("Rimuru", "That Time I Got Reincarnated as a Slime", "Slime Lord", "mage", "water", 26, [200, .6, .7], 5, 45, 4, [200, .55, .45], [200, .3, .3], 0, 0, "Water Blade", "Great Sage Burst", "beam", "let's be friends.", 110, 1.1),
  F("Lelouch", "Code Geass", "Zero", "dark", "shadow", 3, [250, .2, .1], 5, 300, 4, [270, .35, .2], [50, .7, .5], 0, 0, "Geass Command", "Absolute Obedience", "domain", "kneel.", 96, 1.1),
  F("Eren", "Attack on Titan", "Attack Titan", "brawler", "earth", 27, [30, .3, .2], 1, 150, 2, [30, .35, .3], [150, .35, .3], 0, 1, "Titan Punch", "Rumbling", "meteors", "i'll destroy them all!", 118, 1.15),
  F("Yusuke", "Yu Yu Hakusho", "Spirit Detective", "ki", "light", 19, [235, .25, .12], 1, 20, 2, [155, .6, .35], [235, .3, .2], 0, 1, "Rei Gun", "Spirit Gun", "beam", "i'll take you down!", 106, 1.08),
];

export const COUNT = 120;
let roster: Char[] | null = null;
export function getRoster(): Char[] {
  if (roster) return roster;
  const rnd = mulberry(20260125), pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const used = new Set<string>(FEATURED.map((f) => f.name)), out: Char[] = FEATURED.map((f, i) => ({ ...f, id: i }));
  const firsts = FIRST.slice();
  for (let i = firsts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [firsts[i], firsts[j]] = [firsts[j], firsts[i]]; }
  for (let k = 0; k < COUNT; k++) {
    const i = k;
    let name = i < firsts.length ? firsts[i] : "";
    while (!name || used.has(name)) name = cap(pick(SYL) + pick(SYL) + (rnd() < .45 ? pick(SYL) : ""));
    used.add(name);
    const arch = ARCHS[i % ARCHS.length], elem = ELEMS[Math.floor(rnd() * ELEMS.length)];
    const seed = Math.floor(rnd() * 1e9), hairHue = pick(HAIR_HUES);
    const outfit = Math.floor(rnd() * 6), cs = 0.45 + rnd() * .2;
    const base = { ard: arch === "brawler" ? 14 : arch === "speed" ? -10 : arch === "ninja" ? -6 : 0 };
    out.push({
      id: FEATURED.length + k, name, title: pick(TITLES[arch]), arch, elem, seed,
      skin: Math.floor(rnd() * SKINS.length), hairStyle: Math.floor(rnd() * 12), hairHue, hairSat: .55 + rnd() * .4, hairL: .3 + rnd() * .4,
      eyeHue: Math.floor(rnd() * 360), outfit,
      c1: [elem.hue + (rnd() - .5) * 24, Math.min(.95, elem.sat * (.7 + rnd() * .3)), cs], c2: [(elem.hue + 150 + rnd() * 80) % 360, .35 + rnd() * .4, .22 + rnd() * .3],
      acc: rnd() < .45 ? 0 : 1 + Math.floor(rnd() * 8), build: arch === "brawler" ? 2 : arch === "speed" || arch === "ninja" ? 0 : 1,
      hp: Math.round(100 + base.ard + (rnd() - .5) * 14), speed: arch === "speed" ? 1.18 : arch === "ninja" ? 1.08 : arch === "brawler" ? .88 : 1 + (rnd() - .5) * .12,
      power: arch === "brawler" ? 1.15 : arch === "speed" ? .92 : 1 + (rnd() - .5) * .14,
      special: pick(SPECIAL[arch]), ult: `${pick(EWORD[elem.id])} ${pick(NOUN[arch])}`, quote: pick(QUOTES), ultKind: rnd() < .22 ? pick(["beam", "wave", "nova"] as UltKind[]) : DEFAULT_ULT[arch], featured: false,
    });
  }
  return (roster = out);
}
