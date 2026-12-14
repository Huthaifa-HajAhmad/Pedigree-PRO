import type React from "react";
import { findMatchingShortcut, type ShortcutRow } from "./help-content";
import { Input } from "@/components/ui/input";

interface ShortcutTesterProps {
  testKey: string;
  matchedAction: ShortcutRow | null;
  onResult: (nextKey: string, nextMatch: ShortcutRow | null) => void;
  onClear: () => void;
}

export function ShortcutTester({ testKey, matchedAction, onResult, onClear }: ShortcutTesterProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Never trap Tab navigation inside the dialog.
    if (e.key === "Tab") {
      return;
    }

    // Clear active test state on first Escape; let a second Escape close the dialog.
    if (e.key === "Escape") {
      if (testKey) {
        e.preventDefault();
        e.stopPropagation();
        onClear();
      }
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const parts: string[] = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.metaKey) parts.push("Cmd");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");

    let key = e.key;
    if (key === "Control" || key === "Meta" || key === "Alt" || key === "Shift") {
      onResult(parts.join("+"), null);
      return;
    }

    if (key === "Delete") key = "Del";
    if (key === " ") key = "Space";
    if (key.length === 1) {
      key = key.toUpperCase();
    }

    parts.push(key);
    const shortcutStr = parts.join("+");
    const found = findMatchingShortcut(shortcutStr);
    onResult(shortcutStr, found);
  };

  return (
    <div className="rounded-lg border border-border bg-card p-3 space-y-2 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="help-shortcut-tester" className="text-xs font-medium text-foreground">
          Shortcut tester
        </label>
        {testKey && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
          >
            Clear
          </button>
        )}
      </div>
      <Input
        id="help-shortcut-tester"
        type="text"
        readOnly
        placeholder="Press a key combo…"
        value={testKey}
        onKeyDown={handleKeyDown}
        className="h-8 text-xs font-mono text-center bg-background border-border focus-visible:ring-2 focus-visible:ring-ring"
      />
      {matchedAction ? (
        <p className="text-[11px] text-center text-primary font-medium leading-snug">
          {matchedAction.desc} ({matchedAction.key})
        </p>
      ) : testKey ? (
        <p className="text-[11px] text-center text-muted-foreground leading-snug">
          No action mapped to &ldquo;{testKey}&rdquo;
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground leading-snug text-center">Try M, F, L, Del, or Ctrl+Z</p>
      )}
    </div>
  );
}
