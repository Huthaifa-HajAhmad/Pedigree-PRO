import { useEffect, useState } from "react";
import type { FlyoutPos, MenuRefs } from "./types";
import type { FlyoutHover } from "./use-flyout-hover";

const FLYOUT_WIDTH = 180;
const ITEM_SELECTOR = '[role="menuitem"]:not([aria-disabled="true"])';

/**
 * Places each flyout beside its button when it opens, flipping to the left near the right edge.
 * Then moves focus to the flyout's first enabled item once it is on screen.
 */
export function useFlyoutPositions(hover: FlyoutHover, refs: MenuRefs) {
  const { expandType, expandAdd } = hover;
  const { typeButtonRef, addButtonRef, typeFlyoutRef, addFlyoutRef } = refs;
  const [typeFlyoutPos, setTypeFlyoutPos] = useState<FlyoutPos | null>(null);
  const [addFlyoutPos, setAddFlyoutPos] = useState<FlyoutPos | null>(null);

  useEffect(() => {
    if (expandType && typeButtonRef.current) {
      const rect = typeButtonRef.current.getBoundingClientRect();
      const goesOffRight = rect.right + 4 + FLYOUT_WIDTH > window.innerWidth;
      setTypeFlyoutPos({ top: rect.top, left: goesOffRight ? Math.max(8, rect.left - FLYOUT_WIDTH - 4) : rect.right + 4 });
    }
  }, [expandType, typeButtonRef]);

  useEffect(() => {
    if (expandAdd && addButtonRef.current) {
      const rect = addButtonRef.current.getBoundingClientRect();
      const goesOffRight = rect.right + 4 + FLYOUT_WIDTH > window.innerWidth;
      setAddFlyoutPos({ top: rect.top, left: goesOffRight ? Math.max(8, rect.left - FLYOUT_WIDTH - 4) : rect.right + 4 });
    }
  }, [expandAdd, addButtonRef]);

  // Focus first flyout item once it is on screen. The flyout renders only after its
  // position is measured, so this also waits for that position.
  useEffect(() => {
    if (!expandType) return;
    const first = typeFlyoutRef.current?.querySelector<HTMLElement>(ITEM_SELECTOR);
    first?.focus({ preventScroll: true });
  }, [expandType, typeFlyoutPos, typeFlyoutRef]);

  useEffect(() => {
    if (!expandAdd) return;
    const first = addFlyoutRef.current?.querySelector<HTMLElement>(ITEM_SELECTOR);
    first?.focus({ preventScroll: true });
  }, [expandAdd, addFlyoutPos, addFlyoutRef]);

  return { typeFlyoutPos, addFlyoutPos };
}
