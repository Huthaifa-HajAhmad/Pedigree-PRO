import { SHORTCUTS } from "./help-data";

export type TesterKeyEvent = { key: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean };
export type ShortcutRow = { key: string; desc: string };

/**
 * What one key press does in the tester box:
 * - "reset": Escape clears the box.
 * - "held": only modifier keys are down, so no shortcut is looked up yet.
 * - "key": a full combination such as "Ctrl+Z".
 */
export type TesterStep =
  | { kind: "reset" }
  | { kind: "held"; combo: string }
  | { kind: "key"; combo: string };

const MODIFIER_KEYS = new Set(["Control", "Alt", "Shift"]);
const KEY_NAMES = new Map([["Delete", "Del"], [" ", "Space"]]);

export function testerStepFor(e: TesterKeyEvent): TesterStep {
  const modifiers: string[] = [];
  if (e.ctrlKey) modifiers.push("Ctrl");
  if (e.altKey) modifiers.push("Alt");
  if (e.shiftKey) modifiers.push("Shift");

  if (MODIFIER_KEYS.has(e.key)) return { kind: "held", combo: modifiers.join("+") };
  if (e.key === "Escape") return { kind: "reset" };

  const name = KEY_NAMES.get(e.key) ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return { kind: "key", combo: [...modifiers, name].join("+") };
}

/** The first shortcut row whose key matches the combination, ignoring letter case. */
export function findShortcut(combo: string): ShortcutRow | null {
  const wanted = combo.toLowerCase();
  return SHORTCUTS.flatMap((sec) => sec.rows).find((row) => row.key.toLowerCase() === wanted) ?? null;
}
