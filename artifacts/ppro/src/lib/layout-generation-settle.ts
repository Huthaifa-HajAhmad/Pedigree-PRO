import type { EdgeSubset } from "./layout-shared";

/** Edge types that join two people as partners. Their two members always share a generation. */
const SPOUSE_EDGE_TYPES = new Set<string>(["couple", "consanguinity", "divorced", "separated"]);

/**
 * Repeats two rules until nothing changes, or until the iteration cap is reached:
 * spouses share the higher generation, and children sit at least one generation below their parents.
 */
export function settleEdgeGenerations(nodes: Array<{ id: string }>, edges: EdgeSubset[], genOf: Map<string, number>): void {
  let changed = true;
  let iterations = 0;
  const maxIterations = nodes.length * 2;
  while (changed && iterations < maxIterations) {
    const spousesChanged = alignSpouseGenerations(edges, genOf);
    const childrenChanged = pushChildrenBelowParents(edges, genOf);
    changed = spousesChanged || childrenChanged;
    iterations++;
  }
}

/** Moves both partners of each couple-type edge to the higher of their two generations. Returns true if anything moved. */
function alignSpouseGenerations(edges: EdgeSubset[], genOf: Map<string, number>): boolean {
  let changed = false;
  for (const e of edges) {
    if (!genOf.has(e.sourceId) || !genOf.has(e.targetId)) continue;
    if (SPOUSE_EDGE_TYPES.has(e.type)) {
      const genA = genOf.get(e.sourceId) ?? 0;
      const genB = genOf.get(e.targetId) ?? 0;
      if (genA !== genB) {
        const maxGen = Math.max(genA, genB);
        genOf.set(e.sourceId, maxGen);
        genOf.set(e.targetId, maxGen);
        changed = true;
      }
    }
  }
  return changed;
}

/** Moves each child on a parent-child edge to at least one generation below the parent. Returns true if anything moved. */
function pushChildrenBelowParents(edges: EdgeSubset[], genOf: Map<string, number>): boolean {
  let changed = false;
  for (const e of edges) {
    if (!genOf.has(e.sourceId) || !genOf.has(e.targetId)) continue;
    if (e.type === "parent-child") {
      const parentGen = genOf.get(e.sourceId) ?? 0;
      const childGen = genOf.get(e.targetId) ?? 0;
      if (childGen < parentGen + 1) {
        genOf.set(e.targetId, parentGen + 1);
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * Renumbers the generations to 0, 1, 2, ... in order. Empty rows between a child and a parent who is more than
 * one generation up are kept as rows, so the child still sits one row below its parent.
 */
export function compactGenerations(nodes: Array<{ id: string }>, parentsOf: Map<string, string[]>, genOf: Map<string, number>): void {
  const allGens = new Set(genOf.values());
  for (const n of nodes) {
    const parentIds = parentsOf.get(n.id) ?? [];
    const myGen = genOf.get(n.id);
    if (myGen === undefined) continue;
    for (const pId of parentIds) {
      const pGen = genOf.get(pId);
      if (pGen === undefined) continue;
      if (myGen > pGen + 1) {
        for (let g = pGen + 1; g < myGen; g++) {
          allGens.add(g);
        }
      }
    }
  }

  const sortedGensList = [...allGens].sort((a, b) => a - b);
  const remap = new Map(sortedGensList.map((g, i) => [g, i]));
  for (const [id, gen] of genOf) {
    genOf.set(id, remap.get(gen)!);
  }
}
