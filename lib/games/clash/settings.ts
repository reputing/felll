// Settings and key bindings, saved in the browser.
export type Action = "left" | "right" | "up" | "down" | "punch" | "kick" | "blast" | "special" | "ult" | "form" | "dodge" | "tag";
export const ACTIONS: Action[] = ["left", "right", "up", "down", "punch", "kick", "blast", "special", "ult", "form", "dodge", "tag"];
export const ACTION_LABEL: Record<Action, string> = { left: "Left", right: "Right", up: "Jump", down: "Block", punch: "Punch", kick: "Kick", blast: "Blast", special: "Special", ult: "Ultimate", form: "Transform", dodge: "Dodge / blink", tag: "Tag partner" };
export type Binds = Record<Action, string>;

export const DEFAULT_BINDS: Binds[] = [
  { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", punch: "KeyF", kick: "KeyG", blast: "KeyH", special: "KeyR", ult: "KeyT", form: "KeyE", dodge: "ShiftLeft", tag: "KeyQ" },
  { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", punch: "Comma", kick: "Period", blast: "Slash", special: "Semicolon", ult: "Quote", form: "KeyL", dodge: "ShiftRight", tag: "Enter" },
  // player 3 lives on the number pad (rebindable for keyboards without one)
  { left: "Numpad4", right: "Numpad6", up: "Numpad8", down: "Numpad5", punch: "Numpad1", kick: "Numpad2", blast: "Numpad3", special: "Numpad7", ult: "Numpad9", form: "NumpadAdd", dodge: "Numpad0", tag: "NumpadEnter" },
];
export interface Settings { master: number; music: number; sfx: number; time: number; rounds: number; difficulty: number; shake: boolean; hints: boolean; binds: Binds[] }
export const DEFAULT_SETTINGS: Settings = { master: 7, music: 6, sfx: 8, time: 60, rounds: 2, difficulty: 1, shake: true, hints: true, binds: DEFAULT_BINDS };

const KEY = "cupcake.clash.settings.v1";
export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw === "object") return { ...DEFAULT_SETTINGS, ...raw, binds: DEFAULT_BINDS.map((d, i) => ({ ...d, ...(raw.binds?.[i] || {}) })) };
  } catch { /* first visit or blocked storage */ }
  return { ...DEFAULT_SETTINGS, binds: DEFAULT_BINDS.map((d) => ({ ...d })) };
}
/** Called after every save, so the page can copy the settings to the member's account (components/games/clash-client.tsx). */
let onSaved: ((json: string) => void) | null = null;
export function watchSettings(fn: ((json: string) => void) | null) { onSaved = fn; }
/** Settings that came from the member's account replace this browser's copy before the game starts. */
export function adoptSettings(raw: unknown) { try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* ignore */ } }
export function localSettingsJson(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function saveSettings(s: Settings) { try { const j = JSON.stringify(s); localStorage.setItem(KEY, j); onSaved?.(j); } catch { /* ignore */ } }

const NAMES: Record<string, string> = { ArrowLeft: "LEFT", ArrowRight: "RIGHT", ArrowUp: "UP", ArrowDown: "DOWN", Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", Space: "SPACE", ShiftLeft: "LSHIFT", ShiftRight: "RSHIFT", ControlLeft: "LCTRL", ControlRight: "RCTRL", Enter: "ENTER", Backslash: "\\", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`", NumpadEnter: "N-ENTER", NumpadAdd: "N+", NumpadSubtract: "N-" };
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "N" + code.slice(6).toUpperCase();
  return code.toUpperCase();
}
