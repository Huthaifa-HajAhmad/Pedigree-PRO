import type { PedigreeNode, PedigreeAnnotation, PedigreeEdge } from "./types";
import { getModuleCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { ROW_TOLERANCE, buildAdjacency } from "@/lib/layout-engine";
import { groupFamiliesByParents, type AdjacencyMaps, type FamilyGroup } from "@/lib/layout-shared";

/**
 * ARC CROSSING DRAWING CONVENTION:
 * - The segment displaced from its natural row (drops, loops) carries the arc.
 * - The stable segment (sibling bar, node row) stays flat.
 */

/**
 * Finds all nodes horizontally between n1 and n2 on the same generation row.
 */
export function getIntermediateNodes(
  n1: PedigreeNode,
  n2: PedigreeNode,
  allNodes: PedigreeNode[],
  renderOffsets?: Map<string, number>,
): PedigreeNode[] {
  const y1 = n1.y + (renderOffsets?.get(n1.id) ?? 0);
  const y2 = n2.y + (renderOffsets?.get(n2.id) ?? 0);

  // They must be on approximately the same row
  if (Math.abs(y1 - y2) > ROW_TOLERANCE) {
    return [];
  }

  const minX = Math.min(n1.x, n2.x);
  const maxX = Math.max(n1.x, n2.x);

  return allNodes.filter((n) => {
    if (n.id === n1.id || n.id === n2.id) return false;
    const ny = n.y + (renderOffsets?.get(n.id) ?? 0);
    // Same row, and horizontally in between (with small margin to avoid floating point matches)
    return Math.abs(ny - y1) <= ROW_TOLERANCE && n.x > minX + 5 && n.x < maxX - 5;
  });
}

/**
 * Computes the vertical height occupied by a node's labels below the node box.
 */
export function computeLabelBelowHeight(
  node: PedigreeNode,
  autoLabel?: string,
  config?: {
    showGenotypes: boolean;
    genotypeFontSize: number;
    genotypeOffset: number;
    autoLabelFontSize?: number;
    showAge?: boolean;
    ageFontSize?: number;
  },
): number {
  const cfg = config || getModuleCanvasConfig();
  const autoLabelFontSize = cfg.autoLabelFontSize ?? 12;
  const showAgeSetting = cfg.showAge ?? true;
  const ageFontSize = cfg.ageFontSize ?? autoLabelFontSize;
  const ageH = ageFontSize + 3;
  let h = node.interview?.statusUnknown && !node.affected ? 12 : 0;
  if (autoLabel) {
    h += autoLabelFontSize + 5;
  } else if (node.label) {
    h += 14;
  }
  if (showAgeSetting && (node.age || node.dob)) {
    h = h > 0 ? h + ageH : ageH + 3;
  }
  const features = getNodeFeatures(node);
  const featureLineCount = Math.min(features.length, 3) + (features.length > 3 ? 1 : 0);
  if (featureLineCount > 0) {
    h = h > 0 ? h + featureLineCount * 11 : 14 + (featureLineCount - 1) * 11;
  }
  if (cfg.showGenotypes) {
    const genotypes = [node.genotype, node.genotype2, ...(node.additionalGenotypes || [])].filter(
      (g): g is string => typeof g === "string" && g !== "",
    );

    genotypes.forEach((g, idx) => {
      if (idx === 0) {
        h += (cfg.genotypeFontSize ?? 12) + (cfg.genotypeOffset ?? 3);
      } else {
        h += (cfg.genotypeFontSize ?? 12) + 2;
      }
    });
  }
  return h;
}

/**
 * Computes the lowest coordinate (Y) of annotations/labels for a group of nodes.
 */
export function computeAnnotationMaxBottom(
  parentIds: string[],
  annotations: PedigreeAnnotation[],
  nodeMap: Map<string, PedigreeNode>,
  S: number,
  showAutoLabels: boolean,
  autoLabels?: Map<string, string>,
  parentOffsets?: Map<string, number>,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number },
): number {
  let maxBottom = -Infinity;
  const parentBelowMap = new Map<string, PedigreeAnnotation[]>();
  for (const ann of annotations) {
    if (parentIds.includes(ann.nodeId) && ann.position === "below" && !ann.hidden) {
      if (!parentBelowMap.has(ann.nodeId)) parentBelowMap.set(ann.nodeId, []);
      parentBelowMap.get(ann.nodeId)!.push(ann);
    }
  }
  for (const [, anns] of parentBelowMap) {
    const pid = anns[0]!.nodeId;
    const p = nodeMap.get(pid);
    if (!p) continue;
    const pOff = parentOffsets?.get(pid) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(p.id) : undefined;
    const labelH = computeLabelBelowHeight(p, autoLabel, config);
    let stackY = p.y + pOff + S / 2 + labelH + 4;
    for (const ann of anns) {
      const fs = ann.fontSize ?? 12;
      const boxH = fs + 8;
      const bottom = stackY + boxH;
      maxBottom = Math.max(maxBottom, bottom);
      stackY += boxH + 5;
    }
  }
  return maxBottom;
}

/**
 * Computes the exact Y coordinate where the bracket relationship line should route horizontally.
 */
export function computeRelationDropY(
  n1: PedigreeNode,
  n2: PedigreeNode,
  intermediateNodes: PedigreeNode[],
  nodes: PedigreeNode[],
  annotations: PedigreeAnnotation[] = [],
  S: number,
  renderOffsets?: Map<string, number>,
  showAutoLabels: boolean = false,
  autoLabels?: Map<string, string>,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number },
): number {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const parentIds = [n1.id, n2.id];
  const intermediateNodeIds = intermediateNodes.map((n) => n.id);

  const maxAnnBottom = computeAnnotationMaxBottom(
    [...parentIds, ...intermediateNodeIds],
    annotations,
    nodeMap,
    S,
    showAutoLabels,
    autoLabels,
    renderOffsets,
    config,
  );

  let maxNodeBottom = -Infinity;
  for (const n of [...parentIds.map((id) => nodeMap.get(id)), ...intermediateNodes].filter(Boolean) as PedigreeNode[]) {
    const nOff = renderOffsets?.get(n.id) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
    const labelH = computeLabelBelowHeight(n, autoLabel, config);
    const bottom = n.y + nOff + S / 2 + labelH;
    maxNodeBottom = Math.max(maxNodeBottom, bottom);
  }

  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
  return maxBottom + 12; // yDrop is 12px below the lowest label/annotation
}

/**
 * Greedily assigns a non-conflicting track index (0, 1, 2...) to overlapping relationship loop edges.
 */
export function computeEdgeLoopTrack(
  edgeId: string,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>,
): number {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const targetEdge = allEdges.find((e) => e.id === edgeId);
  if (!targetEdge) return 0;

  const src = nodeMap.get(targetEdge.sourceId);
  const tgt = nodeMap.get(targetEdge.targetId);
  if (!src || !tgt) return 0;

  const targetY = src.y + (renderOffsets?.get(src.id) ?? 0);

  // Find all loop edges on this row
  const rowLoopEdges = allEdges.filter((e) => {
    if (e.type === "parent-child") return false;
    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) return false;

    const sy = sNode.y + (renderOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (renderOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - targetY) > ROW_TOLERANCE || Math.abs(ty - targetY) > ROW_TOLERANCE) return false;

    return getIntermediateNodes(sNode, tNode, nodes, renderOffsets).length > 0;
  });

  // Map to intervals and sort
  const loopIntervals = rowLoopEdges
    .map((e) => {
      const sNode = nodeMap.get(e.sourceId)!;
      const tNode = nodeMap.get(e.targetId)!;
      const minX = Math.min(sNode.x, tNode.x);
      const maxX = Math.max(sNode.x, tNode.x);
      return { edgeId: e.id, minX, maxX };
    })
    .sort((a, b) => b.minX - a.minX || a.maxX - a.minX - (b.maxX - b.minX));

  // Greedily assign tracks
  const trackMap = new Map<string, number>();
  for (const item of loopIntervals) {
    let track = 0;
    while (true) {
      let conflict = false;
      for (const other of loopIntervals) {
        const otherTrack = trackMap.get(other.edgeId);
        if (otherTrack === track) {
          // Check overlap
          const overlap = Math.max(item.minX, other.minX) < Math.min(item.maxX, other.maxX) - 5;
          if (overlap) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        trackMap.set(item.edgeId, track);
        break;
      }
      track++;
    }
  }

  return trackMap.get(edgeId) ?? 0;
}

/**
 * Computes the maximum track index assigned to any loop edge on the given row.
 */
export function computeMaxLoopTrackOnRow(
  rowY: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>,
): number {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Find all loop edges on this row
  const rowLoopEdges = allEdges.filter((e) => {
    if (e.type === "parent-child") return false;
    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) return false;

    const sy = sNode.y + (renderOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (renderOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - rowY) > ROW_TOLERANCE || Math.abs(ty - rowY) > ROW_TOLERANCE) return false;

    return getIntermediateNodes(sNode, tNode, nodes, renderOffsets).length > 0;
  });

  if (rowLoopEdges.length === 0) return 0;

  let maxTrack = 0;
  for (const e of rowLoopEdges) {
    const track = computeEdgeLoopTrack(e.id, allEdges, nodes, renderOffsets);
    if (track > maxTrack) maxTrack = track;
  }

  return maxTrack;
}

/**
 * Computes all X coordinates where vertical drop lines intersect a horizontal loop segment.
 */
export function computeCrossingXCoordinates(
  edge: PedigreeEdge,
  yDrop: number,
  leftX: number,
  rightX: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>,
  S: number = 44,
  showAutoLabels: boolean = false,
  autoLabels?: Map<string, string>,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number },
): number[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const crossXs: number[] = [];

  const targetEdge = allEdges.find((e) => e.id === edge.id);
  if (!targetEdge) return [];
  const targetSrc = nodeMap.get(targetEdge.sourceId);
  if (!targetSrc) return [];
  const targetY = targetSrc.y + (renderOffsets?.get(targetSrc.id) ?? 0);

  // 1. Check all other loop edges' vertical drop lines
  for (const other of allEdges) {
    if (other.id === edge.id) continue;
    if (other.type === "parent-child") continue;

    const sNode = nodeMap.get(other.sourceId);
    const tNode = nodeMap.get(other.targetId);
    if (!sNode || !tNode) continue;

    const sy = sNode.y + (renderOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (renderOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - targetY) > ROW_TOLERANCE || Math.abs(ty - targetY) > ROW_TOLERANCE) continue;

    const otherIntermediates = getIntermediateNodes(sNode, tNode, nodes, renderOffsets);
    if (otherIntermediates.length === 0) continue;

    const otherLeftX = Math.min(sNode.x, tNode.x);
    const otherRightX = Math.max(sNode.x, tNode.x);

    // Compute other loop's Y drop
    const otherBaseY = computeRelationDropY(
      sNode,
      tNode,
      otherIntermediates,
      nodes,
      [],
      S,
      renderOffsets,
      showAutoLabels,
      autoLabels,
      config,
    );
    const otherTrack = computeEdgeLoopTrack(other.id, allEdges, nodes, renderOffsets);
    const otherYDrop = otherBaseY + otherTrack * 8;

    const nodeY = targetY + S / 2;

    const minVal = Math.min(nodeY, otherYDrop);
    const maxVal = Math.max(nodeY, otherYDrop);

    // Check if yDrop lies within the vertical span of the other loop's drop line
    if (yDrop > minVal && yDrop < maxVal) {
      if (otherLeftX > leftX + 5 && otherLeftX < rightX - 5) {
        crossXs.push(otherLeftX);
      }
      if (otherRightX > leftX + 5 && otherRightX < rightX - 5) {
        crossXs.push(otherRightX);
      }
    }
  }

  // 2. Check all family drop lines (midpoint to sibling bar)
  const pcEdges = allEdges.filter((e) => e.type === "parent-child");
  const childParents = new Map<string, string[]>();
  for (const e of pcEdges) {
    if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
    childParents.get(e.targetId)!.push(e.sourceId);
  }
  const familyList = groupFamiliesByParents(childParents);

  for (const { parentIds, childIds } of familyList) {
    const parents = parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    const children = childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    if (parents.length === 0 || children.length === 0) continue;

    const py = parents[0]!.y + (renderOffsets?.get(parents[0]!.id) ?? 0);
    if (Math.abs(py - targetY) > ROW_TOLERANCE) continue;

    const childTopY = Math.min(...children.map((c) => c.y + (renderOffsets?.get(c.id) ?? 0))) - S / 2;

    const intermediateNodeIds: string[] = [];
    if (parentIds.length === 2) {
      const intermediates = getIntermediateNodes(parents[0]!, parents[1]!, nodes, renderOffsets);
      for (const n of intermediates) intermediateNodeIds.push(n.id);
    }

    const maxAnnBottom = computeAnnotationMaxBottom(
      [...parentIds, ...intermediateNodeIds],
      [],
      nodeMap,
      S,
      false,
      undefined,
      renderOffsets,
      config,
    );

    let maxNodeBottom = -Infinity;
    for (const id of [...parentIds, ...intermediateNodeIds]) {
      const n = nodeMap.get(id);
      if (!n) continue;
      const nOff = renderOffsets?.get(n.id) ?? 0;
      const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
      const bottom = n.y + nOff + S / 2 + computeLabelBelowHeight(n, autoLabel, config);
      maxNodeBottom = Math.max(maxNodeBottom, bottom);
    }
    const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
    const maxTrackIndex = computeMaxLoopTrackOnRow(py, allEdges, nodes, renderOffsets);
    const { track: sibTrack, maxTrack: maxSibTrack } = computeSibshipGroupTrackAndMax(
      parentIds,
      childIds,
      allEdges,
      nodes,
      renderOffsets,
      renderOffsets,
    );
    const barY = Math.max(
      childTopY - 30 - sibTrack * 12,
      maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
    );

    let midX = 0;
    let coupleY = 0;

    if (parents.length === 2) {
      const sortedParents = [...parents].sort((a, b) => a.x - b.x);
      const p1 = sortedParents[0]!;
      const p2 = sortedParents[1]!;
      midX = (p1.x + S / 2 + p2.x - S / 2) / 2;

      const coupleEdge = allEdges.find(
        (e) =>
          (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
          parentIds.includes(e.sourceId) &&
          parentIds.includes(e.targetId),
      );
      const hasInter = getIntermediateNodes(p1, p2, nodes, renderOffsets).length > 0;
      const trackIndex =
        coupleEdge && hasInter ? computeEdgeLoopTrack(coupleEdge.id, allEdges, nodes, renderOffsets) : 0;
      coupleY = hasInter
        ? maxBottom + 12 + trackIndex * 8
        : (p1.y + (renderOffsets?.get(p1.id) ?? 0) + p2.y + (renderOffsets?.get(p2.id) ?? 0)) / 2;
    } else {
      midX = parents[0]!.x;
      coupleY = parents[0]!.y + (renderOffsets?.get(parents[0]!.id) ?? 0) + S / 2;
    }

    if (midX > leftX + 5 && midX < rightX - 5) {
      if (yDrop > coupleY && yDrop < barY) {
        crossXs.push(midX);
      }
    }
  }

  return Array.from(new Set(crossXs)).sort((a, b) => a - b);
}

/**
 * Computes all Y coordinates where a vertical line at `midX` (from `topY` to `bottomY`)
 * crosses other loop edges' horizontal segments on the same generation row.
 * Used by SibshipGroup to render crossover bridges on the family drop line.
 */
export function computeVerticalCrossingYCoordinates(
  midX: number,
  topY: number,
  bottomY: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>,
  S: number = 44,
  showAutoLabels: boolean = false,
  autoLabels?: Map<string, string>,
  ownEdgeId?: string,
  annotations?: PedigreeAnnotation[],
): number[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const crossYs: number[] = [];

  // 1. Loop edges crossings (divorced, consanguinity, long couple edges)
  for (const e of allEdges) {
    if (e.type === "parent-child") continue;
    if (e.id === ownEdgeId) continue;

    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) continue;

    const intermediates = getIntermediateNodes(sNode, tNode, nodes, renderOffsets);
    if (intermediates.length === 0) continue;

    const loopLeftX = Math.min(sNode.x, tNode.x);
    const loopRightX = Math.max(sNode.x, tNode.x);

    // midX must be within the horizontal span of this loop edge
    if (midX < loopLeftX - 1 || midX > loopRightX + 1) continue;

    // Compute the Y of this loop's horizontal segment
    const baseY = computeRelationDropY(
      sNode,
      tNode,
      intermediates,
      nodes,
      [],
      S,
      renderOffsets,
      showAutoLabels,
      autoLabels,
    );
    const trackIndex = computeEdgeLoopTrack(e.id, allEdges, nodes, renderOffsets);
    const yDrop = baseY + trackIndex * 8;

    // Check if this yDrop falls between topY and bottomY (with margin)
    if (yDrop > topY + 5 && yDrop < bottomY - 5) {
      crossYs.push(yDrop);
    }
  }

  const adj = buildAdjacency(nodes, allEdges);

  // 2. Sibling horizontal bars crossings
  const pcEdges = allEdges.filter((e) => e.type === "parent-child");
  const childParents = new Map<string, string[]>();
  for (const e of pcEdges) {
    if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
    childParents.get(e.targetId)!.push(e.sourceId);
  }

  const families = groupFamiliesByParents(childParents);

  for (const f of families) {
    const familyParents = f.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    const familyChildren = f.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    if (familyParents.length === 0 || familyChildren.length === 0) continue;

    // Calculate maxBottom for parents of this sibling group
    let maxNodeBottom = -Infinity;
    const intermediateNodeIds: string[] = [];
    if (f.parentIds.length === 2) {
      const p1 = nodeMap.get(f.parentIds[0]!);
      const p2 = nodeMap.get(f.parentIds[1]!);
      if (p1 && p2) {
        const intermediates = getIntermediateNodes(p1, p2, nodes, renderOffsets);
        for (const n of intermediates) {
          intermediateNodeIds.push(n.id);
        }
      }
    }

    const idsToCheck = [...f.parentIds, ...intermediateNodeIds];
    for (const id of idsToCheck) {
      const n = nodeMap.get(id);
      if (!n) continue;
      const nOff = renderOffsets?.get(n.id) ?? 0;
      const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
      const labelH = computeLabelBelowHeight(n, autoLabel);
      const bottom = n.y + nOff + S / 2 + labelH;
      maxNodeBottom = Math.max(maxNodeBottom, bottom);
    }

    const maxAnnBottom = annotations
      ? computeAnnotationMaxBottom(
          [...f.parentIds, ...intermediateNodeIds],
          annotations,
          nodeMap,
          S,
          showAutoLabels,
          autoLabels,
          renderOffsets,
        )
      : -Infinity;

    const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);

    const childTopY = Math.min(...familyChildren.map((c) => c.y + (renderOffsets?.get(c.id) ?? 0))) - S / 2;
    const p1 = familyParents[0]!;
    const rowY = p1.y + (renderOffsets?.get(p1.id) ?? 0);
    const maxTrackIndex = computeMaxLoopTrackOnRow(rowY, allEdges, nodes, renderOffsets);
    const { track: sibTrack, maxTrack: maxSibTrack } = computeSibshipGroupTrackAndMax(
      f.parentIds,
      f.childIds,
      allEdges,
      nodes,
      renderOffsets,
      renderOffsets,
    );

    const barY = Math.max(
      childTopY - 30 - sibTrack * 12,
      maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
    );

    // Calculate horizontal span and check crossings
    let midParentX = 0;
    const parent1 = familyParents[0];
    const parent2 = familyParents[1];
    if (familyParents.length >= 2 && parent1 && parent2) {
      midParentX = (parent1.x + parent2.x) / 2;
    } else if (parent1) {
      midParentX = parent1.x;
    }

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
    if (allBarXs.length === 0) continue;

    const minChildX = Math.min(...allBarXs);
    const maxChildX = Math.max(...allBarXs);

    const barLeft = Math.min(midParentX, minChildX);
    const barRight = Math.max(midParentX, maxChildX);

    // Is there a horizontal sibling bar crossing?
    if (midX > barLeft + 1 && midX < barRight - 1) {
      if (barY > topY + 5 && barY < bottomY - 5) {
        crossYs.push(barY);
      }
    }

    // Is there a stepped line crossing?
    const childCenter = (minChildX + maxChildX) / 2;
    const isStepped = midParentX < minChildX || midParentX > maxChildX;

    if (isStepped) {
      const stepY = barY - 15;
      const stepLeft = Math.min(midParentX, childCenter);
      const stepRight = Math.max(midParentX, childCenter);
      if (midX > stepLeft + 1 && midX < stepRight - 1) {
        if (stepY > topY + 5 && stepY < bottomY - 5) {
          crossYs.push(stepY);
        }
      }
    }
  }

  return Array.from(new Set(crossYs)).sort((a, b) => a - b);
}

/**
 * Greedily assigns non-conflicting Y-track indices to horizontally
 * overlapping sibling bars on the same generation row, and returns
 * the track index for the target family along with the maximum track index on the row.
 */
export function computeSibshipGroupTrackAndMax(
  parentIds: string[],
  childIds: string[],
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  parentOffsets?: Map<string, number>,
  childOffsets?: Map<string, number>,
): { track: number; maxTrack: number } {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const childNode = nodeMap.get(childIds[0] ?? "");
  if (!childNode) return { track: 0, maxTrack: 0 };

  const childY = childNode.y + (childOffsets?.get(childNode.id) ?? 0);
  const targetKey = [...parentIds].sort().join("|");

  // 1. Group all parent-child edges into families on the same generation row
  const pcEdges = allEdges.filter((e) => e.type === "parent-child");
  const childParentsRow = new Map<string, string[]>();
  for (const e of pcEdges) {
    const cNode = nodeMap.get(e.targetId);
    if (!cNode) continue;
    const cy = cNode.y + (childOffsets?.get(e.targetId) ?? 0);
    if (Math.abs(cy - childY) > ROW_TOLERANCE) continue;

    if (!childParentsRow.has(e.targetId)) childParentsRow.set(e.targetId, []);
    childParentsRow.get(e.targetId)!.push(e.sourceId);
  }

  const familyList = groupFamiliesByParents(childParentsRow);
  const families = new Map(
    familyList.map((fam) => {
      const key = [...fam.parentIds].sort().join("|");
      return [key, fam];
    }),
  );

  if (families.size <= 1) return { track: 0, maxTrack: 0 };

  // 2. Compute the horizontal span [minX, maxX] for each family's sibling bar
  const intervals: { key: string; minX: number; maxX: number }[] = [];

  for (const [key, fam] of families) {
    const famChildren = fam.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    if (famChildren.length === 0) continue;

    // Find twin groups in this family
    const twinMap = new Map<string, string>();
    for (const e of pcEdges) {
      if (e.twinGroup && fam.childIds.includes(e.targetId)) {
        twinMap.set(e.targetId, e.twinGroup);
      }
    }
    const twinGroups = new Map<string, PedigreeNode[]>();
    for (const c of famChildren) {
      const tg = twinMap.get(c.id);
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

    const nonTwinXs = famChildren.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x);
    const twinDropMidXs: number[] = [];
    for (const [, members] of twinGroups) {
      if (members.length >= 2) {
        const twinXs = members.map((m) => m.x);
        twinDropMidXs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
      }
    }
    const allBarXs = [...nonTwinXs, ...twinDropMidXs];
    const pIds = fam.parentIds;
    const parents = pIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    if (parents.length > 0) {
      const parentCenter = parents.length === 2 ? (parents[0]!.x + parents[1]!.x) / 2 : parents[0]!.x;
      allBarXs.push(parentCenter);
    }
    if (allBarXs.length === 0) continue;

    const minX = Math.min(...allBarXs);
    const maxX = Math.max(...allBarXs);
    intervals.push({ key, minX, maxX });
  }

  intervals.sort((a, b) => a.minX - b.minX || a.maxX - a.minX - (b.maxX - b.minX));

  // 3. Greedily assign Y-track indices
  const trackMap = new Map<string, number>();
  for (const item of intervals) {
    let track = 0;
    while (true) {
      let conflict = false;
      for (const other of intervals) {
        const otherTrack = trackMap.get(other.key);
        if (otherTrack === track) {
          const overlap = Math.max(item.minX, other.minX) <= Math.min(item.maxX, other.maxX) + 5;
          if (overlap) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        trackMap.set(item.key, track);
        break;
      }
      track++;
    }
  }

  const track = trackMap.get(targetKey) ?? 0;
  let maxTrack = 0;
  for (const t of trackMap.values()) {
    maxTrack = Math.max(maxTrack, t);
  }

  return { track, maxTrack };
}

/**
 * Greedily assigns a non-conflicting Y-track index (0, 1, 2...) to horizontally
 * overlapping sibling bars on the same generation row.
 */
export function computeSibshipGroupTrack(
  parentIds: string[],
  childIds: string[],
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  parentOffsets?: Map<string, number>,
  childOffsets?: Map<string, number>,
): number {
  return computeSibshipGroupTrackAndMax(parentIds, childIds, allEdges, nodes, parentOffsets, childOffsets).track;
}

// ── Precomputed O(E + F) SVG Routing Index ────────────────────────────────────

export interface CanvasRoutingConfig {
  showGenotypes: boolean;
  genotypeFontSize: number;
  genotypeOffset: number;
  autoLabelFontSize?: number;
  showAge?: boolean;
  ageFontSize?: number;
  sibshipDropHeight?: number;
}

export interface LoopEdgeRoutingInfo {
  edge: PedigreeEdge;
  left: PedigreeNode;
  right: PedigreeNode;
  leftX: number;
  rightX: number;
  sy: number;
  ty: number;
  intermediateNodes: PedigreeNode[];
  trackIndex: number;
  baseDropY: number;
  yDrop: number;
  yDropForHorizCross: number;
  yDropForVertCross: number;
}

export interface FamilyRoutingInfo {
  key: string;
  parentIds: string[];
  childIds: string[];
  parents: PedigreeNode[];
  children: PedigreeNode[];
  coupleEdge: PedigreeEdge | undefined;
  intermediateNodes: PedigreeNode[];
  maxNodeBottom: number;
  maxAnnBottom: number;
  maxBottom: number;
  track: number;
  maxTrack: number;
  maxLoopTrackOnRow: number;
  sibshipBarY: number;
  barYForHorizCross: number;
  barYForVertCross: number;
  midXForHorizCross: number;
  coupleYForHorizCross: number;
  midParentX: number;
  hasBarXs: boolean;
  barLeft: number;
  barRight: number;
  childCenter: number;
  isStepped: boolean;
  twinMap: Map<string, { twinGroup: string; twinType?: "m" | "d" }>;
  twinGroups: Map<string, PedigreeNode[]>;
  twinChildIds: Set<string>;
}

/**
 * Single-pass precomputed geometric routing index for SVG edge loops, sibship bars,
 * and crossover bridges. Replaces repeated O(N^3-N^4) per-child-drop scans with
 * one O(N log N + E + F) build per canvas render frame and O(L + F) numeric queries.
 */
export interface CanvasRoutingIndex {
  nodeMap: Map<string, PedigreeNode>;
  adj: AdjacencyMaps;
  parentNodeIds: Set<string>;
  getIntermediateNodes: (n1: PedigreeNode, n2: PedigreeNode) => PedigreeNode[];
  getLoopEdgeInfo: (edgeId: string) => LoopEdgeRoutingInfo | undefined;
  getMaxLoopTrackOnRow: (rowY: number) => number;
  getSibshipGroupTrackAndMax: (parentIds: string[], childIds: string[]) => { track: number; maxTrack: number };
  getFamilyInfo: (parentIds: string[]) => FamilyRoutingInfo | undefined;
  getHorizontalCrossingXs: (edgeId: string, yDrop: number, leftX: number, rightX: number) => number[];
  getVerticalCrossingYs: (midX: number, topY: number, bottomY: number, ownEdgeId?: string) => number[];
}

export interface BuildCanvasRoutingIndexOptions {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  annotations?: PedigreeAnnotation[];
  nodeSize: number;
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  parentOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  config?: CanvasRoutingConfig;
}

interface PositionedNode {
  node: PedigreeNode;
  effY: number;
  idx: number;
}

function greedyLoopTracksForCandidates(candidates: Array<{ id: string; minX: number; maxX: number }>): {
  trackMap: Map<string, number>;
  maxTrack: number;
} {
  const sorted = [...candidates].sort((a, b) => b.minX - a.minX || a.maxX - a.minX - (b.maxX - b.minX));
  const trackMap = new Map<string, number>();
  let maxTrack = 0;

  for (const item of sorted) {
    let track = 0;
    while (true) {
      let conflict = false;
      for (const other of sorted) {
        if (trackMap.get(other.id) === track) {
          if (Math.max(item.minX, other.minX) < Math.min(item.maxX, other.maxX) - 5) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        trackMap.set(item.id, track);
        if (track > maxTrack) maxTrack = track;
        break;
      }
      track++;
    }
  }

  return { trackMap, maxTrack };
}

function greedySibshipTracksForIntervals(intervals: Array<{ key: string; minX: number; maxX: number }>): {
  trackMap: Map<string, number>;
  maxTrack: number;
} {
  const sorted = [...intervals].sort((a, b) => a.minX - b.minX || a.maxX - a.minX - (b.maxX - b.minX));
  const trackMap = new Map<string, number>();
  let maxTrack = 0;

  for (const item of sorted) {
    let track = 0;
    while (true) {
      let conflict = false;
      for (const other of sorted) {
        if (trackMap.get(other.key) === track) {
          if (Math.max(item.minX, other.minX) <= Math.min(item.maxX, other.maxX) + 5) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        trackMap.set(item.key, track);
        if (track > maxTrack) maxTrack = track;
        break;
      }
      track++;
    }
  }

  return { trackMap, maxTrack };
}

function computeBarXsFromTwins(
  children: PedigreeNode[],
  pcTwinMap: Map<string, string>,
): {
  barXs: number[];
  twinGroups: Map<string, PedigreeNode[]>;
  twinChildIds: Set<string>;
} {
  const twinGroups = new Map<string, PedigreeNode[]>();
  for (const c of children) {
    const tg = pcTwinMap.get(c.id);
    if (tg) {
      let list = twinGroups.get(tg);
      if (!list) {
        list = [];
        twinGroups.set(tg, list);
      }
      list.push(c);
    }
  }
  const twinChildIds = new Set<string>();
  const twinDropMidXs: number[] = [];
  for (const members of twinGroups.values()) {
    if (members.length >= 2) {
      let sumX = 0;
      for (const m of members) {
        twinChildIds.add(m.id);
        sumX += m.x;
      }
      twinDropMidXs.push(sumX / members.length);
    }
  }
  const nonTwinXs: number[] = [];
  for (const c of children) {
    if (!twinChildIds.has(c.id)) nonTwinXs.push(c.x);
  }
  return { barXs: [...nonTwinXs, ...twinDropMidXs], twinGroups, twinChildIds };
}

/**
 * Builds an immutable per-frame geometric routing index for SVG edges, sibship groups,
 * loop track indices, and arc crossover bridge coordinates.
 */
export function buildCanvasRoutingIndex(options: BuildCanvasRoutingIndexOptions): CanvasRoutingIndex {
  const {
    nodes,
    edges,
    annotations = [],
    nodeSize: S,
    showAutoLabels = false,
    autoLabels,
    parentOffsets,
    childOffsets,
    config,
  } = options;

  const nodeMap = new Map<string, PedigreeNode>();
  const positioned: PositionedNode[] = new Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    nodeMap.set(n.id, n);
    positioned[i] = { node: n, effY: n.y + (parentOffsets?.get(n.id) ?? 0), idx: i };
  }
  positioned.sort((a, b) => a.node.x - b.node.x);

  const adj = buildAdjacency(nodes, edges);

  // Fast binary-search intermediate node lookup preserving original `nodes` order
  const getIntermediateNodesFast = (n1: PedigreeNode, n2: PedigreeNode): PedigreeNode[] => {
    const y1 = n1.y + (parentOffsets?.get(n1.id) ?? 0);
    const y2 = n2.y + (parentOffsets?.get(n2.id) ?? 0);
    if (Math.abs(y1 - y2) > ROW_TOLERANCE) return [];

    const minX = Math.min(n1.x, n2.x);
    const maxX = Math.max(n1.x, n2.x);
    const loBound = minX + 5;
    const hiBound = maxX - 5;
    if (loBound >= hiBound) return [];

    let lo = 0;
    let hi = positioned.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (positioned[mid]!.node.x <= loBound) lo = mid + 1;
      else hi = mid;
    }

    const matches: PositionedNode[] = [];
    for (let i = lo; i < positioned.length; i++) {
      const item = positioned[i]!;
      if (item.node.x >= hiBound) break;
      if (item.node.id === n1.id || item.node.id === n2.id) continue;
      if (Math.abs(item.effY - y1) <= ROW_TOLERANCE) {
        matches.push(item);
      }
    }
    if (matches.length <= 1) return matches.map((m) => m.node);
    matches.sort((a, b) => a.idx - b.idx);
    return matches.map((m) => m.node);
  };

  // Precompute per-node label height and below-annotation bottoms once
  const labelWithCfgCache = new Map<string, number>();
  const labelNoCfgCache = new Map<string, number>();
  const getLabelHWithCfg = (n: PedigreeNode): number => {
    let v = labelWithCfgCache.get(n.id);
    if (v === undefined) {
      v = computeLabelBelowHeight(n, showAutoLabels ? autoLabels?.get(n.id) : undefined, config);
      labelWithCfgCache.set(n.id, v);
    }
    return v;
  };
  const getLabelHNoCfg = (n: PedigreeNode): number => {
    let v = labelNoCfgCache.get(n.id);
    if (v === undefined) {
      v = computeLabelBelowHeight(n, showAutoLabels ? autoLabels?.get(n.id) : undefined, undefined);
      labelNoCfgCache.set(n.id, v);
    }
    return v;
  };

  const annBottomByNodeWithCfg = new Map<string, number>();
  const annBottomByNodeNoCfg = new Map<string, number>();
  if (annotations.length > 0) {
    const annsByNode = new Map<string, PedigreeAnnotation[]>();
    for (const ann of annotations) {
      if (ann.position === "below" && !ann.hidden) {
        let list = annsByNode.get(ann.nodeId);
        if (!list) {
          list = [];
          annsByNode.set(ann.nodeId, list);
        }
        list.push(ann);
      }
    }
    for (const [nid, anns] of annsByNode) {
      const p = nodeMap.get(nid);
      if (!p) continue;
      const pOff = parentOffsets?.get(nid) ?? 0;

      const calcBottom = (labelH: number): number => {
        let stackY = p.y + pOff + S / 2 + labelH + 4;
        let maxB = -Infinity;
        for (const ann of anns) {
          const boxH = (ann.fontSize ?? 12) + 8;
          const bottom = stackY + boxH;
          if (bottom > maxB) maxB = bottom;
          stackY += boxH + 5;
        }
        return maxB;
      };

      annBottomByNodeWithCfg.set(nid, calcBottom(getLabelHWithCfg(p)));
      annBottomByNodeNoCfg.set(nid, calcBottom(getLabelHNoCfg(p)));
    }
  }

  // Partition edges and collect parent IDs + couple lookup + loop edge candidates
  const parentNodeIds = new Set<string>();
  const pcEdges: PedigreeEdge[] = [];
  const pcTwinMap = new Map<string, string>();
  const twinMetaByChild = new Map<string, { twinGroup: string; twinType?: "m" | "d" }>();
  const coupleEdgeByPair = new Map<string, PedigreeEdge>();

  interface RawLoopEdge {
    edge: PedigreeEdge;
    sNode: PedigreeNode;
    tNode: PedigreeNode;
    left: PedigreeNode;
    right: PedigreeNode;
    leftX: number;
    rightX: number;
    sy: number;
    ty: number;
    intermediates: PedigreeNode[];
  }
  const rawLoopEdges: RawLoopEdge[] = [];

  for (const e of edges) {
    if (e.type === "parent-child") {
      pcEdges.push(e);
      parentNodeIds.add(e.sourceId);
      if (e.twinGroup) {
        pcTwinMap.set(e.targetId, e.twinGroup);
        twinMetaByChild.set(e.targetId, { twinGroup: e.twinGroup, twinType: e.twinType });
      }
      continue;
    }

    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) continue;

    if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      const pairKey = e.sourceId < e.targetId ? `${e.sourceId}|${e.targetId}` : `${e.targetId}|${e.sourceId}`;
      if (!coupleEdgeByPair.has(pairKey)) coupleEdgeByPair.set(pairKey, e);
    }

    const sy = sNode.y + (parentOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (parentOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - ty) > ROW_TOLERANCE) continue;

    const intermediates = getIntermediateNodesFast(sNode, tNode);
    if (intermediates.length === 0) continue;

    const [left, right] = sNode.x <= tNode.x ? [sNode, tNode] : [tNode, sNode];
    rawLoopEdges.push({
      edge: e,
      sNode,
      tNode,
      left,
      right,
      leftX: left.x,
      rightX: right.x,
      sy,
      ty,
      intermediates,
    });
  }

  // Greedy track allocation per row Y (memoized by rowY & matching edge subset)
  const loopTrackCacheByRowKey = new Map<number, { trackMap: Map<string, number>; maxTrack: number }>();
  const getLoopTracksForRow = (rowY: number): { trackMap: Map<string, number>; maxTrack: number } => {
    const qKey = Math.round(rowY * 100);
    const cached = loopTrackCacheByRowKey.get(qKey);
    if (cached) return cached;

    const matching: Array<{ id: string; minX: number; maxX: number }> = [];
    for (const le of rawLoopEdges) {
      if (Math.abs(le.sy - rowY) <= ROW_TOLERANCE && Math.abs(le.ty - rowY) <= ROW_TOLERANCE) {
        matching.push({ id: le.edge.id, minX: le.leftX, maxX: le.rightX });
      }
    }
    const res = matching.length > 0 ? greedyLoopTracksForCandidates(matching) : { trackMap: new Map(), maxTrack: 0 };
    loopTrackCacheByRowKey.set(qKey, res);
    return res;
  };

  const loopEdgesList: LoopEdgeRoutingInfo[] = [];
  const loopEdgeById = new Map<string, LoopEdgeRoutingInfo>();
  for (const le of rawLoopEdges) {
    const { trackMap } = getLoopTracksForRow(le.sy);
    const trackIndex = trackMap.get(le.edge.id) ?? 0;

    let maxBottomWithCfg = -Infinity;
    let maxBottomNoCfg = -Infinity;
    let maxAnnWithCfg = -Infinity;

    const checkNode = (n: PedigreeNode) => {
      const nOff = parentOffsets?.get(n.id) ?? 0;
      const bCfg = n.y + nOff + S / 2 + getLabelHWithCfg(n);
      const bNoCfg = n.y + nOff + S / 2 + getLabelHNoCfg(n);
      if (bCfg > maxBottomWithCfg) maxBottomWithCfg = bCfg;
      if (bNoCfg > maxBottomNoCfg) maxBottomNoCfg = bNoCfg;
      const annB = annBottomByNodeWithCfg.get(n.id);
      if (annB !== undefined && annB > maxAnnWithCfg) maxAnnWithCfg = annB;
    };

    checkNode(le.left);
    checkNode(le.right);
    for (const inter of le.intermediates) {
      checkNode(inter);
    }

    const baseDropY = Math.max(maxBottomWithCfg, maxAnnWithCfg) + 12;
    const baseDropHoriz = maxBottomWithCfg + 12;
    const baseDropVert = maxBottomNoCfg + 12;

    const info: LoopEdgeRoutingInfo = {
      edge: le.edge,
      left: le.left,
      right: le.right,
      leftX: le.leftX,
      rightX: le.rightX,
      sy: le.sy,
      ty: le.ty,
      intermediateNodes: le.intermediates,
      trackIndex,
      baseDropY,
      yDrop: baseDropY + trackIndex * 8,
      yDropForHorizCross: baseDropHoriz + trackIndex * 8,
      yDropForVertCross: baseDropVert + trackIndex * 8,
    };
    loopEdgesList.push(info);
    loopEdgeById.set(le.edge.id, info);
  }

  // Group families once from pcEdges
  const childParents = new Map<string, string[]>();
  for (const e of pcEdges) {
    let list = childParents.get(e.targetId);
    if (!list) {
      list = [];
      childParents.set(e.targetId, list);
    }
    list.push(e.sourceId);
  }
  const rawFamilies: FamilyGroup[] = groupFamiliesByParents(childParents);

  const sibTrackCacheByRowKey = new Map<number, { trackMap: Map<string, number>; maxTrack: number }>();
  const getSibTracksForChildY = (targetChildY: number): { trackMap: Map<string, number>; maxTrack: number } => {
    const qKey = Math.round(targetChildY * 100);
    const cached = sibTrackCacheByRowKey.get(qKey);
    if (cached) return cached;

    const childParentsRow = new Map<string, string[]>();
    for (const e of pcEdges) {
      const cNode = nodeMap.get(e.targetId);
      if (!cNode) continue;
      const cy = cNode.y + (childOffsets?.get(e.targetId) ?? 0);
      if (Math.abs(cy - targetChildY) > ROW_TOLERANCE) continue;
      let list = childParentsRow.get(e.targetId);
      if (!list) {
        list = [];
        childParentsRow.set(e.targetId, list);
      }
      list.push(e.sourceId);
    }
    const rowFamilies = groupFamiliesByParents(childParentsRow);
    if (rowFamilies.length <= 1) {
      const emptyRes = { trackMap: new Map<string, number>(), maxTrack: 0 };
      sibTrackCacheByRowKey.set(qKey, emptyRes);
      return emptyRes;
    }

    const intervals: Array<{ key: string; minX: number; maxX: number }> = [];
    for (const rf of rowFamilies) {
      const famChildren = rf.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
      if (famChildren.length === 0) continue;
      const { barXs } = computeBarXsFromTwins(famChildren, pcTwinMap);
      const parents = rf.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
      if (parents.length > 0) {
        const parentCenter = parents.length === 2 ? (parents[0]!.x + parents[1]!.x) / 2 : parents[0]!.x;
        barXs.push(parentCenter);
      }
      if (barXs.length === 0) continue;
      intervals.push({
        key: [...rf.parentIds].sort().join("|"),
        minX: Math.min(...barXs),
        maxX: Math.max(...barXs),
      });
    }

    const res = greedySibshipTracksForIntervals(intervals);
    sibTrackCacheByRowKey.set(qKey, res);
    return res;
  };

  // Sibling track solver variant using parentOffsets as childOffsets (used by vertical/horizontal crossing helpers)
  const getSibTracksWithParentOffsets = (targetChildY: number): { trackMap: Map<string, number>; maxTrack: number } => {
    if (childOffsets === parentOffsets) {
      return getSibTracksForChildY(targetChildY);
    }
    const childParentsRow = new Map<string, string[]>();
    for (const e of pcEdges) {
      const cNode = nodeMap.get(e.targetId);
      if (!cNode) continue;
      const cy = cNode.y + (parentOffsets?.get(e.targetId) ?? 0);
      if (Math.abs(cy - targetChildY) > ROW_TOLERANCE) continue;
      let list = childParentsRow.get(e.targetId);
      if (!list) {
        list = [];
        childParentsRow.set(e.targetId, list);
      }
      list.push(e.sourceId);
    }
    const rowFamilies = groupFamiliesByParents(childParentsRow);
    if (rowFamilies.length <= 1) return { trackMap: new Map(), maxTrack: 0 };
    const intervals: Array<{ key: string; minX: number; maxX: number }> = [];
    for (const rf of rowFamilies) {
      const famChildren = rf.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
      if (famChildren.length === 0) continue;
      const { barXs } = computeBarXsFromTwins(famChildren, pcTwinMap);
      const parents = rf.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
      if (parents.length > 0) {
        barXs.push(parents.length === 2 ? (parents[0]!.x + parents[1]!.x) / 2 : parents[0]!.x);
      }
      if (barXs.length === 0) continue;
      intervals.push({
        key: [...rf.parentIds].sort().join("|"),
        minX: Math.min(...barXs),
        maxX: Math.max(...barXs),
      });
    }
    return greedySibshipTracksForIntervals(intervals);
  };

  const dropHeight = config?.sibshipDropHeight ?? 30;
  const familiesList: FamilyRoutingInfo[] = [];
  const familyByKey = new Map<string, FamilyRoutingInfo>();

  for (const fam of rawFamilies) {
    const famKey = [...fam.parentIds].sort().join("|");
    const parents = fam.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    const children = fam.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    if (parents.length === 0 || children.length === 0) continue;

    let coupleEdge: PedigreeEdge | undefined;
    let intermediateNodes: PedigreeNode[] = [];
    if (fam.parentIds.length === 2) {
      const pA = fam.parentIds[0]!;
      const pB = fam.parentIds[1]!;
      const pairKey = pA < pB ? `${pA}|${pB}` : `${pB}|${pA}`;
      coupleEdge = coupleEdgeByPair.get(pairKey);
      if (parents.length === 2) {
        intermediateNodes = getIntermediateNodesFast(parents[0]!, parents[1]!);
      }
    }

    let maxNodeBottomWithCfg = -Infinity;
    let maxNodeBottomNoCfg = -Infinity;
    let maxAnnWithCfg = -Infinity;
    let maxAnnNoCfg = -Infinity;

    const consider = (n: PedigreeNode) => {
      const nOff = parentOffsets?.get(n.id) ?? 0;
      const bCfg = n.y + nOff + S / 2 + getLabelHWithCfg(n);
      const bNoCfg = n.y + nOff + S / 2 + getLabelHNoCfg(n);
      if (bCfg > maxNodeBottomWithCfg) maxNodeBottomWithCfg = bCfg;
      if (bNoCfg > maxNodeBottomNoCfg) maxNodeBottomNoCfg = bNoCfg;
      const aCfg = annBottomByNodeWithCfg.get(n.id);
      const aNoCfg = annBottomByNodeNoCfg.get(n.id);
      if (aCfg !== undefined && aCfg > maxAnnWithCfg) maxAnnWithCfg = aCfg;
      if (aNoCfg !== undefined && aNoCfg > maxAnnNoCfg) maxAnnNoCfg = aNoCfg;
    };

    for (const p of parents) consider(p);
    for (const inter of intermediateNodes) consider(inter);

    const maxBottomWithAnn = Math.max(maxNodeBottomWithCfg, maxAnnWithCfg);
    const maxBottomVert = Math.max(maxNodeBottomNoCfg, maxAnnNoCfg);

    const rowY = parents[0]!.y + (parentOffsets?.get(parents[0]!.id) ?? 0);
    const { maxTrack: maxLoopTrackOnRow } = getLoopTracksForRow(rowY);

    const firstChild = children[0]!;
    const sibChildY = firstChild.y + (childOffsets?.get(firstChild.id) ?? 0);
    const sibRes = getSibTracksForChildY(sibChildY);
    const track = sibRes.trackMap.get(famKey) ?? 0;
    const maxTrack = sibRes.maxTrack;

    const sibParentOffsetChildY = firstChild.y + (parentOffsets?.get(firstChild.id) ?? 0);
    const sibResPO =
      sibRes && sibParentOffsetChildY === sibChildY && childOffsets === parentOffsets
        ? sibRes
        : getSibTracksWithParentOffsets(sibParentOffsetChildY);
    const trackPO = sibResPO.trackMap.get(famKey) ?? 0;
    const maxTrackPO = sibResPO.maxTrack;

    let childTopY = Infinity;
    let childTopYWithParentOffsets = Infinity;
    for (const c of children) {
      const cy = c.y + (childOffsets?.get(c.id) ?? 0) - S / 2;
      const cyPO = c.y + (parentOffsets?.get(c.id) ?? 0) - S / 2;
      if (cy < childTopY) childTopY = cy;
      if (cyPO < childTopYWithParentOffsets) childTopYWithParentOffsets = cyPO;
    }

    const sibshipBarY = Math.max(
      childTopY - dropHeight - track * 12,
      maxBottomWithAnn + 22 + maxLoopTrackOnRow * 8 + (maxTrack - track) * 12,
    );
    const barYForHorizCross = Math.max(
      childTopYWithParentOffsets - 30 - trackPO * 12,
      maxNodeBottomWithCfg + 22 + maxLoopTrackOnRow * 8 + (maxTrackPO - trackPO) * 12,
    );
    const barYForVertCross = Math.max(
      childTopYWithParentOffsets - 30 - trackPO * 12,
      maxBottomVert + 22 + maxLoopTrackOnRow * 8 + (maxTrackPO - trackPO) * 12,
    );

    const twinMap = new Map<string, { twinGroup: string; twinType?: "m" | "d" }>();
    for (const c of children) {
      const tm = twinMetaByChild.get(c.id);
      if (tm) twinMap.set(c.id, tm);
    }

    const { barXs, twinGroups, twinChildIds } = computeBarXsFromTwins(children, pcTwinMap);
    const minChildX = barXs.length > 0 ? Math.min(...barXs) : 0;
    const maxChildX = barXs.length > 0 ? Math.max(...barXs) : 0;

    let midXForHorizCross = 0;
    let coupleYForHorizCross = 0;
    let midParentX = 0;
    if (parents.length >= 2) {
      const sortedParents = parents[0]!.x <= parents[1]!.x ? [parents[0]!, parents[1]!] : [parents[1]!, parents[0]!];
      const p1 = sortedParents[0]!;
      const p2 = sortedParents[1]!;
      midXForHorizCross = (p1.x + S / 2 + p2.x - S / 2) / 2;
      midParentX = (parents[0]!.x + parents[1]!.x) / 2;
      const loopInfo = coupleEdge ? loopEdgeById.get(coupleEdge.id) : undefined;
      coupleYForHorizCross =
        intermediateNodes.length > 0
          ? maxNodeBottomWithCfg + 12 + (loopInfo ? loopInfo.trackIndex : 0) * 8
          : (p1.y + (parentOffsets?.get(p1.id) ?? 0) + p2.y + (parentOffsets?.get(p2.id) ?? 0)) / 2;
    } else {
      midXForHorizCross = parents[0]!.x;
      midParentX = parents[0]!.x;
      coupleYForHorizCross = parents[0]!.y + (parentOffsets?.get(parents[0]!.id) ?? 0) + S / 2;
    }

    const barLeft = Math.min(midParentX, minChildX);
    const barRight = Math.max(midParentX, maxChildX);
    const childCenter = (minChildX + maxChildX) / 2;
    const isStepped = barXs.length > 0 && (midParentX < minChildX || midParentX > maxChildX);

    const famInfo: FamilyRoutingInfo = {
      key: famKey,
      parentIds: fam.parentIds,
      childIds: fam.childIds,
      parents,
      children,
      coupleEdge,
      intermediateNodes,
      maxNodeBottom: maxNodeBottomWithCfg,
      maxAnnBottom: maxAnnWithCfg,
      maxBottom: maxBottomWithAnn,
      track,
      maxTrack,
      maxLoopTrackOnRow,
      sibshipBarY,
      barYForHorizCross,
      barYForVertCross,
      midXForHorizCross,
      coupleYForHorizCross,
      midParentX,
      hasBarXs: barXs.length > 0,
      barLeft,
      barRight,
      childCenter,
      isStepped,
      twinMap,
      twinGroups,
      twinChildIds,
    };

    familiesList.push(famInfo);
    familyByKey.set(famKey, famInfo);
  }

  return {
    nodeMap,
    adj,
    parentNodeIds,
    getIntermediateNodes: getIntermediateNodesFast,
    getLoopEdgeInfo: (edgeId) => loopEdgeById.get(edgeId),
    getMaxLoopTrackOnRow: (rowY) => getLoopTracksForRow(rowY).maxTrack,
    getSibshipGroupTrackAndMax: (parentIds, childIds) => {
      const fam = familyByKey.get([...parentIds].sort().join("|"));
      if (fam) return { track: fam.track, maxTrack: fam.maxTrack };
      const c = childIds[0] ? nodeMap.get(childIds[0]) : undefined;
      if (!c) return { track: 0, maxTrack: 0 };
      const res = getSibTracksForChildY(c.y + (childOffsets?.get(c.id) ?? 0));
      const key = [...parentIds].sort().join("|");
      return { track: res.trackMap.get(key) ?? 0, maxTrack: res.maxTrack };
    },
    getFamilyInfo: (parentIds) => familyByKey.get([...parentIds].sort().join("|")),
    getHorizontalCrossingXs: (edgeId, yDrop, leftX, rightX) => {
      const own = loopEdgeById.get(edgeId);
      if (!own) return [];
      const targetY = own.sy;
      const crossXs: number[] = [];

      for (const other of loopEdgesList) {
        if (other.edge.id === edgeId) continue;
        if (Math.abs(other.sy - targetY) > ROW_TOLERANCE || Math.abs(other.ty - targetY) > ROW_TOLERANCE) continue;
        const nodeY = targetY + S / 2;
        const minVal = Math.min(nodeY, other.yDropForHorizCross);
        const maxVal = Math.max(nodeY, other.yDropForHorizCross);
        if (yDrop > minVal && yDrop < maxVal) {
          if (other.leftX > leftX + 5 && other.leftX < rightX - 5) crossXs.push(other.leftX);
          if (other.rightX > leftX + 5 && other.rightX < rightX - 5) crossXs.push(other.rightX);
        }
      }

      for (const fam of familiesList) {
        const py = fam.parents[0]!.y + (parentOffsets?.get(fam.parents[0]!.id) ?? 0);
        if (Math.abs(py - targetY) > ROW_TOLERANCE) continue;
        if (fam.midXForHorizCross > leftX + 5 && fam.midXForHorizCross < rightX - 5) {
          if (yDrop > fam.coupleYForHorizCross && yDrop < fam.barYForHorizCross) {
            crossXs.push(fam.midXForHorizCross);
          }
        }
      }

      if (crossXs.length <= 1) return crossXs;
      return Array.from(new Set(crossXs)).sort((a, b) => a - b);
    },
    getVerticalCrossingYs: (midX, topY, bottomY, ownEdgeId) => {
      const crossYs: number[] = [];

      for (const le of loopEdgesList) {
        if (le.edge.id === ownEdgeId) continue;
        if (midX < le.leftX - 1 || midX > le.rightX + 1) continue;
        const yDrop = le.yDropForVertCross;
        if (yDrop > topY + 5 && yDrop < bottomY - 5) {
          crossYs.push(yDrop);
        }
      }

      for (const fam of familiesList) {
        if (!fam.hasBarXs) continue;
        if (midX > fam.barLeft + 1 && midX < fam.barRight - 1) {
          if (fam.barYForVertCross > topY + 5 && fam.barYForVertCross < bottomY - 5) {
            crossYs.push(fam.barYForVertCross);
          }
        }
        if (fam.isStepped) {
          const stepY = fam.barYForVertCross - 15;
          const stepLeft = Math.min(fam.midParentX, fam.childCenter);
          const stepRight = Math.max(fam.midParentX, fam.childCenter);
          if (midX > stepLeft + 1 && midX < stepRight - 1) {
            if (stepY > topY + 5 && stepY < bottomY - 5) {
              crossYs.push(stepY);
            }
          }
        }
      }

      if (crossYs.length <= 1) return crossYs;
      return Array.from(new Set(crossYs)).sort((a, b) => a - b);
    },
  };
}
