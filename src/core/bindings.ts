/**
 * Which key or mouse button does what. Codes are `KeyboardEvent.code` or `Mouse0`…`Mouse4`; an
 * action may have several. Changed in Settings → Controls and remembered in localStorage.
 */
export const BINDABLE = [
  ["forward", "Move forward"],
  ["back", "Move back"],
  ["left", "Move left"],
  ["right", "Move right"],
  ["attack", "Attack (hold: charged)"],
  ["block", "Guard (hold)"],
  ["parry", "Parry tap"],
  ["dodge", "Dash / sprint"],
  ["jump", "Jump"],
  ["lock", "Lock on"],
  ["heal", "Drink"],
  ["ability1", "Ability 1"],
  ["ability2", "Ability 2"],
  ["ability3", "Ability 3"],
] as const;

export type Bindable = (typeof BINDABLE)[number][0];

const DEFAULTS: Record<Bindable, string[]> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  attack: ["Mouse0", "KeyJ"],
  block: ["Mouse2", "KeyK", "KeyL"],
  parry: ["KeyF"],
  dodge: ["ShiftLeft", "ShiftRight"],
  jump: ["Space"],
  lock: ["KeyQ", "Tab", "Mouse1"],
  heal: ["KeyR"],
  ability1: ["Digit1", "Numpad1"],
  ability2: ["Digit2", "Numpad2"],
  ability3: ["Digit3", "Numpad3"],
};

/** Kept for the game and the browser: menu, settings, mute, and Ctrl / Meta (Ctrl+W closes the tab). */
const RESERVED = /^(Escape|KeyM|KeyO|Control(Left|Right)|Meta(Left|Right)|OS(Left|Right)|F\d+)$/;

const KEY = "ten-winters.binds";
const copy = () => structuredClone(DEFAULTS);

function load(): Record<Bindable, string[]> {
  const out = copy();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    // Stored values are untrusted: known actions with lists of usable codes only.
    for (const [a] of BINDABLE) {
      const v = raw[a];
      if (Array.isArray(v) && v.every((c) => typeof c === "string" && !RESERVED.test(c))) out[a] = v as string[];
    }
  } catch {
    /* storage blocked or unreadable: defaults */
  }
  return out;
}

export let binds = load();

const listeners: (() => void)[] = [];
/** Run `fn` now and after every change, so on-screen key names follow the player's mapping. */
export function onBindsChange(fn: () => void): void {
  listeners.push(fn);
  fn();
}

function save(): void {
  for (const fn of listeners) fn();
  try {
    localStorage.setItem(KEY, JSON.stringify(binds));
  } catch {
    /* applies for this visit */
  }
}

export const actionFor = (code: string): Bindable | null => BINDABLE.find(([a]) => binds[a].includes(code))?.[0] ?? null;

/** Give `action` this one key; whoever had it loses it, and takes the old keys if left with none. */
export function rebind(action: Bindable, code: string): boolean {
  if (RESERVED.test(code)) return false;
  const old = binds[action];
  binds[action] = [code];
  for (const [a] of BINDABLE) {
    if (a === action || !binds[a].includes(code)) continue;
    binds[a] = binds[a].filter((c) => c !== code);
    if (!binds[a].length) binds[a] = old.filter((c) => c !== code);
  }
  save();
  return true;
}

export function resetBinds(): void {
  binds = copy();
  save();
}

const NAMES: Record<string, string> = { Mouse0: "Left click", Mouse1: "Middle click", Mouse2: "Right click", Mouse3: "Mouse back", Mouse4: "Mouse forward", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };

export const codeName = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ").replace(/(.+)(Left|Right)$/, "$2 $1");

const SHORT: Record<string, string> = { Mouse0: "LMB", Mouse1: "MMB", Mouse2: "RMB", ShiftLeft: "Shift", ShiftRight: "Shift", Tab: "Tab" };
export const shortName = (code: string): string => SHORT[code] ?? codeName(code);

/** The first `n` distinct keys of an action, for on-screen hints. */
export const keyLabel = (a: Bindable, n = 2): string => [...new Set(binds[a].map(shortName))].slice(0, n).join(" · ") || "—";

/** Fill `{block}`-style placeholders in a hint with the player's keys. */
export const withKeys = (text: string): string => text.replace(/\{(\w+)\}/g, (all, a) => (a in binds ? keyLabel(a as Bindable, 1) : all));
