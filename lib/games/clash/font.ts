// A 5x7 bitmap font drawn pixel by pixel, so every letter on screen is on the same pixel grid as the art.
const G: Record<string, string[]> = {
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"], B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  C: [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"], D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"], F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ####", "#    ", "#    ", "#  ##", "#   #", "#   #", " ####"], H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"], J: ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
  K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"], L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"], N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "], P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  Q: [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"], R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "], T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "], V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  W: ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"], X: ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "], Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  "0": [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "], "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"], "3": ["#### ", "    #", "    #", " ### ", "    #", "    #", "#### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "], "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
  "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "], "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "], "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
  ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "], ",": ["     ", "     ", "     ", "     ", " ##  ", " ##  ", " #   "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "], "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
  ":": ["     ", "  #  ", "     ", "     ", "     ", "  #  ", "     "], "-": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
  "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "], "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
  "'": ["  #  ", "  #  ", " #   ", "     ", "     ", "     ", "     "], "%": ["##  #", "## # ", "  #  ", " #   ", "# ## ", "#  ##", "     "],
  "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "], ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
  "<": ["   # ", "  #  ", " #   ", "#    ", " #   ", "  #  ", "   # "], ">": [" #   ", "  #  ", "   # ", "    #", "   # ", "  #  ", " #   "],
  "*": ["     ", " # # ", "  #  ", "#####", "  #  ", " # # ", "     "], "=": ["     ", "     ", "#####", "     ", "#####", "     ", "     "],
  "&": [" ##  ", "#  # ", " ##  ", " ## #", "#  ##", "#  # ", " ## #"], "^": ["  #  ", " ### ", "#####", "     ", "     ", "     ", "     "],
  "~": ["     ", " ##  ", "#  # ", "  ## ", "     ", "     ", "     "], " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
  "#": [" # # ", "#####", " # # ", " # # ", "#####", " # # ", "     "], "@": [" ### ", "#   #", "# ###", "# # #", "# ## ", "#    ", " ####"],
};
G[";"] = ["     ", "  #  ", "     ", "     ", "  #  ", "  #  ", " #   "]; G["["] = [" ### ", " #   ", " #   ", " #   ", " #   ", " #   ", " ### "]; G["]"] = [" ### ", "   # ", "   # ", "   # ", "   # ", "   # ", " ### "];
G["\\"] = ["#    ", "#    ", " #   ", "  #  ", "   # ", "    #", "    #"]; G["_"] = ["     ", "     ", "     ", "     ", "     ", "     ", "#####"]; G["`"] = [" #   ", "  #  ", "     ", "     ", "     ", "     ", "     "]; G["\""] = [" # # ", " # # ", "     ", "     ", "     ", "     ", "     "];
// a tiny heart, used instead of a glyph for "love"
G["$"] = [" # # ", "#####", "#####", "#####", " ### ", "  #  ", "     "];

const cache = new Map<string, HTMLCanvasElement>();
function glyph(ch: string, color: string): HTMLCanvasElement {
  const key = ch + color;
  let c = cache.get(key);
  if (c) return c;
  const rows = G[ch] || G["?"];
  c = document.createElement("canvas"); c.width = 5; c.height = 7;
  const g = c.getContext("2d")!; g.fillStyle = color;
  rows.forEach((r, y) => { for (let x = 0; x < 5; x++) if (r[x] === "#") g.fillRect(x, y, 1, 1); });
  cache.set(key, c);
  return c;
}

export const textW = (s: string, scale = 1) => (s.length * 6 - 1) * scale;

const strs = new Map<string, HTMLCanvasElement>();
/** The whole string drawn once into its own small canvas (glyphs, shadow and all), so each later draw is one drawImage instead of one per letter. */
function rendered(s: string, color: string, scale: number, shadow: string | null): HTMLCanvasElement {
  const key = s + "\u0001" + color + "\u0001" + scale + "\u0001" + (shadow ?? "");
  let c = strs.get(key);
  if (c) return c;
  // changing numbers (damage, timers) would grow this forever: start over past a few hundred strings, the common ones refill at once
  if (strs.size > 600) strs.clear();
  const up = s.toUpperCase(), pad = shadow ? scale : 0;
  c = document.createElement("canvas"); c.width = Math.max(1, up.length * 6 * scale + pad); c.height = 7 * scale + pad;
  const g = c.getContext("2d")!; g.imageSmoothingEnabled = false;
  for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
    const col = pass === 0 ? shadow! : color, off = pass === 0 ? scale : 0;
    for (let i = 0; i < up.length; i++) g.drawImage(glyph(up[i], col), 0, 0, 5, 7, i * 6 * scale + off, off, 5 * scale, 7 * scale);
  }
  strs.set(key, c);
  return c;
}

/** Draws `s` with its top-left at x,y (integer pixels). */
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, color = "#fff", scale = 1, shadow: string | null = null) {
  if (!s) return;
  g.drawImage(rendered(s, color, scale, shadow), Math.round(x), Math.round(y));
}
export function textC(g: CanvasRenderingContext2D, s: string, cx: number, y: number, color = "#fff", scale = 1, shadow: string | null = null) {
  text(g, s, Math.round(cx - textW(s, scale) / 2), y, color, scale, shadow);
}
