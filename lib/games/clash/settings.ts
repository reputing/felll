// Settings and key bindings, saved in the browser.
export type Action = "left" | "right" | "up" | "down" | "punch" | "kick" | "blast" | "special" | "ult" | "form" | "dodge" | "tag";
export const ACTIONS: Action[] = ["left", "right", "up", "down", "punch", "kick", "blast", "special", "ult", "form", "dodge", "tag"];
export const ACTION_LABEL: Record<Action, string> = { left: "Left", right: "Right", up: "Jump", down: "Block", punch: "Punch", kick: "Kick", blast: "Blast", special: "Special", ult: "Ultimate", form: "Transform", dodge: "Dodge / blink", tag: "Tag partner" };
export type Binds = Record<Action, string>;

export const DEFAULT_BINDS: [Binds, Binds] = [
  { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", punch: "KeyF", kick: "KeyG", blast: "KeyH", special: "KeyR", ult: "KeyT", form: "KeyE", dodge: "ShiftLeft", tag: "KeyQ" },
  { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", punch: "Comma", kick: "Period", blast: "Slash", special: "Semicolon", ult: "Quote", form: "KeyL", dodge: "ShiftRight", tag: "Enter" },
];
export interface Settings { master: number; music: number; sfx: number; time: number; rounds: number; difficulty: number; shake: boolean; hints: boolean; binds: [Binds, Binds] }
export const DEFAULT_SETTINGS: Settings = { master: 7, music: 6, sfx: 8, time: 60, rounds: 2, difficulty: 1, shake: true, hints: true, binds: DEFAULT_BINDS };

const KEY = "cupcake.clash.settings.v1";
export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw === "object") return { ...DEFAULT_SETTINGS, ...raw, binds: [{ ...DEFAULT_BINDS[0], ...(raw.binds?.[0] || {}) }, { ...DEFAULT_BINDS[1], ...(raw.binds?.[1] || {}) }] };
  } catch { /* first visit or blocked storage */ }
  return { ...DEFAULT_SETTINGS, binds: [{ ...DEFAULT_BINDS[0] }, { ...DEFAULT_BINDS[1] }] };
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const NAMES: Record<string, string> = { ArrowLeft: "LEFT", ArrowRight: "RIGHT", ArrowUp: "UP", ArrowDown: "DOWN", Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", Space: "SPACE", ShiftLeft: "LSHIFT", ShiftRight: "RSHIFT", ControlLeft: "LCTRL", ControlRight: "RCTRL", Enter: "ENTER", Backslash: "\\", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`", NumpadEnter: "N-ENTER" };
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "N" + code.slice(6).toUpperCase();
  return code.toUpperCase();
}
