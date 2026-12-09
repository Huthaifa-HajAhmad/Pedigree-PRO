import { buildAdjacency, buildNodeMap } from "./layout-shared";
import { evaluateCostAwareInversion } from "./layout-inversion";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";

/** A person who must not move: pinned, or excluded from this pass. */
function isFixed(node: LayoutNode, excludeIds?: Set<string>): boolean {
  return Boolean(node.pinned) || Boolean(excludeIds?.has(node.id));
}

function orderPair(
  edge: EdgeSubset,
  first: LayoutNode,
  second: LayoutNode,
  originalNodes: Map<string, LayoutNode>,
  adj: AdjacencyMaps,
  gap: number,
) {
  const [left, right] = first.type === "female" && second.type === "male"
    ? [second, first] : [first, second];
  const inverted = edge.inverted === undefined
    ? evaluateCostAwareInversion(left.id, right.id, originalNodes, adj.parentsOf, adj.childrenOf)
    : edge.inverted;
  const [expectedLeft, expectedRight] = inverted ? [right, left] : [left, right];
  if (expectedLeft.x > expectedRight.x) {
    const center = (expectedLeft.x + expectedRight.x) / 2;
    expectedLeft.x = center - gap / 2;
    expectedRight.x = center + gap / 2;
  }
}

/** Each person's spouses, taken from the relationship edges (parent-child edges are skipped). */
function spouseLists(relationships: EdgeSubset[]): Map<string, string[]> {
  const spouses = new Map<string, string[]>();
  for (const { sourceId, targetId } of relationships) {
    if (!spouses.has(sourceId)) spouses.set(sourceId, []);
    if (!spouses.has(targetId)) spouses.set(targetId, []);
    spouses.get(sourceId)!.push(targetId);
    spouses.get(targetId)!.push(sourceId);
  }
  return spouses;
}

/** Orders each couple whose two people have exactly one spouse each, so the left-right order matches the sex and parents. */
function orderSinglyMarriedCouples(relationships: EdgeSubset[], spouses: Map<string, string[]>,
  positioned: Map<string, LayoutNode>, originalNodes: Map<string, LayoutNode>, adj: AdjacencyMaps,
  nodeGap: number, excludeIds?: Set<string>): void {
  for (const edge of relationships) {
    if (spouses.get(edge.sourceId)!.length !== 1 || spouses.get(edge.targetId)!.length !== 1) continue;
    const first = positioned.get(edge.sourceId);
    const second = positioned.get(edge.targetId);
    if (first && second && !isFixed(first, excludeIds) && !isFixed(second, excludeIds)) {
      orderPair(edge, first, second, originalNodes, adj, nodeGap);
    }
  }
}

/** For a person with two spouses who sits outside the span of both, moves them to the middle. */
function placeRemarriedPersonInMiddle(person: LayoutNode, spouses: Map<string, string[]>,
  positioned: Map<string, LayoutNode>, excludeIds?: Set<string>): void {
  const partners = spouses.get(person.id);
  if (partners?.length !== 2 || isFixed(person, excludeIds)) return;
  const first = positioned.get(partners[0]!);
  const second = positioned.get(partners[1]!);
  if (!first || !second || isFixed(first, excludeIds) || isFixed(second, excludeIds)) return;
  if (person.x < Math.min(first.x, second.x) || person.x > Math.max(first.x, second.x)) {
    const middle = [person, first, second].sort((a, b) => a.x - b.x)[1]!;
    [person.x, middle.x] = [middle.x, person.x];
  }
}

export function swapCouplePartners<T extends LayoutNode>(
  nodes: T[], edges: EdgeSubset[], nodeGap = NODE_GAP, excludeIds?: Set<string>,
  adjacency?: AdjacencyMaps,
): T[] {
  const adj = adjacency ?? buildAdjacency(nodes, edges);
  const originalNodes = buildNodeMap(nodes);
  const result = nodes.map(node => ({ ...node }));
  const positioned = buildNodeMap(result);
  const relationships = edges.filter(edge => edge.type !== "parent-child");
  const spouses = spouseLists(relationships);

  orderSinglyMarriedCouples(relationships, spouses, positioned, originalNodes, adj, nodeGap, excludeIds);
  for (const person of result) {
    placeRemarriedPersonInMiddle(person, spouses, positioned, excludeIds);
  }
  return result;
}
