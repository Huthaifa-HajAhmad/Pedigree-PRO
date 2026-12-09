import { fireEvent, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { usePedigreeKeyboard, type UsePedigreeKeyboardParams } from "@/hooks/use-pedigree-keyboard";

export type ViewBox = { x: number; y: number; zoom: number };
export type LinkMode = "couple" | "parent-child" | "consanguinity" | null;

// Returns true when the shortcut called preventDefault on the event.
export function pressKey(init: KeyboardEventInit, target: Element | Window | Document = window): boolean {
  return !fireEvent.keyDown(target, init);
}

export function renderKeyboard(params: UsePedigreeKeyboardParams) {
  return renderHook(() => usePedigreeKeyboard(params));
}

// Applies the updater the hook passed to setViewBox to a given view.
export function viewAfter(params: UsePedigreeKeyboardParams, view: ViewBox): ViewBox {
  const update = vi.mocked(params.setViewBox).mock.lastCall?.[0];
  if (typeof update !== "function") throw new Error("setViewBox was not called with an updater");
  return update(view);
}

// Applies the updater the hook passed to setLinkMode to a given link mode.
export function linkModeAfter(params: UsePedigreeKeyboardParams, prev: LinkMode): LinkMode {
  const update = vi.mocked(params.setLinkMode).mock.lastCall?.[0];
  if (typeof update !== "function") throw new Error("setLinkMode was not called with an updater");
  return update(prev);
}
