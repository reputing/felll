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
  zenitsuthunderbreathing: 1.8, shinobuinsectbreathing: 1.8, killua: 1.6, levi: 1.7,
};

/** Fighters who are weak on purpose: [damage, life]. Subaru can still sting a little. */
const WEAK: Record<string, [number, number]> = { Subaru: [.6, .7], Reigen: [.7, .85], Kazuma: [.8, .9] };

export interface Traits { quick: number; dmg: number; hpMul: number; bars: number; deathForm: Char | null; revive: [number, number, string] | null }

export function traits(ch: Char): Traits {
  const q = QUICK[ch.slug ?? ""] ?? 1, w = WEAK[ch.name] ?? [1, 1];
  const df = DEATH_FORM[ch.name], target = df && df !== ch.slug ? formBySlug(df) : null;
  // never a "death form" that is a step back from the form they are in
  const ahead = target && ch.id !== undefined && (target.id ?? 0) > ch.id ? target : null;
  // more bars for tougher fighters: 4 to 6. Speedsters are glass, so 4.
  const bars = q > 1 ? 4 : ch.hp >= 107 ? 6 : ch.hp >= 100 ? 5 : 4;
  return { quick: q, dmg: w[0] / Math.sqrt(q) * (q > 1 ? .85 : 1), hpMul: w[1], bars, deathForm: ahead, revive: REVIVE[ch.name] ?? null };
}

/** Layer colours from the last bar up: red last, then orange, yellow, green, blue, violet. */
export const BAR_COLS: [string, string][] = [["#ff4d6d", "#ff9fb0"], ["#ff9f43", "#ffd0a0"], ["#f4d03f", "#fff0a0"], ["#58d68d", "#a9f5c4"], ["#4aa8ff", "#9fd6ff"], ["#b46bff", "#dcb8ff"]];
