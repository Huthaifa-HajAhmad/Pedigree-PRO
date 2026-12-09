import type { RefObject } from "react";
import type { FlyoutHover } from "./use-flyout-hover";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type ContextMenuProps = {
  ctxNode: PedigreeNode;
  canvasEdges: PedigreeEdge[];
  canvasNodes: PedigreeNode[];
  position: { x: number; y: number };
  onClose: () => void;
  onSetNodeType: (nodeId: string, type: PedigreeNode["type"]) => void;
  onToggleNodeProp: (nodeId: string, prop: "affected" | "carrier" | "deceased" | "proband" | "stillbirth") => void;
  onAddContextNode: (relationship: "child" | "sibling" | "partner" | "parents") => void;
  onDeleteSelected: () => void;
  onSetLinkMode: (mode: "couple" | "parent-child" | "consanguinity", sourceId: string) => void;
  onOpenColorPicker: (nodeId: string) => void;
  selectedIds?: Set<string>;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAlignSelected?: (axis: "x" | "y") => void;
};

export type FlyoutPos = { top: number; left: number };

/** The DOM elements the menu measures or moves focus between. */
export type MenuRefs = {
  menuRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  typeButtonRef: RefObject<HTMLButtonElement | null>;
  addButtonRef: RefObject<HTMLButtonElement | null>;
  typeFlyoutRef: RefObject<HTMLDivElement | null>;
  addFlyoutRef: RefObject<HTMLDivElement | null>;
  // The element that had focus before the menu opened; Escape gives focus back to it.
  returnFocusRef: RefObject<HTMLElement | null>;
};

/** Everything the menu's parts need from the controller hooks. */
export type MenuUi = {
  refs: MenuRefs;
  hover: FlyoutHover;
  pos: { x: number; y: number };
  typeFlyoutPos: FlyoutPos | null;
  addFlyoutPos: FlyoutPos | null;
};

/** Values worked out from the node and its links, read by the menu's parts. */
export type MenuFacts = {
  isMultiSelect: boolean;
  isMale: boolean;
  isPregnancy: boolean;
  isSab: boolean;
  isUnknown: boolean;
  isEndpoint: boolean;
  hasPartner: boolean;
  hasParents: boolean;
  hasChildren: boolean;
  otherProband: PedigreeNode | undefined;
  contextSummary: string;
};
