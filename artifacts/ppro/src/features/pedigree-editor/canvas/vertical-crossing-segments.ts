import { connectorAdjacency } from "./connector-geometry-cache";
import { getIntermediateNodes } from "./intermediate-nodes";
import { computeAnnotationMaxBottom, computeLabelBelowHeight, type LabelDrawingConfig } from "./canvasUtils";
import { computeEdgeLoopTrack, computeMaxLoopTrackOnRow } from "./loop-tracks";
import { computeRelationDropY } from "./relation-drop";
import { computeSibshipGroupTrackAndMax } from "./sibship-group-track";
import { groupFamiliesByParents, type FamilyGroup } from "@/lib/layout-shared";
import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "./types";

// A horizontal stretch that a vertical line can cross: from `left` to `right` at height `y`.
export interface VerticalSegment {
  left: number;
  right: number;
  y: number;
  edgeId?: string;
  loop?: boolean;
}

// The drawing inputs shared by every part of the vertical segment search.
interface SegmentContext {
  allEdges: PedigreeEdge[];
  nodes: PedigreeNode[];
  nodeMap: Map<string, PedigreeNode>;
  renderOffsets: Map<string, number> | undefined;
  S: number;
  showAutoLabels: boolean;
  autoLabels: Map<string, string> | undefined;
  annotations: PedigreeAnnotation[] | undefined;
  config: LabelDrawingConfig | undefined;
}

/**
 * Computes all Y coordinates where a vertical line at `midX` (from `topY` to `bottomY`)
 * crosses other loop edges' horizontal segments on the same generation row.
 * Used by SibshipGroup to render crossover bridges on the family drop line.
 */
export function computeVerticalSegments(
  allEdges: PedigreeEdge[], nodes: PedigreeNode[], renderOffsets: Map<string, number> | undefined,
  S: number, showAutoLabels: boolean, autoLabels?: Map<string, string>, annotations?: PedigreeAnnotation[],
  config?: LabelDrawingConfig,
): VerticalSegment[] {
  const ctx: SegmentContext = {
    allEdges,
    nodes,
    nodeMap: new Map(nodes.map((n) => [n.id, n])),
    renderOffsets,
    S,
    showAutoLabels,
    autoLabels,
    annotations,
    config,
  };
  return [...loopSegments(ctx), ...siblingBarSegments(ctx)];
}

// 1. Loop edges (divorced, consanguinity, long couple edges): the horizontal line each loop draws.
function loopSegments(ctx: SegmentContext): VerticalSegment[] {
  const { allEdges, nodes, nodeMap, renderOffsets, S, showAutoLabels, autoLabels, annotations, config } = ctx;
  const segments: VerticalSegment[] = [];
  for (const e of allEdges) {
    if (e.type === "parent-child") continue;

    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) continue;

    const intermediates = getIntermediateNodes(sNode, tNode, nodes, renderOffsets);
    if (intermediates.length === 0) continue;

    // The Y of this loop's horizontal segment
    const baseY = computeRelationDropY(
      sNode, tNode, intermediates, nodes, annotations ?? [], S, renderOffsets, showAutoLabels, autoLabels, config
    );
    const trackIndex = computeEdgeLoopTrack(e.id, allEdges, nodes, renderOffsets);
    const yDrop = baseY + trackIndex * 8;

    segments.push({ left: Math.min(sNode.x, tNode.x), right: Math.max(sNode.x, tNode.x), y: yDrop, edgeId: e.id, loop: true });
  }
  return segments;
}

// 2. Sibling horizontal bars, with the stepped line that joins a family's parents to an off-centre child group.
function siblingBarSegments(ctx: SegmentContext): VerticalSegment[] {
  const childParents = new Map<string, string[]>();
  for (const e of ctx.allEdges) {
    if (e.type !== "parent-child") continue;
    if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
    childParents.get(e.targetId)!.push(e.sourceId);
  }
  return groupFamiliesByParents(childParents).flatMap((f) => familyBarSegments(f, ctx));
}

// The bar of one family, and its stepped line when the parents sit outside the children's span.
function familyBarSegments(f: FamilyGroup, ctx: SegmentContext): VerticalSegment[] {
  const { nodeMap } = ctx;
  const familyParents = f.parentIds.map(id => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  const familyChildren = f.childIds.map(id => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (familyParents.length === 0 || familyChildren.length === 0) return [];

  const barY = familyBarY(f, familyParents, familyChildren, ctx);
  const span = familyBarSpan(familyParents, familyChildren, ctx);
  if (!span) return [];
  const { minChildX, maxChildX, midParentX } = span;

  const barLeft = familyChildren.length === 1 ? Math.min(midParentX, minChildX) : minChildX;
  const barRight = familyChildren.length === 1 ? Math.max(midParentX, maxChildX) : maxChildX;
  const segments: VerticalSegment[] = [{ left: barLeft, right: barRight, y: barY }];

  // Is there a stepped line crossing?
  const childCenter = (minChildX + maxChildX) / 2;
  const isStepped = familyChildren.length > 1 && (midParentX < minChildX || midParentX > maxChildX);
  if (isStepped) {
    const stepY = barY - 15;
    segments.push({ left: Math.min(midParentX, childCenter), right: Math.max(midParentX, childCenter), y: stepY });
  }
  return segments;
}

// The height of a family's sibling bar: below its parents and any loops or bars on their row.
function familyBarY(f: FamilyGroup, familyParents: PedigreeNode[], familyChildren: PedigreeNode[], ctx: SegmentContext): number {
  const { allEdges, nodes, nodeMap, renderOffsets, S, showAutoLabels, autoLabels, annotations, config } = ctx;

  let maxNodeBottom = -Infinity;
  const intermediateNodeIds: string[] = [];
  if (f.parentIds.length === 2) {
    const p1 = nodeMap.get(f.parentIds[0]!);
    const p2 = nodeMap.get(f.parentIds[1]!);
    if (p1 && p2) {
      for (const n of getIntermediateNodes(p1, p2, nodes, renderOffsets)) intermediateNodeIds.push(n.id);
    }
  }

  for (const id of [...f.parentIds, ...intermediateNodeIds]) {
    const n = nodeMap.get(id);
    if (!n) continue;
    const nOff = renderOffsets?.get(n.id) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
    const labelH = computeLabelBelowHeight(n, autoLabel, config);
    const bottom = n.y + nOff + S / 2 + labelH;
    maxNodeBottom = Math.max(maxNodeBottom, bottom);
  }

  const maxAnnBottom = annotations
    ? computeAnnotationMaxBottom([...f.parentIds, ...intermediateNodeIds], annotations, nodeMap, S, showAutoLabels, autoLabels, renderOffsets, config)
    : -Infinity;
  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);

  const childTopY = Math.min(...familyChildren.map((c) => c.y + (renderOffsets?.get(c.id) ?? 0))) - S / 2;
  const p1 = familyParents[0]!;
  const rowY = p1.y + (renderOffsets?.get(p1.id) ?? 0);
  const maxTrackIndex = computeMaxLoopTrackOnRow(rowY, allEdges, nodes, renderOffsets);
  const { track: sibTrack, maxTrack: maxSibTrack } = computeSibshipGroupTrackAndMax(f.parentIds, f.childIds, allEdges, nodes, renderOffsets, renderOffsets);

  return Math.max(
    childTopY - (config?.sibshipDropHeight ?? 30) - sibTrack * 12,
    maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12
  );
}

// The horizontal extent of a family's bar. Twins are counted at the middle of their two drops, so one
// drop per twin pair is used. Returns undefined when the family has no child drop to draw.
function familyBarSpan(
  familyParents: PedigreeNode[], familyChildren: PedigreeNode[], ctx: SegmentContext,
): { minChildX: number; maxChildX: number; midParentX: number } | undefined {
  let midParentX = 0;
  const parent1 = familyParents[0];
  const parent2 = familyParents[1];
  if (familyParents.length >= 2 && parent1 && parent2) {
    midParentX = (parent1.x + parent2.x) / 2;
  } else if (parent1) {
    midParentX = parent1.x;
  }

  const adj = connectorAdjacency(ctx.nodes, ctx.allEdges);
  const twinGroups = new Map<string, PedigreeNode[]>();
  for (const c of familyChildren) {
    const tg = adj.twinGroupOf.get(c.id);
    if (tg) {
      if (!twinGroups.has(tg)) twinGroups.set(tg, []);
      twinGroups.get(tg)!.push(c);
    }
  }
  const twinChildIds = new Set<string>();
  for (const [, members] of twinGroups) {
    if (members.length >= 2) {
      for (const m of members) twinChildIds.add(m.id);
    }
  }
  const nonTwinXs = familyChildren.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x);
  const twinDropMidXs: number[] = [];
  for (const [, members] of twinGroups) {
    if (members.length >= 2) {
      const twinXs = members.map((m) => m.x);
      twinDropMidXs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
    }
  }
  const allBarXs = [...nonTwinXs, ...twinDropMidXs];
  if (allBarXs.length === 0) return undefined;
  return { minChildX: Math.min(...allBarXs), maxChildX: Math.max(...allBarXs), midParentX };
}
