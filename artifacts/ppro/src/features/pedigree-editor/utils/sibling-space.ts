import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { ROW_TOLERANCE } from "@/lib/layout-engine";

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

/**
 * X for a new sibling of `source`: one slot past the source's couple unit on its
 * row. Inserting at `source.x + NODE_GAP` landed on a right-hand partner, so the
 * partner was shoved aside and the new sibling then had to jump past them,
 * leaving an empty slot in the sibship.
 */
export function siblingInsertX(canvas: CanvasData, source: PedigreeNode): number {
  let right = source.x;
  for (const e of canvas.edges) {
    if (!COUPLE_TYPES.has(e.type)) continue;
    const partnerId = e.sourceId === source.id ? e.targetId : e.targetId === source.id ? e.sourceId : null;
    if (!partnerId) continue;
    const partner = canvas.nodes.find((n) => n.id === partnerId);
    if (partner && Math.abs(partner.y - source.y) < ROW_TOLERANCE) right = Math.max(right, partner.x);
  }
  return right + NODE_GAP;
}

/**
 * Opens `space` at `x` for new siblings of `sourceId`. Like `makeSpaceAtX`, but
 * the source's own descendants, and the partners they married, stay put: they hang
 * under the source's couple, not beside the new sibling. Shifting only the ones
 * past `x` split sibships of grandchildren and pulled married-in spouses away from
 * their partners (couples must stay rigid).
 */
export function makeSiblingSpace(canvas: CanvasData, sourceId: string, x: number, space: number): PedigreeNode[] {
  const childrenOf = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();
  const push = (map: Map<string, string[]>, key: string, value: string) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };
  for (const e of canvas.edges) {
    if (e.type === "parent-child") push(childrenOf, e.sourceId, e.targetId);
    else if (COUPLE_TYPES.has(e.type)) {
      push(partnersOf, e.sourceId, e.targetId);
      push(partnersOf, e.targetId, e.sourceId);
    }
  }
  const keep = new Set<string>();
  const queue = [sourceId];
  while (queue.length > 0) {
    for (const kid of childrenOf.get(queue.pop()!) ?? []) {
      if (keep.has(kid)) continue;
      keep.add(kid);
      queue.push(kid);
      for (const spouse of partnersOf.get(kid) ?? []) if (spouse !== sourceId) keep.add(spouse);
    }
  }
  return canvas.nodes.map((n) => (keep.has(n.id) || n.x < x - 0.05 ? n : { ...n, x: n.x + space }));
}
