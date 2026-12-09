import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The sex of a partner added next to this person. Unknown stays unknown. */
export function oppositeType(type: PedigreeNode["type"]): PedigreeNode["type"] {
  return type === "male" ? "female" : type === "female" ? "male" : "unknown";
}

/**
 * Where a new partner goes next to `node`: on the side a male or female
 * usually sits on, unless that side is already taken by an existing partner.
 * A person who already has a partner gets a wider gap.
 */
export function partnerInsertion(p: CanvasData, node: PedigreeNode, nodeGap: number): { insertX: number; gap: number } {
  let dir: 1 | -1 = node.type === "female" ? -1 : 1;
  const existingCouple = p.edges.find(e =>
    (e.type === "couple" || e.type === "consanguinity") && (e.sourceId === node.id || e.targetId === node.id),
  );
  if (existingCouple) {
    const partnerId = existingCouple.sourceId === node.id ? existingCouple.targetId : existingCouple.sourceId;
    const partnerNode = p.nodes.find(n => n.id === partnerId);
    if (partnerNode) {
      const partnerOnRight = partnerNode.x > node.x;
      const standardIsRight = dir > 0;
      if (partnerOnRight === standardIsRight) dir = dir > 0 ? -1 : 1;
    }
  }
  const gap = existingCouple ? Math.round(nodeGap * 1.5) : nodeGap;
  const insertX = dir > 0 ? node.x + gap : node.x;
  return { insertX, gap };
}
