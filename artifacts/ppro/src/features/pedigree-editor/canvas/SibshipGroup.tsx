import { memo, useMemo } from "react";
import { BentLineHighlight } from "./BentLineHighlight";
import {
  getIntermediateNodes,
  computeLabelBelowHeight,
  computeAnnotationMaxBottom,
  computeEdgeLoopTrack,
  computeMaxLoopTrackOnRow,
  computeVerticalCrossingYCoordinates,
  computeCrossingXCoordinates,
  computeSibshipGroupTrackAndMax,
  type CanvasRoutingConfig,
  type CanvasRoutingIndex,
} from "./canvasUtils";
import type { PedigreeNode, PedigreeAnnotation, PedigreeEdge } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { BentLineTarget } from "@/features/pedigree-editor/hooks/use-bent-line-fixes";
import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { ROW_TOLERANCE } from "@/lib/layout-engine";
import { buildGenerations, groupFamiliesByParents } from "@/lib/layout-shared";
import { isOutsideBar } from "@/lib/straighten-drops";

const MIN_BAR_CHILD_GAP = 30;

function buildVerticalPathWithBridges(
  x: number,
  startY: number,
  endY: number,
  crossingYs: number[],
  radius = 6,
): string {
  if (crossingYs.length === 0) {
    return `M ${x} ${startY} L ${x} ${endY}`;
  }
  let d = `M ${x} ${startY}`;
  let lastY = startY;
  for (const cy of crossingYs) {
    if (cy - radius < lastY + 10) {
      const h = cy + radius - lastY;
      const ry = h / 2;
      d += ` A ${radius} ${ry} 0 0 1 ${x} ${cy + radius}`;
    } else {
      d += ` L ${x} ${cy - radius} A ${radius} ${radius} 0 0 1 ${x} ${cy + radius}`;
    }
    lastY = cy + radius;
  }
  d += ` L ${x} ${endY}`;
  return d;
}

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
  config?: CanvasRoutingConfig,
): Map<string, number> {
  const result = new Map<string, number>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const children = childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (children.length === 0) return result;

  const childTopY = Math.min(...children.map((c) => c.y)) - nodeSize / 2;

  // Find intermediate nodes if there are exactly 2 parents
  const intermediateNodeIds: string[] = [];
  if (parentIds.length === 2) {
    const p1 = nodeMap.get(parentIds[0]!);
    const p2 = nodeMap.get(parentIds[1]!);
    if (p1 && p2) {
      const intermediates = getIntermediateNodes(p1, p2, nodes, parentOffsets);
      for (const n of intermediates) {
        intermediateNodeIds.push(n.id);
      }
    }
  }

  const maxAnnBottom = computeAnnotationMaxBottom(
    [...parentIds, ...intermediateNodeIds],
    annotations,
    nodeMap,
    nodeSize,
    showAutoLabels,
    autoLabels,
    parentOffsets,
    config,
  );

  let maxNodeBottom = -Infinity;
  for (const n of [...parentIds, ...intermediateNodeIds]
    .map((id) => nodeMap.get(id))
    .filter((node): node is PedigreeNode => !!node)) {
    const nOff = parentOffsets?.get(n.id) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
    const labelH = computeLabelBelowHeight(n, autoLabel, config);
    const bottom = n.y + nOff + nodeSize / 2 + labelH;
    maxNodeBottom = Math.max(maxNodeBottom, bottom);
  }

  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);

  const p1 = parentIds.length > 0 ? nodeMap.get(parentIds[0]!) : undefined;
  const rowY = p1 ? p1.y + (parentOffsets?.get(p1.id) ?? 0) : 0;
  const maxTrackIndex = edges ? computeMaxLoopTrackOnRow(rowY, edges, nodes, parentOffsets) : 0;

  const { track: sibTrack, maxTrack: maxSibTrack } = edges
    ? computeSibshipGroupTrackAndMax(parentIds, childIds, edges, nodes, parentOffsets)
    : { track: 0, maxTrack: 0 };
  const dropHeight = config?.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;
  const idealBarY = childTopY - dropHeight - sibTrack * 12;
  const minRequiredBarY = maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12;
  const barY = Math.max(idealBarY, minRequiredBarY);
  const ABSOLUTE_MIN_GAP = dropHeight;
  const delta = Math.max(0, barY + ABSOLUTE_MIN_GAP - childTopY);

  if (delta > 0) {
    for (const c of children) result.set(c.id, delta);
  }
  return result;
}

/**
 * Computes visual render Y offsets for all descendant families using topological
 * generation order and bounded fixed-point relaxation across parent-child and
 * couple edges. Guarantees that dragging any ancestor downward dynamically shifts
 * every descendant generation (children, spouses, grandchildren, etc.) together.
 */
export function computeFamilyRenderOffsets(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  annotations: PedigreeAnnotation[],
  nodeSize: number,
  showAutoLabels: boolean,
  autoLabels?: Map<string, string>,
  config?: CanvasRoutingConfig,
): Map<string, number> {
  const offsets = new Map<string, number>();
  const pcEdges: PedigreeEdge[] = [];
  const coupleEdges: PedigreeEdge[] = [];
  const childParents = new Map<string, string[]>();
  const pcTwinMap = new Map<string, string>();

  for (const e of edges) {
    if (e.type === "parent-child") {
      pcEdges.push(e);
      if (e.twinGroup) pcTwinMap.set(e.targetId, e.twinGroup);
      let list = childParents.get(e.targetId);
      if (!list) {
        list = [];
        childParents.set(e.targetId, list);
      }
      list.push(e.sourceId);
    } else if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      coupleEdges.push(e);
    }
  }

  const familyList = groupFamiliesByParents(childParents);
  if (familyList.length === 0) return offsets;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const genOf = buildGenerations(nodes, edges);

  const sortedFamilies = [...familyList].sort((a, b) => {
    const aGen = a.parentIds[0] !== undefined ? (genOf.get(a.parentIds[0]) ?? 0) : 0;
    const bGen = b.parentIds[0] !== undefined ? (genOf.get(b.parentIds[0]) ?? 0) : 0;
    if (aGen !== bGen) return aGen - bGen;
    const aParent = a.parentIds[0] ? nodeMap.get(a.parentIds[0]) : null;
    const bParent = b.parentIds[0] ? nodeMap.get(b.parentIds[0]) : null;
    return (aParent?.y ?? 0) - (bParent?.y ?? 0);
  });

  // Precompute per-node label height and below-annotations once across all relaxation passes
  const labelHeightByNode = new Map<string, number>();
  const getLabelHeight = (n: PedigreeNode): number => {
    let h = labelHeightByNode.get(n.id);
    if (h === undefined) {
      h = computeLabelBelowHeight(n, showAutoLabels ? autoLabels?.get(n.id) : undefined, config);
      labelHeightByNode.set(n.id, h);
    }
    return h;
  };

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

  const positionedByX = nodes.map((node, idx) => ({ node, idx })).sort((a, b) => a.node.x - b.node.x);
  const nonPcEdges = edges.filter((e) => e.type !== "parent-child");
  const dropHeight = config?.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;

  const preparedFamilies = sortedFamilies.map((fam) => {
    const key = [...fam.parentIds].sort().join("|");
    const parents = fam.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    const children = fam.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
    const childTopY = children.length > 0 ? Math.min(...children.map((c) => c.y)) - nodeSize / 2 : 0;

    // Precompute sibship bar X interval once (parents/children X coordinates do not change across Y offset passes)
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
    const barXs = [...children.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x), ...twinDropMidXs];
    if (parents.length > 0) {
      barXs.push(parents.length === 2 ? (parents[0]!.x + parents[1]!.x) / 2 : parents[0]!.x);
    }

    return {
      key,
      fam,
      parents,
      children,
      childTopY,
      hasBarXs: barXs.length > 0,
      minBarX: barXs.length > 0 ? Math.min(...barXs) : 0,
      maxBarX: barXs.length > 0 ? Math.max(...barXs) : 0,
    };
  });

  // Note: `sibTrack` matching computeFamilyChildYOffset uses node.y (no childOffsets passed to computeSibshipGroupTrackAndMax)
  const sibTrackByKey = new Map<string, { track: number; maxTrack: number }>();
  if (preparedFamilies.length > 1) {
    const childRowCache = new Map<number, Map<string, { track: number; maxTrack: number }>>();
    for (const pf of preparedFamilies) {
      const firstChild = pf.children[0];
      if (!firstChild) continue;
      const cy = firstChild.y;
      const qY = Math.round(cy * 100);
      let rowTracks = childRowCache.get(qY);
      if (!rowTracks) {
        rowTracks = new Map();
        const intervals: Array<{ key: string; minX: number; maxX: number }> = [];
        for (const other of preparedFamilies) {
          const oc = other.children[0];
          if (oc && Math.abs(oc.y - cy) <= ROW_TOLERANCE && other.hasBarXs) {
            intervals.push({ key: other.key, minX: other.minBarX, maxX: other.maxBarX });
          }
        }
        if (intervals.length > 1) {
          intervals.sort((a, b) => a.minX - b.minX || a.maxX - a.minX - (b.maxX - b.minX));
          const trackMap = new Map<string, number>();
          let maxT = 0;
          for (const item of intervals) {
            let t = 0;
            while (true) {
              let conflict = false;
              for (const other of intervals) {
                if (
                  trackMap.get(other.key) === t &&
                  Math.max(item.minX, other.minX) <= Math.min(item.maxX, other.maxX) + 5
                ) {
                  conflict = true;
                  break;
                }
              }
              if (!conflict) {
                trackMap.set(item.key, t);
                if (t > maxT) maxT = t;
                break;
              }
              t++;
            }
          }
          for (const [k, t] of trackMap) {
            rowTracks.set(k, { track: t, maxTrack: maxT });
          }
        }
        childRowCache.set(qY, rowTracks);
      }
      const res = rowTracks.get(pf.key);
      if (res) sibTrackByKey.set(pf.key, res);
    }
  }

  const getFastIntermediates = (p1: PedigreeNode, p2: PedigreeNode): PedigreeNode[] => {
    const y1 = p1.y + (offsets.get(p1.id) ?? 0);
    const y2 = p2.y + (offsets.get(p2.id) ?? 0);
    if (Math.abs(y1 - y2) > ROW_TOLERANCE) return [];
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    if (minX + 5 >= maxX - 5) return [];
    const lowThresh = minX + 5;
    let lo = 0;
    let hi = positionedByX.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (positionedByX[mid]!.node.x <= lowThresh) lo = mid + 1;
      else hi = mid;
    }
    const out: PedigreeNode[] = [];
    for (let i = lo; i < positionedByX.length; i++) {
      const n = positionedByX[i]!.node;
      if (n.x >= maxX - 5) break;
      if (n.id === p1.id || n.id === p2.id) continue;
      const ny = n.y + (offsets.get(n.id) ?? 0);
      if (Math.abs(ny - y1) <= ROW_TOLERANCE) out.push(n);
    }
    return out;
  };

  const getMaxLoopTrackFast = (rowY: number): number => {
    const matching: Array<{ id: string; minX: number; maxX: number }> = [];
    for (const e of nonPcEdges) {
      const sNode = nodeMap.get(e.sourceId);
      const tNode = nodeMap.get(e.targetId);
      if (!sNode || !tNode) continue;
      const sy = sNode.y + (offsets.get(sNode.id) ?? 0);
      const ty = tNode.y + (offsets.get(tNode.id) ?? 0);
      if (Math.abs(sy - rowY) > ROW_TOLERANCE || Math.abs(ty - rowY) > ROW_TOLERANCE) continue;
      if (getFastIntermediates(sNode, tNode).length > 0) {
        matching.push({ id: e.id, minX: Math.min(sNode.x, tNode.x), maxX: Math.max(sNode.x, tNode.x) });
      }
    }
    if (matching.length === 0) return 0;
    matching.sort((a, b) => b.minX - a.minX || a.maxX - a.minX - (b.maxX - b.minX));
    const trackMap = new Map<string, number>();
    let maxTrack = 0;
    for (const item of matching) {
      let track = 0;
      while (true) {
        let conflict = false;
        for (const other of matching) {
          if (
            trackMap.get(other.id) === track &&
            Math.max(item.minX, other.minX) < Math.min(item.maxX, other.maxX) - 5
          ) {
            conflict = true;
            break;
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
    return maxTrack;
  };

  const maxPasses = Math.min(20, preparedFamilies.length + 4);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;

    for (const pf of preparedFamilies) {
      if (pf.children.length === 0) continue;

      const checkNodes: PedigreeNode[] = [...pf.parents];
      if (pf.parents.length === 2) {
        const inter = getFastIntermediates(pf.parents[0]!, pf.parents[1]!);
        for (const n of inter) checkNodes.push(n);
      }

      let maxNodeBottom = -Infinity;
      let maxAnnBottom = -Infinity;
      for (const n of checkNodes) {
        const nOff = offsets.get(n.id) ?? 0;
        const labelH = getLabelHeight(n);
        const bottom = n.y + nOff + nodeSize / 2 + labelH;
        if (bottom > maxNodeBottom) maxNodeBottom = bottom;

        const anns = annsByNode.get(n.id);
        if (anns) {
          let stackY = n.y + nOff + nodeSize / 2 + labelH + 4;
          for (const ann of anns) {
            const boxH = (ann.fontSize ?? 12) + 8;
            const annBot = stackY + boxH;
            if (annBot > maxAnnBottom) maxAnnBottom = annBot;
            stackY += boxH + 5;
          }
        }
      }

      const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
      const p1 = pf.parents[0];
      const rowY = p1 ? p1.y + (offsets.get(p1.id) ?? 0) : 0;
      const maxTrackIndex = nonPcEdges.length > 0 ? getMaxLoopTrackFast(rowY) : 0;
      const { track: sibTrack, maxTrack: maxSibTrack } = sibTrackByKey.get(pf.key) ?? { track: 0, maxTrack: 0 };

      const idealBarY = pf.childTopY - dropHeight - sibTrack * 12;
      const minRequiredBarY = maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12;
      const barY = Math.max(idealBarY, minRequiredBarY);
      const delta = Math.max(0, barY + dropHeight - pf.childTopY);

      if (delta > 0) {
        for (const c of pf.children) {
          const prev = offsets.get(c.id) ?? 0;
          if (delta > prev + 0.01) {
            offsets.set(c.id, delta);
            changed = true;
          }
        }
      }
    }

    // Keep same-row spouses horizontally aligned as offsets cascade across branches.
    let coupleChanged = true;
    let couplePass = 0;
    while (coupleChanged && couplePass < 4) {
      coupleChanged = false;
      couplePass++;
      for (const e of coupleEdges) {
        const uNode = nodeMap.get(e.sourceId);
        const vNode = nodeMap.get(e.targetId);
        if (uNode && vNode && Math.abs(uNode.y - vNode.y) < 30) {
          const uOff = offsets.get(e.sourceId) ?? 0;
          const vOff = offsets.get(e.targetId) ?? 0;
          if (Math.abs(uOff - vOff) > 0.01) {
            const maxOff = Math.max(uOff, vOff);
            offsets.set(e.sourceId, maxOff);
            offsets.set(e.targetId, maxOff);
            coupleChanged = true;
            changed = true;
          }
        }
      }
    }

    if (!changed) break;
  }

  return offsets;
}

interface DescentRenderCtx {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  annotations: PedigreeAnnotation[];
  parentOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  S: number;
  showAutoLabels: boolean;
  autoLabels?: Map<string, string>;
  showBridges: boolean;
  edgeArcRadius: number;
  barY: number;
  twinMap: Map<string, { twinGroup: string; twinType?: "m" | "d" }>;
  twinGroups: Map<string, PedigreeNode[]>;
  twinChildIds: Set<string>;
  routingIndex?: CanvasRoutingIndex;
}

function getBarXsForChildren(
  targetChildren: PedigreeNode[],
  twinGroups: Map<string, PedigreeNode[]>,
  twinChildIds: Set<string>,
): number[] {
  const targetIds = new Set(targetChildren.map((c) => c.id));
  const nonTwinXs = targetChildren.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x);
  const twinDropMidXs: number[] = [];
  for (const [, members] of twinGroups) {
    if (members.length >= 2 && members.some((m) => targetIds.has(m.id))) {
      const twinXs = members.map((m) => m.x);
      twinDropMidXs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
    }
  }
  return [...nonTwinXs, ...twinDropMidXs];
}

function getChildTopY(c: PedigreeNode, ctx: DescentRenderCtx): number {
  return c.y + (ctx.childOffsets?.get(c.id) ?? 0) - ctx.S / 2;
}

function queryVerticalCrossings(
  x: number,
  topY: number,
  bottomY: number,
  ctx: DescentRenderCtx,
  ownEdgeId?: string,
): number[] {
  if (!ctx.showBridges) return [];
  if (ctx.routingIndex) {
    return ctx.routingIndex.getVerticalCrossingYs(x, topY, bottomY, ownEdgeId);
  }
  return computeVerticalCrossingYCoordinates(
    x,
    topY,
    bottomY,
    ctx.edges,
    ctx.nodes,
    ctx.parentOffsets,
    ctx.S,
    ctx.showAutoLabels,
    ctx.autoLabels,
    ownEdgeId,
    ctx.annotations,
  );
}

function buildChildDropPaths(targetChildren: PedigreeNode[], ctx: DescentRenderCtx): string[] {
  const paths: string[] = [];
  const targetIds = new Set(targetChildren.map((c) => c.id));
  const TWIN_DROP = 16;

  for (const [, members] of ctx.twinGroups) {
    if (members.length < 2 || !members.some((m) => targetIds.has(m.id))) continue;
    const twinXs = members.map((m) => m.x).sort((a, b) => a - b);
    const twinMidX = twinXs.reduce((a, b) => a + b, 0) / twinXs.length;
    const dropY = ctx.barY + TWIN_DROP;
    const verticalCrossings = queryVerticalCrossings(twinMidX, ctx.barY, dropY, ctx);
    paths.push(buildVerticalPathWithBridges(twinMidX, ctx.barY, dropY, verticalCrossings, ctx.edgeArcRadius));
    for (const m of members) {
      paths.push(`M ${twinMidX} ${dropY} L ${m.x} ${getChildTopY(m, ctx)}`);
    }
    if (ctx.twinMap.get(members[0]!.id)?.twinType === "m") {
      const firstChild = members[0]!;
      const lastChild = members[members.length - 1]!;
      const twinBarY = (dropY + getChildTopY(firstChild, ctx)) / 2;
      paths.push(`M ${(twinMidX + firstChild.x) / 2} ${twinBarY} L ${(twinMidX + lastChild.x) / 2} ${twinBarY}`);
    }
  }

  for (const c of targetChildren) {
    if (ctx.twinChildIds.has(c.id)) continue;
    const cy = getChildTopY(c, ctx);
    const verticalCrossings = queryVerticalCrossings(c.x, ctx.barY, cy, ctx);
    paths.push(buildVerticalPathWithBridges(c.x, ctx.barY, cy, verticalCrossings, ctx.edgeArcRadius));
  }

  return paths;
}

function computeTwoParentAnchor(
  parents: PedigreeNode[],
  edgeType: "couple" | "consanguinity" | "divorced" | "separated",
  maxBottom: number,
  coupleYOffset: number,
  ctx: DescentRenderCtx,
  prebuiltCoupleEdge?: PedigreeEdge,
  prebuiltIntermediates?: PedigreeNode[],
): { anchorX: number; startY: number; coupleEdgeId?: string } {
  const sorted = parents[0]!.x <= parents[1]!.x ? [parents[0]!, parents[1]!] : [parents[1]!, parents[0]!];
  const p1 = sorted[0]!;
  const p2 = sorted[1]!;
  const intermediateNodes =
    prebuiltIntermediates ??
    (ctx.routingIndex
      ? ctx.routingIndex.getIntermediateNodes(p1, p2)
      : getIntermediateNodes(p1, p2, ctx.nodes, ctx.parentOffsets));
  const hasIntermediate = intermediateNodes.length > 0;
  const p1Off = ctx.parentOffsets?.get(p1.id) ?? 0;
  const p2Off = ctx.parentOffsets?.get(p2.id) ?? 0;
  const midX = (p1.x + ctx.S / 2 + p2.x - ctx.S / 2) / 2;
  const coupleEdge =
    prebuiltCoupleEdge ??
    ctx.edges.find(
      (e) =>
        (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
        ((e.sourceId === p1.id && e.targetId === p2.id) || (e.sourceId === p2.id && e.targetId === p1.id)),
    );
  const trackIndex =
    coupleEdge && hasIntermediate
      ? ctx.routingIndex
        ? (ctx.routingIndex.getLoopEdgeInfo(coupleEdge.id)?.trackIndex ?? 0)
        : computeEdgeLoopTrack(coupleEdge.id, ctx.edges, ctx.nodes, ctx.parentOffsets)
      : 0;
  const coupleY = hasIntermediate ? maxBottom + 12 + trackIndex * 8 : (p1.y + p1Off + p2.y + p2Off) / 2 + coupleYOffset;

  const hasBridgeAtMid =
    coupleEdge && hasIntermediate
      ? (ctx.routingIndex
          ? ctx.routingIndex.getHorizontalCrossingXs(coupleEdge.id, coupleY, Math.min(p1.x, p2.x), Math.max(p1.x, p2.x))
          : computeCrossingXCoordinates(
              coupleEdge,
              coupleY,
              Math.min(p1.x, p2.x),
              Math.max(p1.x, p2.x),
              ctx.edges,
              ctx.nodes,
              ctx.parentOffsets,
              ctx.S,
              ctx.showAutoLabels,
              ctx.autoLabels,
            )
        ).some((cx) => Math.abs(cx - midX) < 1)
      : false;
  const startY =
    (hasBridgeAtMid ? coupleY - 6 : coupleY) + (hasIntermediate && edgeType === "consanguinity" ? 1.75 : 0);
  return { anchorX: midX, startY, coupleEdgeId: coupleEdge?.id };
}

/** The same drawing data, with twin groups reduced to the given children. One child left is no twin. */
function withTwinsAmong(children: PedigreeNode[], ctx: DescentRenderCtx): DescentRenderCtx {
  const ids = new Set(children.map((c) => c.id));
  const twinGroups = new Map<string, PedigreeNode[]>();
  for (const [group, members] of ctx.twinGroups) {
    const kept = members.filter((m) => ids.has(m.id));
    if (kept.length >= 2) twinGroups.set(group, kept);
  }
  return { ...ctx, twinGroups, twinChildIds: new Set([...twinGroups.values()].flat().map((m) => m.id)) };
}

function buildDescentPaths(
  anchorX: number,
  startY: number,
  coupleEdgeId: string | undefined,
  targetChildren: PedigreeNode[],
  ctx: DescentRenderCtx,
  /** Everyone on the same sibling bar, when only some of them are drawn here. */
  wholeSibship: PedigreeNode[] = targetChildren,
): string[] {
  if (targetChildren.length === 0) return [];
  if (targetChildren.length === 1 && Math.abs(anchorX - targetChildren[0]!.x) < 1) {
    const c = targetChildren[0]!;
    const cy = getChildTopY(c, ctx);
    const verticalCrossings = queryVerticalCrossings(anchorX, startY, cy, ctx, coupleEdgeId);
    return [buildVerticalPathWithBridges(anchorX, startY, cy, verticalCrossings, ctx.edgeArcRadius)];
  }

  const allBarXs = getBarXsForChildren(targetChildren, ctx.twinGroups, ctx.twinChildIds);
  const barLeft = Math.min(...allBarXs);
  const barRight = Math.max(...allBarXs);
  const childCenter = (barLeft + barRight) / 2;
  const sibshipXs = getBarXsForChildren(wholeSibship, ctx.twinGroups, ctx.twinChildIds);
  const isStepped = isOutsideBar(anchorX, Math.min(...sibshipXs), Math.max(...sibshipXs));
  const dropEndY = isStepped ? ctx.barY - 15 : ctx.barY;
  const verticalCrossings = queryVerticalCrossings(anchorX, startY, dropEndY, ctx, coupleEdgeId);

  const paths: string[] = [
    buildVerticalPathWithBridges(anchorX, startY, dropEndY, verticalCrossings, ctx.edgeArcRadius),
  ];
  if (isStepped) {
    paths.push(`M ${anchorX} ${dropEndY} L ${childCenter} ${dropEndY} L ${childCenter} ${ctx.barY}`);
  }
  const barStart = isStepped ? barLeft : Math.min(barLeft, anchorX);
  const barEnd = isStepped ? barRight : Math.max(barRight, anchorX);
  paths.push(`M ${barStart} ${ctx.barY} L ${barEnd} ${ctx.barY}`, ...buildChildDropPaths(targetChildren, ctx));
  return paths;
}

function buildPlaceholderExtensionPaths(
  anchorX: number,
  confirmedChildren: PedigreeNode[],
  placeholderChildren: PedigreeNode[],
  ctx: DescentRenderCtx,
): string[] {
  if (placeholderChildren.length === 0) return [];
  const confXs = getBarXsForChildren(confirmedChildren, ctx.twinGroups, ctx.twinChildIds);
  const phXs = getBarXsForChildren(placeholderChildren, ctx.twinGroups, ctx.twinChildIds);
  const anchorRange = confXs.length > 0 ? confXs : [anchorX];
  const minConf = Math.min(...anchorRange, anchorX);
  const maxConf = Math.max(...anchorRange, anchorX);
  const minPh = Math.min(...phXs);
  const maxPh = Math.max(...phXs);

  const paths: string[] = [];
  if (minPh < minConf) paths.push(`M ${minPh} ${ctx.barY} L ${minConf} ${ctx.barY}`);
  if (maxPh > maxConf) paths.push(`M ${maxConf} ${ctx.barY} L ${maxPh} ${ctx.barY}`);
  paths.push(...buildChildDropPaths(placeholderChildren, ctx));
  return paths;
}

function renderSibshipElement(
  d: string,
  isPlaceholderEdge: boolean,
  stroke: string,
  sw: number,
  dash: string | undefined,
  onDoubleClick?: (e: React.MouseEvent) => void,
  onShowHint?: (req: CanvasHoverHintRequest) => void,
  onHideHint?: () => void,
  key?: string,
  /** The shape to use in exports, when it differs from the one on screen. */
  exportD?: string,
) {
  if (!onDoubleClick && !onShowHint) {
    return (
      <path
        key={key}
        d={d}
        data-export-d={exportD}
        data-placeholder-edge={isPlaceholderEdge ? "true" : undefined}
        opacity={isPlaceholderEdge ? 0.35 : undefined}
        fill="none"
        stroke={stroke}
        strokeWidth={sw}
        strokeDasharray={dash}
        strokeLinecap="square"
      />
    );
  }
  return (
    <g
      key={key}
      data-placeholder-edge={isPlaceholderEdge ? "true" : undefined}
      opacity={isPlaceholderEdge ? 0.35 : undefined}
    >
      <path
        d={d}
        data-export-d={exportD}
        fill="none"
        stroke={stroke}
        strokeWidth={sw}
        strokeDasharray={dash}
        strokeLinecap="square"
      />
      <path
        d={d}
        data-export-d={exportD}
        fill="none"
        stroke="transparent"
        strokeWidth={12}
        pointerEvents="stroke"
        style={{ cursor: onDoubleClick ? "pointer" : undefined }}
        onDoubleClick={(e) => {
          if (!onDoubleClick) return;
          e.stopPropagation();
          onHideHint?.();
          onDoubleClick(e);
        }}
        onMouseEnter={(e) => {
          onShowHint?.({
            text: "Double-click to adjust sibship lines",
            isQuickSettingsOnly: true,
            clientX: e.clientX,
            clientY: e.clientY,
          });
        }}
        onMouseLeave={() => onHideHint?.()}
      />
    </g>
  );
}

export const SibshipGroup = memo(function SibshipGroup({
  parentIds,
  childIds,
  nodes,
  edges = [],
  invalid,
  edgeType = "couple",
  annotations = [],
  showAutoLabels = false,
  autoLabels,
  parentOffsets,
  childOffsets,
  onDoubleClick,
  onShowHint,
  onHideHint,
  onBentLineOpen,
  effectivePlaceholderIds,
  routingIndex,
}: {
  parentIds: string[];
  childIds: string[];
  nodes: PedigreeNode[];
  edges?: PedigreeEdge[];
  invalid: boolean;
  edgeType?: "couple" | "consanguinity" | "divorced" | "separated";
  annotations?: PedigreeAnnotation[];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  parentOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onShowHint?: (req: CanvasHoverHintRequest) => void;
  onHideHint?: () => void;
  /** Marks this line when it is bent, and opens ways to fix it. */
  onBentLineOpen?: (target: BentLineTarget) => void;
  effectivePlaceholderIds?: ReadonlySet<string>;
  routingIndex?: CanvasRoutingIndex;
}) {
  const cfg = useCanvasConfig();
  const S = cfg.config.nodeSize;
  const edgeArcRadius = cfg.config.edgeArcRadius ?? 6;
  const showBridges = cfg.config.showEdgeBridges !== false;
  const stroke = invalid
    ? "hsl(var(--destructive))"
    : (cfg.config.edgeColor || "#000000").startsWith("hsl(")
      ? "hsl(var(--foreground) / 0.5)"
      : cfg.config.edgeColor || "#000000";
  const sw = invalid ? 2 : cfg.config.edgeWidthNormal;
  const dash = invalid ? "5 3" : undefined;

  const famInfo = useMemo(() => routingIndex?.getFamilyInfo(parentIds), [routingIndex, parentIds]);

  const fallbackNodeMap = useMemo(() => {
    if (routingIndex) return routingIndex.nodeMap;
    const map = new Map<string, PedigreeNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [routingIndex, nodes]);

  const parents = useMemo(
    () => famInfo?.parents ?? parentIds.map((id) => fallbackNodeMap.get(id)).filter((n): n is PedigreeNode => !!n),
    [famInfo, parentIds, fallbackNodeMap],
  );
  const children = useMemo(
    () => famInfo?.children ?? childIds.map((id) => fallbackNodeMap.get(id)).filter((n): n is PedigreeNode => !!n),
    [famInfo, childIds, fallbackNodeMap],
  );
  const intermediateNodes = useMemo(() => {
    if (famInfo) return famInfo.intermediateNodes;
    if (parents.length === 2) {
      return getIntermediateNodes(parents[0]!, parents[1]!, nodes, parentOffsets);
    }
    return [];
  }, [famInfo, parents, nodes, parentOffsets]);

  const maxAnnBottom = useMemo(() => {
    if (famInfo) return famInfo.maxAnnBottom;
    return computeAnnotationMaxBottom(
      [...parentIds, ...intermediateNodes.map((n) => n.id)],
      annotations,
      fallbackNodeMap,
      S,
      showAutoLabels,
      autoLabels,
      parentOffsets,
      cfg.config,
    );
  }, [
    famInfo,
    parentIds,
    intermediateNodes,
    annotations,
    fallbackNodeMap,
    S,
    showAutoLabels,
    autoLabels,
    parentOffsets,
    cfg.config,
  ]);

  const maxNodeBottom = useMemo(() => {
    if (famInfo) return famInfo.maxNodeBottom;
    let maxB = -Infinity;
    const idsToCheck = [...parentIds, ...intermediateNodes.map((n) => n.id)];
    for (const id of idsToCheck) {
      const n = fallbackNodeMap.get(id);
      if (!n) continue;
      const nOff = parentOffsets?.get(n.id) ?? 0;
      const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
      const labelH = computeLabelBelowHeight(n, autoLabel, cfg.config);
      const bottom = n.y + nOff + S / 2 + labelH;
      maxB = Math.max(maxB, bottom);
    }
    return maxB;
  }, [
    famInfo,
    parentIds,
    intermediateNodes,
    fallbackNodeMap,
    S,
    showAutoLabels,
    autoLabels,
    parentOffsets,
    cfg.config,
  ]);

  const twinMap = useMemo(() => {
    if (famInfo) return famInfo.twinMap;
    const map = new Map<string, { twinGroup: string; twinType?: "m" | "d" }>();
    for (const e of edges) {
      if (e.type === "parent-child" && e.twinGroup && childIds.includes(e.targetId)) {
        map.set(e.targetId, { twinGroup: e.twinGroup, twinType: e.twinType });
      }
    }
    return map;
  }, [famInfo, edges, childIds]);

  const twinGroups = useMemo(() => {
    if (famInfo) return famInfo.twinGroups;
    const groups = new Map<string, PedigreeNode[]>();
    for (const c of children) {
      const t = twinMap.get(c.id);
      if (t) {
        if (!groups.has(t.twinGroup)) groups.set(t.twinGroup, []);
        groups.get(t.twinGroup)!.push(c);
      }
    }
    return groups;
  }, [famInfo, children, twinMap]);

  const twinChildIds = useMemo(() => {
    if (famInfo) return famInfo.twinChildIds;
    const ids = new Set<string>();
    for (const [, members] of twinGroups) {
      if (members.length >= 2) {
        for (const m of members) ids.add(m.id);
      }
    }
    return ids;
  }, [famInfo, twinGroups]);

  if (parents.length === 0 || children.length === 0) return null;

  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
  const coupleYOffset = edgeType === "consanguinity" ? 3.5 : 0;

  let barY: number;
  if (famInfo) {
    barY = famInfo.sibshipBarY;
  } else {
    const childTopY = Math.min(...children.map((c) => c.y + (childOffsets?.get(c.id) ?? 0))) - S / 2;
    const rowY = parents[0] ? parents[0].y + (parentOffsets?.get(parents[0].id) ?? 0) : 0;
    const maxTrackIndex = routingIndex
      ? routingIndex.getMaxLoopTrackOnRow(rowY)
      : computeMaxLoopTrackOnRow(rowY, edges, nodes, parentOffsets);
    const { track: sibTrack, maxTrack: maxSibTrack } = routingIndex
      ? routingIndex.getSibshipGroupTrackAndMax(parentIds, childIds)
      : computeSibshipGroupTrackAndMax(parentIds, childIds, edges, nodes, parentOffsets, childOffsets);
    const dropHeight = cfg.config.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;
    barY = Math.max(
      childTopY - dropHeight - sibTrack * 12,
      maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
    );
  }

  const ctx: DescentRenderCtx = {
    nodes,
    edges,
    annotations,
    parentOffsets,
    childOffsets,
    S,
    showAutoLabels,
    autoLabels,
    showBridges,
    edgeArcRadius,
    barY,
    twinMap,
    twinGroups,
    twinChildIds,
    routingIndex,
  };

  const isPh = (n: PedigreeNode) =>
    effectivePlaceholderIds ? effectivePlaceholderIds.has(n.id) : Boolean(n.isPlaceholder);
  const confirmedParents = parents.filter((p) => !isPh(p));
  const confirmedChildren = children.filter((c) => !isPh(c));
  const placeholderChildren = children.filter((c) => isPh(c));

  const anchorBelow = (group: PedigreeNode[]): { anchorX: number; startY: number; coupleEdgeId?: string } =>
    group.length === 1
      ? { anchorX: group[0]!.x, startY: group[0]!.y + (parentOffsets?.get(group[0]!.id) ?? 0) + S / 2 }
      : computeTwoParentAnchor(
          group,
          edgeType,
          maxBottom,
          coupleYOffset,
          ctx,
          famInfo?.coupleEdge,
          famInfo?.intermediateNodes,
        );
  const anchor = anchorBelow(parents);

  // If all parents or all children are placeholders, the entire sibship belongs to placeholders.
  if (confirmedParents.length === 0 || confirmedChildren.length === 0) {
    const paths = buildDescentPaths(anchor.anchorX, anchor.startY, anchor.coupleEdgeId, children, ctx);
    return renderSibshipElement(paths.join(" "), true, stroke, sw, dash, onDoubleClick, onShowHint, onHideHint);
  }

  const confirmedPaths = buildDescentPaths(
    anchor.anchorX,
    anchor.startY,
    anchor.coupleEdgeId,
    confirmedChildren,
    ctx,
    children,
  );
  // Exports leave placeholders out, so there the line must start at a confirmed parent
  // and reach only confirmed children.
  const isComplete = confirmedParents.length === parents.length && placeholderChildren.length === 0;
  const exportAnchor = isComplete ? anchor : anchorBelow(confirmedParents);
  const exportPath = isComplete
    ? undefined
    : buildDescentPaths(
        exportAnchor.anchorX,
        exportAnchor.startY,
        exportAnchor.coupleEdgeId,
        confirmedChildren,
        withTwinsAmong(confirmedChildren, ctx),
      ).join(" ");
  const placeholderPaths = buildPlaceholderExtensionPaths(anchor.anchorX, confirmedChildren, placeholderChildren, ctx);

  const confirmedEl = renderSibshipElement(
    confirmedPaths.join(" "),
    false,
    stroke,
    sw,
    dash,
    onDoubleClick,
    onShowHint,
    onHideHint,
    "confirmed",
    exportPath,
  );
  // Unasked relatives have temporary positions, so their family is not marked.
  // Damaged imports can list more than two parents, and no layout can place those.
  const canBeMarked = isComplete && parents.length <= 2;
  const barXs = getBarXsForChildren(children, twinGroups, twinChildIds);
  if (onBentLineOpen && canBeMarked && isOutsideBar(anchor.anchorX, Math.min(...barXs), Math.max(...barXs))) {
    return (
      <>
        {confirmedEl}
        <BentLineHighlight
          d={confirmedPaths.join(" ")}
          onOpen={(at) => onBentLineOpen({ parentIds, childIds, ...at })}
          onDoubleClick={onDoubleClick}
          onShowHint={onShowHint}
          onHideHint={onHideHint}
        />
      </>
    );
  }
  if (placeholderPaths.length === 0) return confirmedEl;

  return (
    <>
      {confirmedEl}
      {renderSibshipElement(
        placeholderPaths.join(" "),
        true,
        stroke,
        sw,
        dash,
        onDoubleClick,
        onShowHint,
        onHideHint,
        "placeholder",
      )}
    </>
  );
});
