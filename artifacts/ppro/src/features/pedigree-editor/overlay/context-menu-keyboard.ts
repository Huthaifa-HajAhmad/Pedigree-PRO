// Keyboard helpers for ContextMenu: which items can take focus, and where focus goes next.

const ENABLED_ITEM_SELECTOR = '[role="menuitem"]:not([aria-disabled="true"])';

/** Menu items a keyboard user can focus, in on-screen order. Items marked N/A are skipped. */
export function getEnabledMenuItems(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(ENABLED_ITEM_SELECTOR));
}

/**
 * Returns the item that should get focus after a navigation key,
 * or undefined when the key is not one this helper handles.
 * - Arrow Up/Down stop at the first and last item.
 * - Home/End jump to the first and last item.
 * - Tab and Shift+Tab wrap around, so focus stays inside the menu.
 */
export function getNextMenuItem(
  items: HTMLElement[],
  current: Element | null,
  key: string,
  shiftKey = false,
): HTMLElement | undefined {
  const index = items.findIndex((item) => item === current);
  const last = items.length - 1;
  switch (key) {
    case "ArrowDown": return items[Math.min(index + 1, last)];
    case "ArrowUp":   return items[Math.max(index - 1, 0)];
    case "Home":      return items[0];
    case "End":       return items[last];
    case "Tab":
      if (shiftKey) return items[index <= 0 ? last : index - 1];
      return items[index >= last ? 0 : index + 1];
    default:          return undefined;
  }
}
