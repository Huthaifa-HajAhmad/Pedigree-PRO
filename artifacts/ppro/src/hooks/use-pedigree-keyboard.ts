import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface UsePedigreeKeyboardParams {
  deleteSelected: () => void;
  deleteAnnotation: ((aid: string) => void) | null;
  selectedAnnotationId: string | null;
  addNode: (type: PedigreeNode["type"]) => void;
  addContextNode: (rel: "child" | "partner" | "sibling" | "parents") => void;
  undo: () => void;
  redo: () => void;
  navigateArrow: (dir: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight") => void;
  showSearch: boolean;
  fitToScreen: () => void;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  setShowSearch: Dispatch<SetStateAction<boolean>>;
  setSearchQuery: Dispatch<SetStateAction<string>>;
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>;
  setLinkMode: Dispatch<SetStateAction<"couple" | "parent-child" | "consanguinity" | null>>;
  setLinkSource: Dispatch<SetStateAction<string | null>>;
  setSelectedAnnotationId: Dispatch<SetStateAction<string | null>>;
  setViewBox: Dispatch<SetStateAction<{ x: number; y: number; zoom: number }>>;
  spaceHeldRef: React.MutableRefObject<boolean>;
  setSpaceHeld: Dispatch<SetStateAction<boolean>>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  twinSelectMode: boolean;
  setTwinSelectMode: Dispatch<SetStateAction<boolean>>;
  clearTwinCandidates: () => void;
  updateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  selectedNode: PedigreeNode | null;
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  createCoupleAndChild: (idA: string, idB: string) => void;
  createCoupleEdge: (idA: string, idB: string) => void;
  createConsanguinityEdge: (idA: string, idB: string) => void;
  W: number;
  H: number;
  isPreviewMode?: boolean;
  familyPanelOpen?: boolean;
  copySelectedNodes?: () => void;
  pasteNodes?: () => void;
}

const INTERACTIVE_CONTROL =
  'button, a[href], summary, [role="button"], [role="tab"], [role="checkbox"], [role="switch"]';

/**
 * True when focus sits on an interactive control that the user reached by
 * keyboard. Mouse-focused buttons (e.g. a ribbon tool just clicked) return false
 * so Space keeps panning the canvas for pointer users.
 */
function isKeyboardFocusedControl(el: Element | null): boolean {
  if (!el?.closest?.(INTERACTIVE_CONTROL)) return false;
  try {
    return el.matches(":focus-visible");
  } catch {
    return false;
  }
}

export function usePedigreeKeyboard(params: UsePedigreeKeyboardParams) {
  const kbRef = useRef(params);
  kbRef.current = params;

  const searchFocusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanupSearchFocusTimeout = () => {
    if (searchFocusTimeoutRef.current !== null) {
      clearTimeout(searchFocusTimeoutRef.current);
      searchFocusTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as Element | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        return;
      }
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement ||
        (document.activeElement as HTMLElement)?.isContentEditable
      )
        return;
      // On a closed dropdown, typed letters jump to a matching option. Keep them there.
      if (document.activeElement?.getAttribute("role") === "combobox") return;
      // Do not steal keystrokes when focus is inside an open dialog, menu, popover, or tablist
      // (ignore overlays already playing a Radix exit transition with data-state="closed").
      // IMPORTANT: Inspect the overlay container itself, never activeEl, because idle Radix
      // triggers (Select, Popover, Tooltip) inside an open dialog carry data-state="closed".
      const activeEl = document.activeElement instanceof Element ? document.activeElement : target;
      const overlayContainer = activeEl?.closest(
        '[role="dialog"], [role="alertdialog"], [role="menu"], [role="tablist"], [data-radix-popper-content-wrapper]',
      );
      if (overlayContainer) {
        const isClosingOverlay =
          overlayContainer.getAttribute("data-state") === "closed" ||
          (overlayContainer.hasAttribute("data-radix-popper-content-wrapper") &&
            overlayContainer.firstElementChild?.getAttribute("data-state") === "closed");
        if (!isClosingOverlay) {
          return;
        }
      }
      const k = kbRef.current;

      if (k.isPreviewMode) {
        // Allow zoom, panning, Esc, search, navigation keys
        const allowedCode = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
        const isControlModifier = e.metaKey || e.ctrlKey;
        const isZoomOrFind = isControlModifier && ["=", "+", "-", "_", "0", "f"].includes(e.key);
        const isNumpad = e.code.startsWith("Numpad");
        if (
          e.key === "Escape" ||
          allowedCode.includes(e.key) ||
          allowedCode.includes(e.code) ||
          isZoomOrFind ||
          isNumpad
        ) {
          // let these pass through
        } else {
          // Block editing shortcuts
          if (
            [
              "Delete",
              "Backspace",
              "c",
              "C",
              "r",
              "R",
              "b",
              "B",
              "m",
              "M",
              "f",
              "F",
              "u",
              "U",
              "p",
              "P",
              "k",
              "K",
              "s",
              "S",
              "l",
              "L",
              "g",
              "G",
            ].includes(e.key) ||
            (isControlModifier && ["z", "y"].includes(e.key))
          ) {
            e.preventDefault();
          }
          return;
        }
      }

      const targetEl = target instanceof Element ? target : null;
      const isInFamilyPanel = Boolean(
        activeEl?.closest?.('[data-family-panel="true"]') || targetEl?.closest('[data-family-panel="true"]'),
      );

      if (e.metaKey || e.ctrlKey) {
        const keyLower = e.key.toLowerCase();
        if (keyLower === "z" && !e.shiftKey) {
          e.preventDefault();
          k.undo();
          return;
        }
        if ((keyLower === "z" && e.shiftKey) || keyLower === "y") {
          e.preventDefault();
          k.redo();
          return;
        }
        if (isInFamilyPanel) {
          return;
        }
        if (keyLower === "c") {
          e.preventDefault();
          k.copySelectedNodes?.();
          return;
        }
        if (keyLower === "v") {
          e.preventDefault();
          k.pasteNodes?.();
          return;
        }
        if (e.key === "=" || e.key === "+") {
          e.preventDefault();
          k.setViewBox((v) => ({ ...v, zoom: Math.max(0.25, v.zoom * 0.85) }));
          return;
        }
        if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          k.setViewBox((v) => ({ ...v, zoom: Math.min(4, v.zoom * 1.18) }));
          return;
        }
        if (e.key === "0") {
          e.preventDefault();
          k.fitToScreen();
          return;
        }
        if (keyLower === "f") {
          e.preventDefault();
          k.setShowSearch(true);
          cleanupSearchFocusTimeout();
          searchFocusTimeoutRef.current = setTimeout(() => k.searchInputRef.current?.focus(), 30);
          return;
        }
        return;
      }

      if (isInFamilyPanel) {
        return;
      }

      if (e.code === "Space") {
        // A keyboard-focused control (launchpad, ribbon) must activate on Space as
        // usual; only pan when focus is not a keyboard-focused interactive element.
        if (isKeyboardFocusedControl(activeEl)) return;
        e.preventDefault();
        k.spaceHeldRef.current = true;
        k.setSpaceHeld(true);
        return;
      }

      if (e.key === "Escape") {
        if (k.showSearch) {
          k.setShowSearch(false);
          k.setSearchQuery("");
          return;
        }
        if (k.twinSelectMode) {
          k.setTwinSelectMode(false);
          k.clearTwinCandidates();
          return;
        }
        k.setSelectedIds(new Set());
        k.setLinkMode(null);
        k.setLinkSource(null);
        k.setSelectedAnnotationId(null);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (k.selectedAnnotationId && k.deleteAnnotation) {
          k.deleteAnnotation(k.selectedAnnotationId);
        } else {
          k.deleteSelected();
        }
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        k.navigateArrow(e.key as "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight");
        return;
      }
      if (/^[0-9]$/.test(e.key) && !e.code.startsWith("Numpad") && k.selectedNode && !k.familyPanelOpen) {
        e.preventDefault();
        k.updateSelectedNode({ insideText: e.key });
        return;
      }
      // Numpad gestures
      if (e.code === "NumpadAdd" || (e.code === "Equal" && !e.shiftKey)) {
        e.preventDefault();
        k.setViewBox((v) => ({ ...v, zoom: Math.max(0.25, v.zoom * 0.85) }));
        return;
      }
      if (e.code === "NumpadSubtract" || e.code === "Minus") {
        e.preventDefault();
        k.setViewBox((v) => ({ ...v, zoom: Math.min(4, v.zoom * 1.18) }));
        return;
      }
      if (e.code === "NumpadMultiply") {
        e.preventDefault();
        k.setViewBox((v) => ({ ...v, zoom: Math.max(0.25, v.zoom * 0.6) }));
        return;
      }
      if (e.code === "NumpadDivide") {
        e.preventDefault();
        k.setViewBox((v) => ({ ...v, zoom: Math.min(4, v.zoom * 1.67) }));
        return;
      }
      if (e.code === "Numpad0" || e.code === "Numpad5") {
        e.preventDefault();
        k.fitToScreen();
        return;
      }
      if (e.code.startsWith("Numpad")) {
        e.preventDefault();
        k.setViewBox((v) => {
          const pan = k.W * v.zoom * 0.12;
          const dirs: Record<string, [number, number]> = {
            Numpad8: [0, -1],
            Numpad2: [0, 1],
            Numpad4: [-1, 0],
            Numpad6: [1, 0],
            Numpad7: [-1, -1],
            Numpad9: [1, -1],
            Numpad1: [-1, 1],
            Numpad3: [1, 1],
          };
          const d = dirs[e.code];
          if (!d) return v;
          return { ...v, x: v.x + d[0] * pan, y: v.y + d[1] * pan };
        });
        return;
      }
      if (e.altKey) return;
      if (k.familyPanelOpen) return;
      if (e.key === "l" || e.key === "L") {
        k.runAutoLayout(true, true);
        return;
      }
      if (e.key === "c" || e.key === "C") {
        if (k.selectedIds.size === 2) {
          const ids = [...k.selectedIds];
          const nA = k.canvasNodes.find((n) => n.id === ids[0]);
          const nB = k.canvasNodes.find((n) => n.id === ids[1]);
          if (
            nA &&
            nB &&
            ((nA.type === "male" && nB.type === "female") || (nA.type === "female" && nB.type === "male"))
          ) {
            const maleId = nA.type === "male" ? nA.id : nB.id;
            const femaleId = nA.type === "female" ? nA.id : nB.id;
            k.createCoupleAndChild(maleId, femaleId);
            return;
          }
        }
        k.addContextNode("child");
        return;
      }
      if (e.key === "r" || e.key === "R") {
        k.addContextNode("partner");
        return;
      }
      if (e.key === "b" || e.key === "B") {
        k.addContextNode("sibling");
        return;
      }
      if (e.key === "m" || e.key === "M") {
        if (k.selectedNode) {
          k.updateSelectedNode({ type: "male" });
          return;
        }
        k.addNode("male");
        return;
      }
      if (e.key === "f" || e.key === "F") {
        if (k.selectedNode) {
          k.updateSelectedNode({ type: "female" });
          return;
        }
        k.addNode("female");
        return;
      }
      if (e.key === "u" || e.key === "U") {
        if (k.selectedNode) {
          k.updateSelectedNode({ type: "unknown" });
          return;
        }
        k.addNode("unknown");
        return;
      }
      if (e.key === "p" || e.key === "P") {
        k.addNode("pregnancy");
        return;
      }
      if (e.key === "k" || e.key === "K") {
        if (k.selectedIds.size === 2) {
          const ids = [...k.selectedIds];
          k.createCoupleEdge(ids[0]!, ids[1]!);
          k.setSelectedIds(new Set());
        } else {
          k.setLinkMode((prev) => (prev === "couple" ? null : "couple"));
          k.setLinkSource(null);
        }
        return;
      }
      if (e.key === "g" || e.key === "G") {
        k.setLinkMode((prev) => (prev === "consanguinity" ? null : "consanguinity"));
        k.setLinkSource(null);
        return;
      }
      if (e.key === "s" || e.key === "S") {
        k.addNode("sab");
        return;
      }
    };

    const upHandler = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        kbRef.current.spaceHeldRef.current = false;
        kbRef.current.setSpaceHeld(false);
      }
    };

    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", upHandler);

    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", upHandler);
      cleanupSearchFocusTimeout();
    };
  }, []);
}
