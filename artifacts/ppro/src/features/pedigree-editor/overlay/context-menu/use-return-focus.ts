import { useEffect } from "react";
import type { MenuRefs } from "./types";
import { getEnabledMenuItems } from "@/features/pedigree-editor/overlay/context-menu-keyboard";

/**
 * On open, remember what had focus and move focus to the first enabled item.
 * When the menu is removed (by Escape, an outside click, or choosing an item), give
 * focus back. Skip this if the user already moved focus to something else.
 */
export function useReturnFocus({ menuRef, returnFocusRef }: MenuRefs) {
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && !menu.contains(active)) returnFocusRef.current = active;
    getEnabledMenuItems(menu)[0]?.focus({ preventScroll: true });
    return () => {
      const current = document.activeElement;
      if (!current || current === document.body) returnFocusRef.current?.focus({ preventScroll: true });
    };
  }, [menuRef, returnFocusRef]);
}
