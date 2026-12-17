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
export interface Kit { name: string; eff: "heal" | "shield" | "blast" | "stun" | "pull" | "ki" | "guard" | "warp" | "drain" | "buff"; n: number; r: number; cd: number }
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
  "Goku": { name: "KAMEHAMEHA", eff: "blast", n: 11, r: 60, cd: 9 },
  "Frieza": { name: "DEATH BEAM", eff: "stun", n: 1.0, r: 50, cd: 9 },
  "Future Trunks": { name: "BURNING ATTACK", eff: "blast", n: 10, r: 56, cd: 10 },
  "Android 18": { name: "KI BLAST SHOWER", eff: "ki", n: 28, r: 0, cd: 10 },
  "Minato": { name: "FLYING RAIJIN", eff: "pull", n: 0, r: 90, cd: 10 },
  "Rock Lee": { name: "LOTUS", eff: "blast", n: 12, r: 50, cd: 12 },
  "Jiraiya": { name: "TOAD OIL", eff: "guard", n: 3, r: 0, cd: 12 },
  "Nami": { name: "CLIMA-TACT", eff: "stun", n: 0.8, r: 45, cd: 9 },
  "Trafalgar Law": { name: "ROOM", eff: "shield", n: 1.6, r: 0, cd: 11 },
  "Shanks": { name: "HAKI KINGS", eff: "stun", n: 1.0, r: 40, cd: 10 },
  "Boa Hancock": { name: "PERFUME", eff: "stun", n: 1.2, r: 55, cd: 10 },
  "Genos": { name: "FLAMETHROWER", eff: "blast", n: 9, r: 56, cd: 8 },
  "Tatsumaki": { name: "WIND SLICER", eff: "pull", n: 0, r: 100, cd: 9 },
  "Garou": { name: "MONSTER FANG", eff: "blast", n: 10, r: 44, cd: 9 },
  "Sonic": { name: "SPIN DASH", eff: "pull", n: 0, r: 80, cd: 7 },
  "Ichigo": { name: "GETSUGA", eff: "blast", n: 11, r: 64, cd: 9 },
  "Rukia": { name: "SHIKAI", eff: "shield", n: 1.8, r: 0, cd: 12 },
  "Byakuya": { name: "SENBONZAKURA", eff: "blast", n: 10, r: 60, cd: 10 },
  "Kenpachi": { name: "ZARAKI", eff: "blast", n: 12, r: 46, cd: 12 },
  "Aizen": { name: "KYOKA SUIGETSU", eff: "stun", n: 1.1, r: 60, cd: 12 },
  "Grimmjow": { name: "CERO", eff: "blast", n: 9, r: 70, cd: 9 },
  "Gojo": { name: "RED", eff: "blast", n: 12, r: 60, cd: 12 },
  "Itadori": { name: "DIVERGENT FIST", eff: "blast", n: 11, r: 42, cd: 9 },
  "Sukuna": { name: "DISMANTLE", eff: "blast", n: 10, r: 60, cd: 10 },
  "Megumi": { name: "SHIKIGAMI DOG", eff: "guard", n: 3, r: 0, cd: 11 },
  "Nobara": { name: "STRAW DOLL", eff: "stun", n: 1.0, r: 50, cd: 10 },
  "Maki": { name: "CURSED TOOL", eff: "blast", n: 9, r: 46, cd: 9 },
  "Toji": { name: "BLOOD KNIFE", eff: "stun", n: 0.9, r: 40, cd: 8 },
  "Deku": { name: "SMASH", eff: "blast", n: 13, r: 44, cd: 12 },
  "Todoroki": { name: "HALF COLD", eff: "ki", n: 30, r: 0, cd: 12 },
  "All Might": { name: "PLUS ULTRA", eff: "heal", n: 0.14, r: 0, cd: 14 },
  "Uraraka": { name: "ZERO GRAVITY", eff: "pull", n: 0, r: 90, cd: 9 },
  "Endeavor": { name: "HELLFIRE", eff: "blast", n: 10, r: 60, cd: 11 },
  "Tanjiro": { name: "WATER BREATHING", eff: "blast", n: 9, r: 44, cd: 8 },
  "Nezuko": { name: "BAMBOO GUARD", eff: "guard", n: 3, r: 0, cd: 11 },
  "Zenitsu": { name: "THUNDERCLAP", eff: "stun", n: 1.0, r: 50, cd: 8 },
  "Inosuke": { name: "BOAR CHARGE", eff: "blast", n: 9, r: 40, cd: 8 },
  "Rengoku": { name: "FLAME TIGER", eff: "blast", n: 11, r: 52, cd: 10 },
  "Giyu": { name: "WATER WHEEL", eff: "shield", n: 1.5, r: 0, cd: 10 },
  "Shinobu": { name: "POISON BUTTERFLY", eff: "stun", n: 1.0, r: 46, cd: 9 },
  "Muzan": { name: "BLOOD DEMON ART", eff: "heal", n: 0.1, r: 0, cd: 13 },
  "Levi": { name: "ODM SWING", eff: "pull", n: 0, r: 96, cd: 8 },
  "Eren": { name: "TITAN ROAR", eff: "stun", n: 1.2, r: 70, cd: 14 },
  "Mikasa": { name: "ODM SLASH", eff: "blast", n: 10, r: 44, cd: 8 },
  "Armin": { name: "COLOSSAL FLARE", eff: "ki", n: 30, r: 0, cd: 11 },
  "Erwin": { name: "CHARGE", eff: "pull", n: 0, r: 80, cd: 10 },
  "Reiner": { name: "ARMORED GUARD", eff: "guard", n: 3.5, r: 0, cd: 12 },
  "Kirito": { name: "STARBURST", eff: "blast", n: 10, r: 44, cd: 9 },
  "Asuna": { name: "FLASH", eff: "stun", n: 0.8, r: 44, cd: 7 },
  "Jotaro": { name: "STAR PLATINUM", eff: "blast", n: 11, r: 46, cd: 10 },
  "Dio": { name: "THE WORLD", eff: "stun", n: 1.4, r: 50, cd: 14 },
  "Giorno": { name: "GOLD EXPERIENCE", eff: "heal", n: 0.1, r: 0, cd: 12 },
  "Josuke": { name: "CRAZY DIAMOND", eff: "heal", n: 0.12, r: 0, cd: 13 },
  "Jolyne": { name: "STONE FREE", eff: "pull", n: 0, r: 90, cd: 9 },
  "Joseph Joestar": { name: "HAMON", eff: "stun", n: 0.9, r: 40, cd: 9 },
  "Edward": { name: "TRANSMUTE", eff: "shield", n: 1.4, r: 0, cd: 11 },
  "Alphonse": { name: "GATE BARRIER", eff: "shield", n: 1.6, r: 0, cd: 12 },
  "Roy Mustang": { name: "FLAME ALCHEMY", eff: "blast", n: 9, r: 60, cd: 9 },
  "Scar": { name: "SACRED SPIRIT", eff: "blast", n: 9, r: 44, cd: 9 },
  "Gon": { name: "JAJANKEN", eff: "blast", n: 10, r: 44, cd: 8 },
  "Killua": { name: "LIGHTNING", eff: "stun", n: 0.8, r: 40, cd: 7 },
  "Kurapika": { name: "CHAIN JAIL", eff: "pull", n: 0, r: 100, cd: 10 },
  "Hisoka": { name: "BUNGEE GUM", eff: "pull", n: 0, r: 110, cd: 9 },
  "Meruem": { name: "ROYAL DEMAND", eff: "stun", n: 1.3, r: 60, cd: 12 },
  "Denji": { name: "CHAINSAW", eff: "blast", n: 11, r: 42, cd: 8 },
  "Makima": { name: "CONTROL", eff: "stun", n: 1.0, r: 70, cd: 10 },
  "Power": { name: "BLOOD WEAPON", eff: "heal", n: 0.11, r: 0, cd: 11 },
  "Aki": { name: "DEVIL SUMMON", eff: "guard", n: 3, r: 0, cd: 10 },
  "Natsu": { name: "FIRE DRAGON ROAR", eff: "blast", n: 11, r: 60, cd: 9 },
  "Lucy": { name: "GATE OF THE LION", eff: "blast", n: 9, r: 48, cd: 9 },
  "Gray": { name: "ICE MAKE LANCE", eff: "pull", n: 0, r: 80, cd: 9 },
  "Asta": { name: "ANTI-MAGIC", eff: "shield", n: 1.3, r: 0, cd: 10 },
  "Yuno": { name: "WIND WALL", eff: "shield", n: 1.8, r: 0, cd: 12 },
  "Rei Ayanami": { name: "AT FIELD", eff: "shield", n: 2.2, r: 0, cd: 13 },
  "Asuka": { name: "PROGRESSIVE KNIFE", eff: "blast", n: 10, r: 44, cd: 9 },
  "Shinji": { name: "EVA SYNC", eff: "heal", n: 0.1, r: 0, cd: 14 },
  "Spike Spiegel": { name: "JEET KUNE DO", eff: "blast", n: 10, r: 44, cd: 8 },
  "Faye Valentine": { name: "HIGH SPEED", eff: "stun", n: 1.0, r: 50, cd: 8 },
  "L": { name: "DEDUCTION", eff: "stun", n: 0.8, r: 40, cd: 9 },
  "Mob": { name: "PSYCHIC WAVE", eff: "blast", n: 9, r: 56, cd: 9 },
  "Reigen": { name: "EXORCISM", eff: "stun", n: 0.9, r: 50, cd: 9 },
  "Lelouch": { name: "GEASS", eff: "stun", n: 1.2, r: 60, cd: 13 },
  "C.C.": { name: "CODE", eff: "shield", n: 2.0, r: 0, cd: 13 },
  "Suzaku": { name: "SLASH HARKEN", eff: "blast", n: 10, r: 50, cd: 9 },
  "Yusuke": { name: "SPIRIT GUN", eff: "blast", n: 11, r: 60, cd: 9 },
  "Hiei": { name: "DARK FLAME", eff: "blast", n: 10, r: 50, cd: 9 },
  "Kurama": { name: "ROSE WHIP", eff: "pull", n: 0, r: 90, cd: 8 },
  "Inuyasha": { name: "WIND SCAR", eff: "blast", n: 11, r: 60, cd: 10 },
  "Kagome": { name: "SACRED ARROW", eff: "blast", n: 10, r: 66, cd: 10 },
  "Sesshomaru": { name: "TOKIJIN", eff: "blast", n: 12, r: 56, cd: 12 },
  "Kenshin": { name: "HIRYU", eff: "blast", n: 10, r: 46, cd: 9 },
  "Gintoki": { name: "ZENRYOKU", eff: "stun", n: 1.0, r: 44, cd: 8 },
  "Artoria": { name: "EXCALIBUR", eff: "blast", n: 13, r: 60, cd: 13 },
  "Gilgamesh": { name: "GATE OF BABYLON", eff: "blast", n: 10, r: 70, cd: 11 },
  "Emiya": { name: "UNLIMITED BLADE", eff: "blast", n: 10, r: 60, cd: 11 },
  "Rem": { name: "FLAIL", eff: "stun", n: 1.0, r: 46, cd: 9 },
  "Emilia": { name: "FROZEN", eff: "ki", n: 26, r: 0, cd: 9 },
  "Subaru": { name: "RESPAWN", eff: "heal", n: 0.15, r: 0, cd: 16 },
  "Megumin": { name: "EXPLOSION", eff: "blast", n: 14, r: 80, cd: 14 },
  "Aqua": { name: "HEAL", eff: "heal", n: 0.14, r: 0, cd: 10 },
  "Darkness": { name: "CRUSADER GUARD", eff: "guard", n: 3.5, r: 0, cd: 11 },
  "Kazuma": { name: "STEAL", eff: "ki", n: 35, r: 0, cd: 10 },
  "Rimuru": { name: "PREDATOR", eff: "pull", n: 0, r: 80, cd: 9 },
  "Anos Voldigoad": { name: "DEMON KING", eff: "stun", n: 1.3, r: 50, cd: 12 },
  "Ainz Ooal Gown": { name: "DEATH", eff: "stun", n: 1.1, r: 60, cd: 12 },
  "Alucard": { name: "BLOOD BULLET", eff: "blast", n: 9, r: 50, cd: 9 },
  "Kaneki": { name: "KAGUNE", eff: "blast", n: 10, r: 46, cd: 8 },
  "Sung Jinwoo": { name: "ARISE", eff: "guard", n: 3.5, r: 0, cd: 12 },
  "Frieren": { name: "BARRIER", eff: "shield", n: 1.6, r: 0, cd: 11 },
  "Fern": { name: "ZOLTRAAK", eff: "blast", n: 12, r: 60, cd: 11 },
  "Stark": { name: "RAPID FIST", eff: "blast", n: 9, r: 44, cd: 8 },
  "Loid Forger": { name: "MIND GAME", eff: "stun", n: 0.9, r: 40, cd: 8 },
  "Yor Forger": { name: "THORN PRINCESS", eff: "blast", n: 12, r: 44, cd: 10 },
  "Sailor Moon": { name: "MOON TIARA", eff: "blast", n: 11, r: 60, cd: 9 },
  "Hinata Shoyo": { name: "QUICK SET", eff: "pull", n: 0, r: 90, cd: 8 },
  "Momo": { name: "PSYCHO SHOCK", eff: "stun", n: 1.0, r: 50, cd: 9 },
  "Okarun": { name: "TURBO GRANNY", eff: "blast", n: 10, r: 46, cd: 9 },
  "Hina": { name: "BULLET", eff: "blast", n: 9, r: 40, cd: 8 },
  "Lynn May": { name: "KAPPA BOUNCE", eff: "pull", n: 0, r: 80, cd: 8 },
  "Chocola": { name: "CHEESE SHIELD", eff: "shield", n: 1.2, r: 0, cd: 9 },
  "Vanilla": { name: "VANILLA CHARM", eff: "heal", n: 0.1, r: 0, cd: 11 },
  "Azuki": { name: "CAT PUNCH", eff: "blast", n: 9, r: 44, cd: 8 },
  "Maple": { name: "MAPLE GLARE", eff: "stun", n: 0.9, r: 44, cd: 9 },
  "Cinnamon": { name: "CINNAMON GUARD", eff: "guard", n: 2.5, r: 0, cd: 10 },
  "Coconut": { name: "COCO FLOOR", eff: "pull", n: 0, r: 70, cd: 9 },
  "Aya Kurogane": { name: "GRAVE PUNCH", eff: "blast", n: 10, r: 44, cd: 9 },
  "Mara Voss": { name: "SHADOW PULSE", eff: "stun", n: 1.0, r: 50, cd: 9 },
  "Rika Vale": { name: "WIRE SNARE", eff: "pull", n: 0, r: 90, cd: 10 },
  "Imani Reed": { name: "MIRAGE", eff: "shield", n: 1.4, r: 0, cd: 10 },
  "Whis": { name: "TEMPORAL RESET", eff: "stun", n: 1.2, r: 60, cd: 12 },
  "Poppy Bell": { name: "BELL RING", eff: "stun", n: 0.8, r: 44, cd: 8 },
  "Reina Wren": { name: "FEATHER STORM", eff: "blast", n: 9, r: 50, cd: 9 },
  "Mina Quill": { name: "QUILL SLASH", eff: "blast", n: 10, r: 44, cd: 9 },
  "Iris Rowan": { name: "STAR SHIELD", eff: "shield", n: 1.6, r: 0, cd: 11 },
  "Bakugo": { name: "EXPLOSION", eff: "blast", n: 11, r: 46, cd: 9 },
  "Shigaraki": { name: "DECAY TOUCH", eff: "stun", n: 1.0, r: 44, cd: 9 },
  "Erza": { name: "ADAMANTINE", eff: "guard", n: 3, r: 0, cd: 11 },
  "Light Yagami": { name: "DEATH NOTE", eff: "stun", n: 1.0, r: 60, cd: 14 },
  "Kafka Hibino": { name: "KAIJU ARMOUR", eff: "guard", n: 3, r: 0, cd: 10 },
  "Yoruichi Shihouin": { name: "SHUNPO", eff: "warp", n: 0, r: 0, cd: 9 },
  "Mugen": { name: "BREAKDANCE", eff: "blast", n: 10, r: 50, cd: 9 },
  "Vash the Stampede": { name: "COIN TOSS", eff: "shield", n: 1.2, r: 0, cd: 10 },
  "Nanami Kento": { name: "RATIO", eff: "blast", n: 12, r: 44, cd: 9 },
  "Ryuko Matoi": { name: "SENKETSU BLOODLUST", eff: "drain", n: 0, r: 0, cd: 12 },
  "Anya Forger": { name: "MIND READ", eff: "shield", n: 1.0, r: 0, cd: 9 },
  "Kamina": { name: "DRILL SPIRIT", eff: "buff", n: 0, r: 0, cd: 10 },
  "Guts": { name: "DRAGON SLAYER", eff: "blast", n: 12, r: 44, cd: 10 },
  "Shinichi Izumi": { name: "BLADE ARM", eff: "blast", n: 9, r: 70, cd: 8 },
  "Tohru": { name: "DRAGON BREATH", eff: "stun", n: 1.0, r: 60, cd: 10 },
  "Tsunade": { name: "HEALING PALM", eff: "heal", n: 0.2, r: 0, cd: 13 },
  "Senku Ishigami": { name: "FLASH BOMB", eff: "stun", n: 0.9, r: 80, cd: 10 },
  "Mahito": { name: "SOUL DISTORTION", eff: "pull", n: 0, r: 100, cd: 9 },
  "Shiro": { name: "GAMBLE", eff: "ki", n: 40, r: 0, cd: 10 },
  "Wolfwood": { name: "CROSS CANNON", eff: "blast", n: 9, r: 70, cd: 10 },
  "Hijikata Toshizo": { name: "SMOKE SCREEN", eff: "stun", n: 1.0, r: 40, cd: 9 },
  "Ryuk": { name: "APPLE GIFT", eff: "ki", n: 35, r: 0, cd: 9 },
  "Raphtalia": { name: "TANUKI DASH", eff: "pull", n: 0, r: 110, cd: 8 },
  "Mikoto Misaka": { name: "RAILGUN", eff: "blast", n: 13, r: 90, cd: 13 },
};
/** Characters whose ultimate is a fast punch flurry (no keyframe sheet needed). */
const FLURRY = new Set(["kafka-hibino","yoruichi-shihouin","mugen","vash-the-stampede","nanami-kento","ryuko-matoi","anya-forger","kamina","guts","shinichi-izumi","tohru","tsunade","senku","mahito","shiro","wolfwood","hijikata-toshizo","ryuk","raphtalia","mikoto-misaka"]);
export interface Traits { gim: string | null; /** the fast punch ultimate (fight.ts drawFlurry) */ flurry: boolean; /** the character's own E move (kitE), or null */ kit: Kit | null; /** a lore mechanic of the character's own */ lore: string | null; /** a passive of the fighter's own (fight.ts pasTick / strikeIn) */ pas: string | null; quick: number; dmg: number; hpMul: number; bars: number; deathForm: Char | null; revive: [number, number, string] | null; gun: Gun | null; snipe: Snipe | null }

export function traits(ch: Char): Traits {
  const q = QUICK[ch.slug ?? ""] ?? 1, w = WEAK[ch.name] ?? [1, 1];
  const df = DEATH_FORM[ch.name], target = df && df !== ch.slug ? formBySlug(df) : null;
  // never a "death form" that is a step back from the form they are in
  const ahead = target && ch.id !== undefined && (target.id ?? 0) > ch.id ? target : null;
  // more bars for tougher fighters: 4 to 6. Speedsters are glass, so 4.
  const bars = q > 1 ? 4 : ch.hp >= 107 ? 6 : ch.hp >= 100 ? 5 : 4;
  const lore = LORE[ch.name] ?? null;
  return { flurry: FLURRY.has(ch.slug ?? ""), gim: GIM[ch.name] ?? null, kit: GIM[ch.name] ? null : (KITS[ch.name] ?? null), lore, pas: GIM[ch.name] || lore ? null : (PAS[ch.name] ?? ARCH_PAS[ch.arch] ?? null), quick: q, dmg: w[0] / Math.sqrt(q) * (q > 1 ? .85 : 1), hpMul: w[1], bars, deathForm: ahead, revive: REVIVE[ch.name] ?? null, gun: GUNS[ch.name] ?? null, snipe: SNIPES[ch.name] ?? null };
}

/** Layer colours from the last bar up: red last, then orange, yellow, green, blue, violet. */
export const BAR_COLS: [string, string][] = [["#ff4d6d", "#ff9fb0"], ["#ff9f43", "#ffd0a0"], ["#f4d03f", "#fff0a0"], ["#58d68d", "#a9f5c4"], ["#4aa8ff", "#9fd6ff"], ["#b46bff", "#dcb8ff"]];
