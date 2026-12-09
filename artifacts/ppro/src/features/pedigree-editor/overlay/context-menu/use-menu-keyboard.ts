import { useEffect, useRef } from "react";
import { handleFlyoutKey } from "./flyout-keys";
import type { MenuRefs } from "./types";
import type { FlyoutHover } from "./use-flyout-hover";
import { getEnabledMenuItems, getNextMenuItem } from "@/features/pedigree-editor/overlay/context-menu-keyboard";

type KeyContext = { refs: MenuRefs; hover: FlyoutHover; onClose: () => void };

/** Right arrow on the "Set Type" or "Add Relatives" button opens its flyout. */
function openFlyoutWithArrow(e: KeyboardEvent, { refs, hover }: KeyContext) {
  if (document.activeElement === refs.typeButtonRef.current) { e.preventDefault(); hover.setExpandType(true); }
  else if (document.activeElement === refs.addButtonRef.current) { e.preventDefault(); hover.setExpandAdd(true); }
}

/** Escape closes an open flyout first, then the menu, and gives focus back to the element that had it. */
function handleEscape(e: KeyboardEvent, { refs, hover, onClose }: KeyContext) {
  e.preventDefault();
  if (hover.expandTypeRef.current) { hover.setExpandType(false); return; }
  if (hover.expandAddRef.current) { hover.setExpandAdd(false); return; }
  refs.returnFocusRef.current?.focus({ preventScroll: true });
  onClose();
}

/** Keys pressed while an open flyout has focus are handled first. */
function handleKeyDown(e: KeyboardEvent, menu: HTMLElement, ctx: KeyContext) {
  const { refs, hover } = ctx;
  const closeType = () => { hover.setExpandType(false); refs.typeButtonRef.current?.focus(); };
  const closeAdd = () => { hover.setExpandAdd(false); refs.addButtonRef.current?.focus(); };
  if (hover.expandTypeRef.current && handleFlyoutKey(e, refs.typeFlyoutRef.current, closeType)) return;
  if (hover.expandAddRef.current && handleFlyoutKey(e, refs.addFlyoutRef.current, closeAdd)) return;

  // Main menu keyboard navigation (arrows, Home/End, Tab trap)
  const target = getNextMenuItem(getEnabledMenuItems(menu), document.activeElement, e.key, e.shiftKey);
  if (target) {
    e.preventDefault();
    target.focus();
  } else if (e.key === "ArrowRight") {
    openFlyoutWithArrow(e, ctx);
  } else if (e.key === "Escape") {
    handleEscape(e, ctx);
  }
}

/**
 * Keyboard handling for the menu and its two flyouts, and closing the menu when the window resizes.
 * The latest values are kept in a ref and read when a key is pressed, so the listeners are attached only once.
 */
export function useMenuKeyboard(refs: MenuRefs, hover: FlyoutHover, onClose: () => void) {
  const latest = useRef<KeyContext>({ refs, hover, onClose });
  latest.current = { refs, hover, onClose };

  useEffect(() => {
    const menu = refs.menuRef.current;
    if (!menu) return;
    const onKeyDown = (e: KeyboardEvent) => handleKeyDown(e, menu, latest.current);
    const onResize = () => {
      const { hover: h, onClose: close } = latest.current;
      h.clearHoverTimers();
      h.setExpandType(false);
      h.setExpandAdd(false);
      close();
    };
    menu.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      menu.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      latest.current.hover.clearHoverTimers();
    };
  }, [refs.menuRef]);
}
