const ITEM_SELECTOR = '[role="menuitem"]:not([aria-disabled="true"])';
const CLOSE_KEYS = new Set(["Escape", "ArrowLeft", "Tab"]);

/** The item index an arrow, Home or End key moves to, or null for other keys. */
function focusTargetFor(key: string, idx: number, count: number): number | null {
  switch (key) {
    case "ArrowDown": return Math.min(idx + 1, count - 1);
    case "ArrowUp": return Math.max(idx - 1, 0);
    case "Home": return 0;
    case "End": return count - 1;
    default: return null;
  }
}

/**
 * Keys pressed while a flyout is open: arrows and Home/End move between its items,
 * Escape, Left arrow and Tab close it. Returns true when the key was used.
 */
export function handleFlyoutKey(e: KeyboardEvent, flyout: HTMLElement | null, close: () => void): boolean {
  if (!flyout || !flyout.contains(document.activeElement as Node)) return false;
  const items = Array.from(flyout.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
  if (items.length === 0) return false;
  if (CLOSE_KEYS.has(e.key)) {
    e.preventDefault();
    close();
    return true;
  }
  const idx = items.indexOf(document.activeElement as HTMLElement);
  const target = focusTargetFor(e.key, idx, items.length);
  if (target === null) return false;
  e.preventDefault();
  items[target]?.focus();
  return true;
}
