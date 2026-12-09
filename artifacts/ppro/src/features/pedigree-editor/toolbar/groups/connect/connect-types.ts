import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type LinkMode = "couple" | "parent-child" | "consanguinity" | null;

export interface ConnectActionsInput {
  linkMode: LinkMode;
  setLinkMode: (mode: LinkMode) => void;
  setLinkSource: (sourceId: string | null) => void;
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: { type: string; sourceId: string; targetId: string }[];
  createConsanguinityEdge: (sourceId: string, targetId: string) => void;
  createCoupleEdge: (sourceId: string, targetId: string) => void;
  twinSelectMode: boolean;
  twinCandidateIds: Set<string>;
  toggleTwinSelectMode: () => void;
  markAsTwins: (nodeIds: string[], twinType: "m" | "d") => void;
}
