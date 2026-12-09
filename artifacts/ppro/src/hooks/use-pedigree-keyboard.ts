import { useEffect, useRef } from "react";
import {
  isPreviewBlocked,
  isPreviewPassthrough,
  runShortcut,
  type ShortcutEnv,
  type UsePedigreeKeyboardParams,
} from "@/hooks/pedigree-keyboard-shortcuts";

export type { UsePedigreeKeyboardParams } from "@/hooks/pedigree-keyboard-shortcuts";

// Matches any open modal dialog. Radix dialogs set role="dialog" and data-state="open";
// the feature tour sets role="dialog" and aria-modal="true". Non-modal menus and popovers do not match.
const OPEN_MODAL_SELECTOR = '[role="dialog"][data-state="open"], [role="dialog"][aria-modal="true"], [role="alertdialog"]';
const TEXT_FIELD_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

// True when the key was pressed in a text field, so canvas shortcuts must not run.
function isTypingInField(e: KeyboardEvent): boolean {
  const target = e.target as Element;
  if (TEXT_FIELD_TAGS.has(target.tagName)) return true;
  const active = document.activeElement;
  return (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement ||
    ((active as HTMLElement | null)?.isContentEditable ?? false)
  );
}

export function usePedigreeKeyboard(params: UsePedigreeKeyboardParams) {
  const kbRef = useRef(params);
  kbRef.current = params;

  useEffect(() => {
    let searchFocusTimer: ReturnType<typeof setTimeout> | null = null;
    const cancelSearchFocus = () => {
      if (searchFocusTimer !== null) {
        clearTimeout(searchFocusTimer);
        searchFocusTimer = null;
      }
    };
    const env: ShortcutEnv = {
      scheduleSearchFocus: (k) => {
        cancelSearchFocus();
        searchFocusTimer = setTimeout(() => k.searchInputRef.current?.focus(), 30);
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInField(e) || document.querySelector(OPEN_MODAL_SELECTOR)) return;
      const k = kbRef.current;
      if (k.isPreviewMode && !isPreviewPassthrough(e)) {
        if (isPreviewBlocked(e)) e.preventDefault();
        return;
      }
      runShortcut(e, k, env);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        kbRef.current.spaceHeldRef.current = false;
        kbRef.current.setSpaceHeld(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      cancelSearchFocus();
    };
  }, []);
}
