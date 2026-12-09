import { useState, type KeyboardEvent } from "react";
import { findShortcut, testerStepFor, type ShortcutRow } from "./shortcut-tester";

/** Keeps the "Shortcut Tester" box state. `onMatched` runs when a key matches a shortcut. */
export function useShortcutTester(onMatched: () => void) {
  const [testKey, setTestKey] = useState("");
  const [matchedAction, setMatchedAction] = useState<ShortcutRow | null>(null);

  const clear = () => {
    setTestKey("");
    setMatchedAction(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const step = testerStepFor(e);
    if (step.kind === "reset") {
      clear();
      return;
    }
    setTestKey(step.combo);
    if (step.kind === "held") return;

    const found = findShortcut(step.combo);
    setMatchedAction(found);
    if (found) onMatched();
  };

  return { testKey, matchedAction, clear, handleKeyDown };
}
