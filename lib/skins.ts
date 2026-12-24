// The skins are flavours of the same cake (their colours live in app/globals.css). The ids stay what they were, so saved choices keep.
export const SKINS = [
  { id: "midnight", label: "Cherry cocoa", swatch: ["#190f14", "#c23a68"] },
  { id: "cupcake", label: "Vanilla", swatch: ["#fdf0e7", "#ee6a9e"] },
  { id: "matcha", label: "Matcha", swatch: ["#eef4e4", "#4b8247"] },
  { id: "lilac", label: "Blueberry", swatch: ["#f3f0fc", "#7c5bd1"] },
] as const;
export type Skin = (typeof SKINS)[number]["id"];
export const isSkin = (s: unknown): s is Skin => SKINS.some((k) => k.id === s);
export const DEFAULT_SKIN: Skin = "midnight";
