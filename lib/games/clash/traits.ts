// What makes some fighters play differently from the rest: how many stacked health bars they get,
// what happens when they are knocked out (a death form or a revive), and the speedsters.
import { formBySlug, type Char } from "./roster";

/** Knocked out once, they come back as this form instead (once a match). Keyed by character name.
 *  Each is a canon "dies, comes back stronger" moment, or close to one. */
const DEATH_FORM: Record<string, string> = {
  Luffy: "luffygearfivenika", Goku: "gokuultrainstinctsign", Ichigo: "ichigovastolorde", Naruto: "narutokuramachakramode",
  Gohan: "gohanbeast", Eren: "erenattacktitan", Itadori: "itadorisukunapossessed", Kaneki: "kanekicentipedekakuja",
  Inuyasha: "inuyashafulldemon", Yusuke: "yusukedemonawakening", Shinji: "shinjiunitzerooneberserk", Asuka: "asukaunitzerotwobeastmode",
  Mob: "mobonezerozerorage", Asta: "astademondwellerform", Alucard: "alucardlevelzerorelease", Garou: "garoucosmicfearmode",
  Tanjiro: "tanjirodemonslayermark", Nezuko: "nezukoblooddemonart", Gon: "gonadultgon", Kenpachi: "kenpachiunleashed",
  Grimmjow: "grimmjowresurreccionpantera", Muzan: "muzandemonking", Sesshomaru: "sesshomarutruedogdemon", "Sung Jinwoo": "sungjinwooshadowmonarch",
  Rimuru: "rimurudemonlord", Itachi: "itachiedotensei", Madara: "madarasixpathsmadara", Meruem: "meruemfinalform",
  Frieza: "friezagoldenfrieza", Denji: "denjichainsawman", Power: "powerbloodfiend", Saitama: "saitamaseriousmode",
  "Rock Lee": "rockleeeightgatesgateofdeath", Shigaraki: "shigarakiallforoneawakened", Dio: "dioheavenascension",
};

/** Knocked out, they get back up: [times a match, share of life, what it says]. */
const REVIVE: Record<string, [number, number, string]> = {
  Subaru: [3, 1, "RETURN BY DEATH"], "Anos Voldigoad": [1, .5, "DEATH IS BENEATH ME"], Whis: [1, .6, "TEMPORAL DO-OVER"],
  "C.C.": [2, .4, "IMMORTAL"], Hisoka: [1, .35, "HEART RESTART"], "Ainz Ooal Gown": [1, .4, "UNDEAD"],
};

/** Speedsters: their own clock runs this much faster (movement, swings, recovery), each hit does less. */
const QUICK: Record<string, number> = {
  sonic: 2.4, killuagodspeedthunderboltmode: 2.4, zenitsugodspeed: 2.4, minatoninetailschakramode: 2.2, minato: 2, leviodmgearcombat: 2,
  zenitsuthunderbreathing: 1.8, llenn: 1.5, shinobuinsectbreathing: 1.8, killua: 1.6, levi: 1.7,
};

/** Fighters who are weak on purpose: [damage, life]. Subaru can still sting a little. */
const WEAK: Record<string, [number, number]> = { Subaru: [.6, .7], Reigen: [.7, .85], Kazuma: [.8, .9] };

/** A gun swapped in with the form key: sprays for `dur` seconds (rounds a second, damage a round, muzzle speed,
 *  spread in px/s), then `cd` seconds before it can come out again. With a full form gauge the key still transforms. */
export interface Gun { name: string; dur: number; rate: number; dmg: number; sp: number; spread: number; cd: number; col: string; len: number }
const GUNS: Record<string, Gun> = {
  Sinon: { name: "DRACO", dur: 5, rate: 11, dmg: 1.6, sp: 470, spread: 40, cd: 7, col: "#8a6a4a", len: 14 },
  LLENN: { name: "P-CHAN", dur: 5, rate: 15, dmg: 1.15, sp: 430, spread: 55, cd: 6, col: "#ff8fc8", len: 11 },
  Pitohui: { name: "KTR-09", dur: 5, rate: 9, dmg: 2.1, sp: 500, spread: 30, cd: 8, col: "#3a3a46", len: 16 },
};

/** An aimed shot on the special key: a red laser sits on the target for `aim` seconds, then one round for `dmg`
 *  (dodge it to make it miss). `cd` seconds before the next. */
export interface Snipe { aim: number; dmg: number; cd: number }
const SNIPES: Record<string, Snipe> = { Pitohui: { aim: 2, dmg: 25, cd: 6 } };

/** Fighters with a mechanic of their own: the key the engine's gimmick code (fight.ts gimTick / gimE / gimFire) switches on. */
const GIM: Record<string, string> = { Monika: "monika", Homura: "homura", Bocchi: "bocchi", Mai: "mai", Osaka: "osaka", Kaguya: "kaguya", Komi: "komi", Miku: "miku", "2B": "twob", "Zero Two": "zerotwo" };

/** Passives, one per fighter (the ten gimmick fighters keep their own mechanic):
 *  sense: every 9 s the next hit that would land is dodged on its own (Ultra Instinct); riposte: every 10 s the next hit is answered with a counter;
 *  tank: takes 20% less; rage: hits harder the lower their life; vamp: heals a fifth of the damage they deal; regen: life comes back after 3 s unhurt;
 *  auto: a free strike on whoever stands in front of them every few seconds; focus: ki fills fast; charge: the ultimate meter builds 40% faster. */
const PAS: Record<string, string> = {
  Goku: "sense", Gojo: "sense", Killua: "sense", Hisoka: "sense", Zenitsu: "sense", Reigen: "sense", "Sung Jinwoo": "sense", Whis: "sense", Kakashi: "sense",
  Itachi: "riposte", Kenshin: "riposte", Giyu: "riposte", Byakuya: "riposte", Levi: "riposte", Mikasa: "riposte", Jotaro: "riposte", Aizen: "riposte", Zoro: "riposte", Toji: "riposte", Maki: "riposte", Erwin: "riposte", Artoria: "riposte", Emiya: "riposte", Kirito: "riposte", Asuka: "riposte", "Spike Spiegel": "riposte", "Loid Forger": "riposte", "Yor Forger": "riposte", Gintoki: "riposte", Shanks: "riposte", Rengoku: "riposte",
  Kenpachi: "tank", "All Might": "tank", Endeavor: "tank", Reiner: "tank", Darkness: "tank", Luffy: "tank", Inosuke: "tank", Josuke: "tank", "Joseph Joestar": "tank", Scar: "tank", "Rock Lee": "tank", Ace: "tank", Jiraiya: "tank", Saitama: "tank", Garou: "tank", Sanji: "tank",
  Vegeta: "rage", Gohan: "rage", Naruto: "rage", Deku: "rage", Bakugo: "rage", Ichigo: "rage", Eren: "rage", Tanjiro: "rage", Asta: "rage", Natsu: "rage", Yusuke: "rage", Gon: "rage", Mob: "rage", Itadori: "rage", Shinji: "rage", Inuyasha: "rage", Okarun: "rage", Hiei: "rage", "Future Trunks": "rage", Erza: "rage", Denji: "rage",
  Sukuna: "vamp", Alucard: "vamp", Dio: "vamp", Kaneki: "vamp", Muzan: "vamp", Meruem: "vamp", Power: "vamp", Rimuru: "vamp", "Anos Voldigoad": "vamp", "Ainz Ooal Gown": "vamp", Makima: "vamp", Madara: "vamp",
  Piccolo: "regen", "Android 18": "regen", Nezuko: "regen", Shigaraki: "regen", Kurama: "regen", Edward: "regen", Alphonse: "regen", Sakura: "regen", Emilia: "regen", Rem: "regen", "Sailor Moon": "regen", Frieza: "regen", Shinobu: "regen",
  Genos: "auto", Tatsumaki: "auto", Gaara: "auto", Todoroki: "auto", Yuno: "auto", Fern: "auto", Frieren: "auto", Megumin: "auto", Rukia: "auto", Sasuke: "auto", Minato: "auto",
  Lucy: "focus", "Rei Ayanami": "focus", Kagome: "focus", Gray: "focus", Aqua: "focus", Hinata: "focus", Mai: "focus", Lelouch: "focus", Roy_Mustang: "focus", "Roy Mustang": "focus", Armin: "focus",
  Sonic: "charge", "Hinata Shoyo": "charge", Kazuma: "charge", Subaru: "charge", Nami: "charge", Uraraka: "charge", Light_Yagami: "charge", "Light Yagami": "charge", L: "charge", Kurapika: "charge", Megumi: "charge", Nobara: "charge", "Trafalgar Law": "charge",
};
/** Anyone not named above gets the passive that fits how they fight. */
const ARCH_PAS: Record<string, string> = { ki: "rage", ninja: "riposte", sword: "riposte", mage: "focus", brawler: "tank", speed: "charge", dark: "vamp", light: "regen", gun: "auto" };

/** Lore mechanics, one per character (fight.ts loreHit / loreAfter / loreTick). A character with one of these has no generic passive. */
const LORE: Record<string, string> = {
  Luffy: "rubber",     // Gomu Gomu: his body bends, so knockback on him is cut hard
  Zoro: "santoryu",    // Santoryu: every third blow he lands is a three-sword slash
  Vegeta: "pride",     // Prince's pride: hits harder while he is above three quarters of his life
  Naruto: "clone",     // Shadow Clone: once a round, a clone takes the hit that would finish him and he heals
  Saitama: "serious",  // Serious mode: the longer the round, the harder every punch lands
  Ace: "flame",        // Flame body: anyone who hits him gets burned
  Sanji: "diable",     // Diable Jambe: kicks burn hotter
  Gohan: "anger",      // Anger: below 40% life, his blows hit 30% harder
  Madara: "susanoo",   // Susanoo: once a round, below half life, a armour of chakra takes the blows for four seconds
  Erza: "requip",      // Requip: every fifteen seconds she changes into armour that cuts incoming damage for four seconds
  Bakugo: "sweat",     // Explosion sweat: every hit he takes powers his next punch
  "Light Yagami": "deathnote", // Death Note: every fifteen seconds his next blow carries a name that adds a heavy hit
  Shigaraki: "decay",  // Decay: everything he touches loses its guard
};
/** A character's own E move (the form key when the form gauge is not full): a name, what it does (fight.ts kitE), its number, reach and cooldown. */
export interface Kit { name: string; eff: "heal" | "shield" | "blast" | "stun" | "pull" | "ki" | "guard"; n: number; r: number; cd: number }
const KITS: Record<string, Kit> = {
  Luffy: { name: "GOMU PISTOL", eff: "pull", n: 0, r: 70, cd: 9 },
  Zoro: { name: "ONIGIRI", eff: "blast", n: 9, r: 44, cd: 8 },
  Vegeta: { name: "GALICK GUN", eff: "blast", n: 12, r: 60, cd: 10 },
  Naruto: { name: "RASENGAN", eff: "stun", n: 1.1, r: 40, cd: 9 },
  Saitama: { name: "SHINY", eff: "ki", n: 30, r: 0, cd: 8 },
  Ace: { name: "FLAME CLOAK", eff: "shield", n: 2, r: 0, cd: 10 },
  Sanji: { name: "FLAMBE", eff: "stun", n: .8, r: 40, cd: 8 },
  Gohan: { name: "SENZU BEAN", eff: "heal", n: .12, r: 0, cd: 14 },
  Piccolo: { name: "MAKANKOSAPPO", eff: "blast", n: 8, r: 56, cd: 9 },
  Gaara: { name: "SAND ARMOUR", eff: "guard", n: 3, r: 0, cd: 12 },
  Madara: { name: "GREAT FIREBALL", eff: "blast", n: 10, r: 70, cd: 10 },
  Itachi: { name: "TSUKUYOMI", eff: "stun", n: 1.2, r: 50, cd: 12 },
  Sasuke: { name: "CHIDORI", eff: "blast", n: 10, r: 40, cd: 8 },
  Sakura: { name: "SHANNARO", eff: "heal", n: .1, r: 0, cd: 12 },
  Kakashi: { name: "LIGHTNING BLADE", eff: "stun", n: .9, r: 44, cd: 10 },
  Hinata: { name: "EIGHT TRIGRAMS", eff: "shield", n: 1.5, r: 0, cd: 11 },
};
export interface Traits { gim: string | null; /** the character's own E move (kitE), or null */ kit: Kit | null; /** a lore mechanic of the character's own */ lore: string | null; /** a passive of the fighter's own (fight.ts pasTick / strikeIn) */ pas: string | null; quick: number; dmg: number; hpMul: number; bars: number; deathForm: Char | null; revive: [number, number, string] | null; gun: Gun | null; snipe: Snipe | null }

export function traits(ch: Char): Traits {
  const q = QUICK[ch.slug ?? ""] ?? 1, w = WEAK[ch.name] ?? [1, 1];
  const df = DEATH_FORM[ch.name], target = df && df !== ch.slug ? formBySlug(df) : null;
  // never a "death form" that is a step back from the form they are in
  const ahead = target && ch.id !== undefined && (target.id ?? 0) > ch.id ? target : null;
  // more bars for tougher fighters: 4 to 6. Speedsters are glass, so 4.
  const bars = q > 1 ? 4 : ch.hp >= 107 ? 6 : ch.hp >= 100 ? 5 : 4;
  const lore = LORE[ch.name] ?? null;
  return { gim: GIM[ch.name] ?? null, kit: GIM[ch.name] ? null : (KITS[ch.name] ?? null), lore, pas: GIM[ch.name] || lore ? null : (PAS[ch.name] ?? ARCH_PAS[ch.arch] ?? null), quick: q, dmg: w[0] / Math.sqrt(q) * (q > 1 ? .85 : 1), hpMul: w[1], bars, deathForm: ahead, revive: REVIVE[ch.name] ?? null, gun: GUNS[ch.name] ?? null, snipe: SNIPES[ch.name] ?? null };
}

/** Layer colours from the last bar up: red last, then orange, yellow, green, blue, violet. */
export const BAR_COLS: [string, string][] = [["#ff4d6d", "#ff9fb0"], ["#ff9f43", "#ffd0a0"], ["#f4d03f", "#fff0a0"], ["#58d68d", "#a9f5c4"], ["#4aa8ff", "#9fd6ff"], ["#b46bff", "#dcb8ff"]];
