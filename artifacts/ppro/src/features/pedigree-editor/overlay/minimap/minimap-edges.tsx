import type { ReactNode } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { buildCoupleEdges } from "./couple-edges";
import { buildFamilyEdges } from "./family-edges";

/** All relationship lines for the minimap: couple lines first, then the family lines. */
export function computeMinimapEdges(edges: PedigreeEdge[], nodeById: Map<string, PedigreeNode>): ReactNode[] {
  const couples = buildCoupleEdges(edges, nodeById);
  return [...couples.elements, ...buildFamilyEdges(edges, nodeById, couples.couplePairs)];
}
