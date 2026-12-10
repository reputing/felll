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

export interface Traits { gim: string | null; quick: number; dmg: number; hpMul: number; bars: number; deathForm: Char | null; revive: [number, number, string] | null; gun: Gun | null; snipe: Snipe | null }

export function traits(ch: Char): Traits {
  const q = QUICK[ch.slug ?? ""] ?? 1, w = WEAK[ch.name] ?? [1, 1];
  const df = DEATH_FORM[ch.name], target = df && df !== ch.slug ? formBySlug(df) : null;
  // never a "death form" that is a step back from the form they are in
  const ahead = target && ch.id !== undefined && (target.id ?? 0) > ch.id ? target : null;
  // more bars for tougher fighters: 4 to 6. Speedsters are glass, so 4.
  const bars = q > 1 ? 4 : ch.hp >= 107 ? 6 : ch.hp >= 100 ? 5 : 4;
  return { gim: GIM[ch.name] ?? null, quick: q, dmg: w[0] / Math.sqrt(q) * (q > 1 ? .85 : 1), hpMul: w[1], bars, deathForm: ahead, revive: REVIVE[ch.name] ?? null, gun: GUNS[ch.name] ?? null, snipe: SNIPES[ch.name] ?? null };
}

/** Layer colours from the last bar up: red last, then orange, yellow, green, blue, violet. */
export const BAR_COLS: [string, string][] = [["#ff4d6d", "#ff9fb0"], ["#ff9f43", "#ffd0a0"], ["#f4d03f", "#fff0a0"], ["#58d68d", "#a9f5c4"], ["#4aa8ff", "#9fd6ff"], ["#b46bff", "#dcb8ff"]];
