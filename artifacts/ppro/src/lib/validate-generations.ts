import { isCoupleEdge } from "./validate-helpers";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Walks the queue, giving partners the same generation and children one more. Returns the new queue position. */
function spreadGenerations(
  queue: string[],
  start: number,
  genOf: Map<string, number>,
  couplesOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>,
): number {
  let head = start;
  while (head < queue.length) {
    const entry = queue[head];
    if (!entry) break;
    head++;
    const currGen = genOf.get(entry) ?? 0;

    // Spouses
    for (const partnerId of couplesOf.get(entry) ?? []) {
      if (!genOf.has(partnerId)) {
        genOf.set(partnerId, currGen);
        queue.push(partnerId);
      }
    }
    // Children
    for (const childId of childrenOf.get(entry) ?? []) {
      if (!genOf.has(childId)) {
        genOf.set(childId, currGen + 1);
        queue.push(childId);
      }
    }
  }
  return head;
}

interface RelationMaps {
  parentsOf: Map<string, string[]>;
  childrenOf: Map<string, string[]>;
  couplesOf: Map<string, string[]>;
}

/** Lists of parents, children and partners for each person. Only links between existing people are used. */
function buildRelationMaps(nodes: PedigreeNode[], edges: PedigreeEdge[]): RelationMaps {
  const maps: RelationMaps = { parentsOf: new Map(), childrenOf: new Map(), couplesOf: new Map() };
  for (const n of nodes) {
    maps.parentsOf.set(n.id, []);
    maps.childrenOf.set(n.id, []);
    maps.couplesOf.set(n.id, []);
  }
  for (const e of edges) {
    if (!maps.parentsOf.has(e.sourceId) || !maps.parentsOf.has(e.targetId)) continue;
    if (e.type === "parent-child") {
      maps.parentsOf.get(e.targetId)!.push(e.sourceId);
      maps.childrenOf.get(e.sourceId)!.push(e.targetId);
    } else if (isCoupleEdge(e)) {
      maps.couplesOf.get(e.sourceId)!.push(e.targetId);
      maps.couplesOf.get(e.targetId)!.push(e.sourceId);
    }
  }
  return maps;
}

/** Generation number for each person. Founders (no parents) are generation 0. */
export function getGenLevels(nodes: PedigreeNode[], edges: PedigreeEdge[]): Map<string, number> {
  const { parentsOf, childrenOf, couplesOf } = buildRelationMaps(nodes, edges);

  const genOf = new Map<string, number>();
  const queue: string[] = [];
  for (const n of nodes) {
    if (parentsOf.get(n.id)!.length === 0) {
      genOf.set(n.id, 0);
      queue.push(n.id);
    }
  }
  let head = spreadGenerations(queue, 0, genOf, couplesOf, childrenOf);

  // People not reached yet are in loops or in separate groups. Start each group at generation 0.
  for (const n of nodes) {
    if (!genOf.has(n.id)) {
      genOf.set(n.id, 0);
      queue.push(n.id);
      head = spreadGenerations(queue, head, genOf, couplesOf, childrenOf);
    }
  }

  return genOf;
}
