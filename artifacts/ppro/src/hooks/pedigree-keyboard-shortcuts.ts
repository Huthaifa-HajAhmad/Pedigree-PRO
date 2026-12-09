import type { Dispatch, SetStateAction } from "react";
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
  copySelectedNodes?: () => void;
  pasteNodes?: () => void;
}

// Callbacks that need state owned by the hook, not by the params.
export interface ShortcutEnv {
  // Opens the search box, then focuses its input shortly after it renders.
  scheduleSearchFocus: (k: UsePedigreeKeyboardParams) => void;
}

type Params = UsePedigreeKeyboardParams;
type Shortcut = (k: Params) => void;
type ArrowKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

// A rule runs for the first key event it matches. Rules are checked in order.
interface Rule {
  match: (e: KeyboardEvent, k: Params) => boolean;
  run: (e: KeyboardEvent, k: Params, env: ShortcutEnv) => void;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

function zoomInBy(k: Params, factor: number) {
  k.setViewBox((v) => ({ ...v, zoom: Math.max(MIN_ZOOM, v.zoom * factor) }));
}

function zoomOutBy(k: Params, factor: number) {
  k.setViewBox((v) => ({ ...v, zoom: Math.min(MAX_ZOOM, v.zoom * factor) }));
}

// Number-pad keys and the direction each one pans, as [x, y] steps.
const PAN_DIRECTIONS = new Map<string, [number, number]>([
  ["Numpad8", [0, -1]],
  ["Numpad2", [0, 1]],
  ["Numpad4", [-1, 0]],
  ["Numpad6", [1, 0]],
  ["Numpad7", [-1, -1]],
  ["Numpad9", [1, -1]],
  ["Numpad1", [-1, 1]],
  ["Numpad3", [1, 1]],
]);

// Moves the view by 12% of the canvas width, scaled by the current zoom.
function panView(k: Params, code: string) {
  k.setViewBox((v) => {
    const pan = k.W * v.zoom * 0.12;
    const d = PAN_DIRECTIONS.get(code);
    if (!d) return v;
    return { ...v, x: v.x + d[0] * pan, y: v.y + d[1] * pan };
  });
}

// Keys identified by their physical code (number pad, = and -), so they work with any layout.
const CODE_ACTIONS = new Map<string, Shortcut>([
  ["NumpadAdd", (k) => zoomInBy(k, 0.85)],
  ["Equal", (k) => zoomInBy(k, 0.85)],
  ["NumpadSubtract", (k) => zoomOutBy(k, 1.18)],
  ["Minus", (k) => zoomOutBy(k, 1.18)],
  ["NumpadMultiply", (k) => zoomInBy(k, 0.6)],
  ["NumpadDivide", (k) => zoomOutBy(k, 1.67)],
  ["Numpad0", (k) => k.fitToScreen()],
  ["Numpad5", (k) => k.fitToScreen()],
]);

function addChildOrCouple(k: Params) {
  if (k.selectedIds.size === 2) {
    const ids = [...k.selectedIds];
    const nA = k.canvasNodes.find((n) => n.id === ids[0]);
    const nB = k.canvasNodes.find((n) => n.id === ids[1]);
    if (nA && nB && ((nA.type === "male" && nB.type === "female") || (nA.type === "female" && nB.type === "male"))) {
      const maleId = nA.type === "male" ? nA.id : nB.id;
      const femaleId = nA.type === "female" ? nA.id : nB.id;
      k.createCoupleAndChild(maleId, femaleId);
      return;
    }
  }
  k.addContextNode("child");
}

function coupleLink(k: Params) {
  if (k.selectedIds.size === 2) {
    const ids = [...k.selectedIds];
    k.createCoupleEdge(ids[0]!, ids[1]!);
    k.setSelectedIds(new Set());
  } else {
    k.setLinkMode((prev) => (prev === "couple" ? null : "couple"));
    k.setLinkSource(null);
  }
}

function consanguinityLink(k: Params) {
  k.setLinkMode((prev) => (prev === "consanguinity" ? null : "consanguinity"));
  k.setLinkSource(null);
}

// Changes the selected person's type, or adds a new person when nothing is selected.
function setOrAddPerson(type: "male" | "female" | "unknown"): Shortcut {
  return (k) => {
    if (k.selectedNode) k.updateSelectedNode({ type });
    else k.addNode(type);
  };
}

// Plain letter keys. Upper and lower case both work.
const LETTER_ACTIONS = new Map<string, Shortcut>(
  Object.entries({
    l: (k: Params) => k.runAutoLayout(true, true),
    r: (k: Params) => k.addContextNode("partner"),
    b: (k: Params) => k.addContextNode("sibling"),
    c: addChildOrCouple,
    m: setOrAddPerson("male"),
    f: setOrAddPerson("female"),
    u: setOrAddPerson("unknown"),
    p: (k: Params) => k.addNode("pregnancy"),
    k: coupleLink,
    g: consanguinityLink,
    s: (k: Params) => k.addNode("sab"),
  }).flatMap(([key, action]): [string, Shortcut][] => [
    [key, action],
    [key.toUpperCase(), action],
  ]),
);

// Ctrl or Cmd shortcuts, keyed by the lower-case key. Any other Ctrl or Cmd key does nothing.
const COMMAND_ACTIONS = new Map<string, (e: KeyboardEvent, k: Params, env: ShortcutEnv) => void>([
  ["c", (_e, k) => k.copySelectedNodes?.()],
  ["v", (_e, k) => k.pasteNodes?.()],
  ["z", (e, k) => (e.shiftKey ? k.redo() : k.undo())],
  ["y", (_e, k) => k.redo()],
  ["=", (_e, k) => zoomInBy(k, 0.85)],
  ["+", (_e, k) => zoomInBy(k, 0.85)],
  ["-", (_e, k) => zoomOutBy(k, 1.18)],
  ["_", (_e, k) => zoomOutBy(k, 1.18)],
  ["0", (_e, k) => k.fitToScreen()],
  [
    "f",
    (_e, k, env) => {
      k.setShowSearch(true);
      env.scheduleSearchFocus(k);
    },
  ],
]);

const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

// Keys that stay usable in preview mode. Anything else is ignored there.
const PREVIEW_PASSTHROUGH_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const PREVIEW_ZOOM_OR_FIND_KEYS = new Set(["=", "+", "-", "_", "0", "f"]);
// Keys that would edit the pedigree. In preview mode they are blocked, and their default action is stopped.
const PREVIEW_BLOCKED_KEYS = new Set([
  "Delete", "Backspace", "c", "C", "r", "R", "b", "B", "m", "M", "f", "F", "u", "U", "p", "P", "k", "K", "s", "S", "l", "L", "g", "G",
]);

export function isPreviewPassthrough(e: KeyboardEvent): boolean {
  if (e.key === "Escape" || e.code.startsWith("Numpad")) return true;
  if (PREVIEW_PASSTHROUGH_KEYS.has(e.key) || PREVIEW_PASSTHROUGH_KEYS.has(e.code)) return true;
  return (e.metaKey || e.ctrlKey) && PREVIEW_ZOOM_OR_FIND_KEYS.has(e.key);
}

export function isPreviewBlocked(e: KeyboardEvent): boolean {
  if (PREVIEW_BLOCKED_KEYS.has(e.key)) return true;
  return (e.metaKey || e.ctrlKey) && (e.key === "z" || e.key === "y");
}

function holdSpace(e: KeyboardEvent, k: Params) {
  e.preventDefault();
  k.spaceHeldRef.current = true;
  k.setSpaceHeld(true);
}

function runCommand(e: KeyboardEvent, k: Params, env: ShortcutEnv) {
  const action = COMMAND_ACTIONS.get(e.key.toLowerCase());
  if (!action) return;
  e.preventDefault();
  action(e, k, env);
}

function escape(_e: KeyboardEvent, k: Params) {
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
}

// Deletes the selected annotation if one is selected, otherwise the selected people.
function deleteSelection(e: KeyboardEvent, k: Params) {
  e.preventDefault();
  if (k.selectedAnnotationId && k.deleteAnnotation) k.deleteAnnotation(k.selectedAnnotationId);
  else k.deleteSelected();
}

function navigate(e: KeyboardEvent, k: Params) {
  e.preventDefault();
  k.navigateArrow(e.key as ArrowKey);
}

function setInsideText(e: KeyboardEvent, k: Params) {
  e.preventDefault();
  k.updateSelectedNode({ insideText: e.key });
}

function runCodeShortcut(e: KeyboardEvent, k: Params) {
  e.preventDefault();
  const action = CODE_ACTIONS.get(e.code);
  if (action) action(k);
  else panView(k, e.code);
}

function runLetter(e: KeyboardEvent, k: Params) {
  LETTER_ACTIONS.get(e.key)?.(k);
}

const isPlainDigit = (e: KeyboardEvent) => /^[0-9]$/.test(e.key) && !e.code.startsWith("Numpad");

// Number-pad keys, the = key without Shift, and the - key.
const isCodeShortcut = (e: KeyboardEvent) =>
  e.code.startsWith("Numpad") || (e.code === "Equal" && !e.shiftKey) || e.code === "Minus";

const RULES: Rule[] = [
  { match: (e) => e.code === "Space", run: holdSpace },
  { match: (e) => e.metaKey || e.ctrlKey, run: runCommand },
  { match: (e) => e.key === "Escape", run: escape },
  { match: (e) => e.key === "Delete" || e.key === "Backspace", run: deleteSelection },
  { match: (e) => ARROW_KEYS.has(e.key), run: navigate },
  { match: (e, k) => isPlainDigit(e) && k.selectedNode !== null, run: setInsideText },
  { match: isCodeShortcut, run: runCodeShortcut },
  // Letter keys are ignored while Alt is held.
  { match: (e) => !e.altKey && LETTER_ACTIONS.has(e.key), run: runLetter },
];

// Runs the first shortcut that matches the key press. Does nothing for other keys.
export function runShortcut(e: KeyboardEvent, k: Params, env: ShortcutEnv): void {
  const rule = RULES.find((r) => r.match(e, k));
  rule?.run(e, k, env);
}
