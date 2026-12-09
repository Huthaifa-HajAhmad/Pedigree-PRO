import { useRef } from "react";
import type { MenuRefs, MenuUi } from "./types";
import { useFlyoutHover } from "./use-flyout-hover";
import { useFlyoutPositions } from "./use-flyout-positions";
import { useMenuKeyboard } from "./use-menu-keyboard";
import { useMenuPosition } from "./use-menu-position";
import { useReturnFocus } from "./use-return-focus";

/**
 * Sets up the menu's refs, flyout state, placement, focus and keyboard handling.
 * The hooks run in a fixed order, so the effects run in the same order every time.
 */
export function useMenuController({ position, onClose }: { position: { x: number; y: number }; onClose: () => void }): MenuUi {
  const menuRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const typeButtonRef = useRef<HTMLButtonElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const typeFlyoutRef = useRef<HTMLDivElement>(null);
  const addFlyoutRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const refs: MenuRefs = { menuRef, contentRef, typeButtonRef, addButtonRef, typeFlyoutRef, addFlyoutRef, returnFocusRef };

  const hover = useFlyoutHover();
  const pos = useMenuPosition(position, refs);
  const { typeFlyoutPos, addFlyoutPos } = useFlyoutPositions(hover, refs);
  useReturnFocus(refs);
  useMenuKeyboard(refs, hover, onClose);

  return { refs, hover, pos, typeFlyoutPos, addFlyoutPos };
}
