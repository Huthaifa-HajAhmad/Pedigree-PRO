import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode, CanvasData } from "./types";
import { computeMaxLoopTrackOnRow } from "./loop-tracks";
import { computeSibshipGroupTrackAndMax } from "./sibship-group-track";
import { familyLabelBottom, MIN_BAR_CHILD_GAP, type FamilyMetrics } from "./family-context";

/** The parents of one family, and its children. */
export interface FamilyMembers {
  parentIds: string[];
  childIds: string[];
}

/** The config a family's offsets are worked out with: the label metrics plus the node size. */
export type OffsetMetrics = FamilyMetrics & { nodeSize: number };

/**
 * How far to push a family's children down so the bar and drop fit below the parents' labels.
 * Returns an empty map when the children already have room.
 */
export function computeFamilyChildYOffset(
  parentIds: string[],
  childIds: string[],
  nodes: PedigreeNode[],
  annotations: PedigreeAnnotation[],
  nodeSize: number,
  showAutoLabels: boolean,
  autoLabels?: Map<string, string>,
  parentOffsets?: Map<string, number>,
  edges?: PedigreeEdge[],
  config?: FamilyMetrics,
): Map<string, number> {
  const result = new Map<string, number>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const children = childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (children.length === 0) return result;

  const childTopY = Math.min(...children.map((c) => c.y)) - nodeSize / 2;
  const maxBottom = familyLabelBottom(parentIds, nodes, nodeMap, {
    annotations, nodeSize, showAutoLabels, autoLabels, parentOffsets, config,
  });

  const p1 = parentIds.length > 0 ? nodeMap.get(parentIds[0]!) : undefined;
  const rowY = p1 ? p1.y + (parentOffsets?.get(p1.id) ?? 0) : 0;
  const maxTrackIndex = edges ? computeMaxLoopTrackOnRow(rowY, edges, nodes, parentOffsets) : 0;
  const { track: sibTrack, maxTrack: maxSibTrack } = edges
    ? computeSibshipGroupTrackAndMax(parentIds, childIds, edges, nodes, parentOffsets)
    : { track: 0, maxTrack: 0 };

  const dropHeight = config?.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;
  const barY = Math.max(
    childTopY - dropHeight - sibTrack * 12,
    maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
  );
  const delta = Math.max(0, barY + dropHeight - childTopY);
  if (delta > 0) {
    for (const c of children) result.set(c.id, delta);
  }
  return result;
}

// Returns a new map with `updates` applied. The map passed in is not changed.
function withOffsets(offsets: Map<string, number>, updates: Map<string, number>): Map<string, number> {
  const next = new Map(offsets);
  for (const [id, offset] of updates) next.set(id, offset);
  return next;
}

// Lifts each person in a same-row couple so both partners share the lower of the two offsets.
// Works on a copy, so the map passed in is not changed.
function alignCoupleOffsets(couples: PedigreeEdge[], offsets: Map<string, number>): Map<string, number> {
  const aligned = new Map(offsets);
  for (let pass = 0; pass < 2; pass++) {
    for (const { sourceId, targetId } of couples) {
      const source = aligned.get(sourceId) ?? 0;
      const target = aligned.get(targetId) ?? 0;
      if (source < target) aligned.set(sourceId, target);
      if (target < source) aligned.set(targetId, source);
    }
  }
  return aligned;
}

/**
 * The vertical offset of every person the screen moves down, row by row from the top. `families`
 * depends only on the edges, so callers can cache it while people are dragged.
 */
export function computeFamilyOffsets(
  families: FamilyMembers[],
  data: Pick<CanvasData, "nodes" | "edges" | "annotations">,
  metrics: OffsetMetrics,
  showAutoLabels: boolean,
  autoLabels: Map<string, string>,
): Map<string, number> {
  const { nodes, edges, annotations } = data;
  let offsets = new Map<string, number>();
  if (families.length === 0) return offsets;

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const familiesByRow = new Map<number, FamilyMembers[]>();
  for (const family of families) {
    const y = nodeById.get(family.parentIds[0]!)?.y ?? 0;
    const row = familiesByRow.get(y);
    if (row) row.push(family);
    else familiesByRow.set(y, [family]);
  }
  const rowYs = [...familiesByRow.keys()].sort((a, b) => a - b);
  const sameRowCouples = edges.filter((edge) => {
    if (edge.type === "parent-child") return false;
    const source = nodeById.get(edge.sourceId);
    const target = nodeById.get(edge.targetId);
    return source && target && Math.abs(source.y - target.y) < 30;
  });
  for (const y of rowYs) {
    for (const family of familiesByRow.get(y)!) {
      const childOffsets = computeFamilyChildYOffset(
        family.parentIds, family.childIds, nodes, annotations, metrics.nodeSize,
        showAutoLabels, autoLabels, offsets, edges, metrics,
      );
      if (childOffsets.size > 0) offsets = withOffsets(offsets, childOffsets);
    }
    offsets = alignCoupleOffsets(sameRowCouples, offsets);
  }
  return offsets;
}
