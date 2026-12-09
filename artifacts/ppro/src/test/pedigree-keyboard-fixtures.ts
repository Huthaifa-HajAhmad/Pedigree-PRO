import { vi } from "vitest";
import type { UsePedigreeKeyboardParams } from "@/hooks/use-pedigree-keyboard";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export function makeKeyboardParams(): UsePedigreeKeyboardParams {
  return {
    deleteSelected: vi.fn(),
    deleteAnnotation: null,
    selectedAnnotationId: null,
    addNode: vi.fn(),
    addContextNode: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    navigateArrow: vi.fn(),
    showSearch: false,
    fitToScreen: vi.fn(),
    runAutoLayout: vi.fn(),
    setShowSearch: vi.fn(),
    setSearchQuery: vi.fn(),
    setSelectedIds: vi.fn(),
    setLinkMode: vi.fn(),
    setLinkSource: vi.fn(),
    setSelectedAnnotationId: vi.fn(),
    setViewBox: vi.fn(),
    spaceHeldRef: { current: false },
    setSpaceHeld: vi.fn(),
    searchInputRef: { current: null },
    twinSelectMode: false,
    setTwinSelectMode: vi.fn(),
    clearTwinCandidates: vi.fn(),
    updateSelectedNode: vi.fn(),
    selectedNode: null,
    selectedIds: new Set(),
    canvasNodes: [],
    createCoupleAndChild: vi.fn(),
    createCoupleEdge: vi.fn(),
    createConsanguinityEdge: vi.fn(),
    W: 1000,
    H: 800,
  };
}

export function makeNode(id: string, type: PedigreeNode["type"]): PedigreeNode {
  return { id, type, affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0 };
}
