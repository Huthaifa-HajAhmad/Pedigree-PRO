import { useMemo } from "react";
import {
  getIntermediateNodes,
  computeLabelBelowHeight,
  computeAnnotationMaxBottom,
  computeEdgeLoopTrack,
  computeMaxLoopTrackOnRow,
  computeVerticalCrossingYCoordinates,
  computeCrossingXCoordinates,
  computeSibshipGroupTrackAndMax,
} from "./canvasUtils";
import type { PedigreeNode, PedigreeAnnotation, PedigreeEdge } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { buildGenerations, groupFamiliesByParents } from "@/lib/layout-shared";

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
  config?: any,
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
  config?: unknown,
): Map<string, number> {
  const offsets = new Map<string, number>();
  const pcEdges = edges.filter((e) => e.type === "parent-child");
  const childParents = new Map<string, string[]>();
  for (const e of pcEdges) {
    if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
    childParents.get(e.targetId)!.push(e.sourceId);
  }
  const familyList = groupFamiliesByParents(childParents);
  if (familyList.length === 0) return offsets;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const coupleEdges = edges.filter(
    (e) => e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated",
  );
  const genOf = buildGenerations(nodes, edges);

  const sortedFamilies = [...familyList].sort((a, b) => {
    const aGen = a.parentIds[0] !== undefined ? (genOf.get(a.parentIds[0]) ?? 0) : 0;
    const bGen = b.parentIds[0] !== undefined ? (genOf.get(b.parentIds[0]) ?? 0) : 0;
    if (aGen !== bGen) return aGen - bGen;
    const aParent = a.parentIds[0] ? nodeMap.get(a.parentIds[0]) : null;
    const bParent = b.parentIds[0] ? nodeMap.get(b.parentIds[0]) : null;
    return (aParent?.y ?? 0) - (bParent?.y ?? 0);
  });

  const maxPasses = Math.min(20, sortedFamilies.length + 4);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;

    for (const fam of sortedFamilies) {
      const familyMap = computeFamilyChildYOffset(
        fam.parentIds,
        fam.childIds,
        nodes,
        annotations,
        nodeSize,
        showAutoLabels,
        autoLabels,
        offsets,
        edges,
        config,
      );
      for (const [nid, delta] of familyMap) {
        const prev = offsets.get(nid) ?? 0;
        if (delta > prev + 0.01) {
          offsets.set(nid, delta);
          changed = true;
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

export function SibshipGroup({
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

  const nodeMap = useMemo(() => {
    const map = new Map<string, PedigreeNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);
  const parents = parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  const children = childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  const intermediateNodes = useMemo(() => {
    if (parents.length === 2) {
      return getIntermediateNodes(parents[0]!, parents[1]!, nodes, parentOffsets);
    }
    return [];
  }, [parents, nodes, parentOffsets]);

  const hasIntermediate = intermediateNodes.length > 0;

  const maxAnnBottom = useMemo(
    () =>
      computeAnnotationMaxBottom(
        [...parentIds, ...intermediateNodes.map((n) => n.id)],
        annotations,
        nodeMap,
        S,
        showAutoLabels,
        autoLabels,
        parentOffsets,
        cfg.config,
      ),
    [parentIds, intermediateNodes, annotations, nodeMap, S, showAutoLabels, autoLabels, parentOffsets, cfg.config],
  );

  const maxNodeBottom = useMemo(() => {
    let maxB = -Infinity;
    const idsToCheck = [...parentIds, ...intermediateNodes.map((n) => n.id)];
    for (const id of idsToCheck) {
      const n = nodeMap.get(id);
      if (!n) continue;
      const nOff = parentOffsets?.get(n.id) ?? 0;
      const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
      const labelH = computeLabelBelowHeight(n, autoLabel, cfg.config);
      const bottom = n.y + nOff + S / 2 + labelH;
      maxB = Math.max(maxB, bottom);
    }
    return maxB;
  }, [parentIds, intermediateNodes, nodeMap, S, showAutoLabels, autoLabels, parentOffsets, cfg.config]);

  const twinMap = useMemo(() => {
    const map = new Map<string, { twinGroup: string; twinType?: "m" | "d" }>();
    for (const e of edges) {
      if (e.type === "parent-child" && e.twinGroup && childIds.includes(e.targetId)) {
        map.set(e.targetId, { twinGroup: e.twinGroup, twinType: e.twinType });
      }
    }
    return map;
  }, [edges, childIds]);

  const twinGroups = useMemo(() => {
    const groups = new Map<string, PedigreeNode[]>();
    for (const c of children) {
      const t = twinMap.get(c.id);
      if (t) {
        if (!groups.has(t.twinGroup)) groups.set(t.twinGroup, []);
        groups.get(t.twinGroup)!.push(c);
      }
    }
    return groups;
  }, [children, twinMap]);

  const twinChildIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [, members] of twinGroups) {
      if (members.length >= 2) {
        for (const m of members) ids.add(m.id);
      }
    }
    return ids;
  }, [twinGroups]);

  const TWIN_DROP = 16;

  if (parents.length === 0 || children.length === 0) return null;

  const paths: string[] = [];
  const childTopY = Math.min(...children.map((c) => c.y + (childOffsets?.get(c.id) ?? 0))) - S / 2;
  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
  const coupleYOffset = edgeType === "consanguinity" ? 3.5 : 0;

  const rowY = parents[0] ? parents[0].y + (parentOffsets?.get(parents[0].id) ?? 0) : 0;
  const maxTrackIndex = computeMaxLoopTrackOnRow(rowY, edges, nodes, parentOffsets);
  const { track: sibTrack, maxTrack: maxSibTrack } = computeSibshipGroupTrackAndMax(
    parentIds,
    childIds,
    edges,
    nodes,
    parentOffsets,
    childOffsets,
  );
  const dropHeight = cfg.config.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;
  const barY = Math.max(
    childTopY - dropHeight - sibTrack * 12,
    maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
  );

  function cy(c: PedigreeNode) {
    return c.y + (childOffsets?.get(c.id) ?? 0) - S / 2;
  }

  if (parents.length === 1) {
    const p = parents[0]!;
    const pOff = parentOffsets?.get(p.id) ?? 0;
    const coupleY = p.y + pOff + S / 2;
    if (children.length === 1) {
      const c = children[0]!;
      if (Math.abs(p.x - c.x) < 1) {
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          p.x,
          coupleY,
          cy(c),
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(p.x, coupleY, cy(c), showBridges ? verticalCrossings : [], edgeArcRadius),
        );
      } else {
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          p.x,
          coupleY,
          barY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        const childCrossings = computeVerticalCrossingYCoordinates(
          c.x,
          barY,
          cy(c),
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(p.x, coupleY, barY, showBridges ? verticalCrossings : [], edgeArcRadius),
          `M ${p.x} ${barY} L ${c.x} ${barY}`,
          buildVerticalPathWithBridges(c.x, barY, cy(c), showBridges ? childCrossings : [], edgeArcRadius),
        );
      }
    } else {
      // C6 fix: bar spans non-twin children + twin drop midpoints (not twin node positions)
      const nonTwinXs = children.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x);
      const twinDropMidXs: number[] = [];
      for (const [, members] of twinGroups) {
        if (members.length >= 2) {
          const twinXs = members.map((m) => m.x);
          twinDropMidXs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
        }
      }
      const allBarXs = [...nonTwinXs, ...twinDropMidXs];
      const barLeft = Math.min(...allBarXs);
      const barRight = Math.max(...allBarXs);

      const parentX = p.x;
      const childCenter = (barLeft + barRight) / 2;
      const isStepped = parentX < barLeft || parentX > barRight;

      if (isStepped) {
        const stepY = barY - 15;
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          parentX,
          coupleY,
          stepY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(parentX, coupleY, stepY, showBridges ? verticalCrossings : [], edgeArcRadius),
          `M ${parentX} ${stepY} L ${childCenter} ${stepY} L ${childCenter} ${barY}`,
          `M ${barLeft} ${barY} L ${barRight} ${barY}`,
        );
      } else {
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          parentX,
          coupleY,
          barY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(parentX, coupleY, barY, showBridges ? verticalCrossings : [], edgeArcRadius),
          `M ${barLeft} ${barY} L ${barRight} ${barY}`,
        );
      }

      for (const [, members] of twinGroups) {
        if (members.length < 2) continue;
        const twinXs = members.map((m) => m.x).sort((a, b) => a - b);
        const midX = twinXs.reduce((a, b) => a + b, 0) / twinXs.length;
        const dropY = barY + TWIN_DROP;
        const isMono = twinMap.get(members[0]!.id)?.twinType === "m";
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          midX,
          barY,
          dropY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(midX, barY, dropY, showBridges ? verticalCrossings : [], edgeArcRadius),
        );
        for (const m of members) {
          paths.push(`M ${midX} ${dropY} L ${m.x} ${cy(m)}`);
        }
        if (isMono) {
          const firstChild = members[0]!;
          const lastChild = members[members.length - 1]!;
          const twinBarY = (dropY + cy(firstChild)) / 2;
          const barLeft = (midX + firstChild.x) / 2;
          const barRight = (midX + lastChild.x) / 2;
          paths.push(`M ${barLeft} ${twinBarY} L ${barRight} ${twinBarY}`);
        }
      }

      for (const c of children) {
        if (!twinChildIds.has(c.id)) {
          const verticalCrossings = computeVerticalCrossingYCoordinates(
            c.x,
            barY,
            cy(c),
            edges,
            nodes,
            parentOffsets,
            S,
            showAutoLabels,
            autoLabels,
            undefined,
            annotations,
          );
          paths.push(
            buildVerticalPathWithBridges(c.x, barY, cy(c), showBridges ? verticalCrossings : [], edgeArcRadius),
          );
        }
      }
    }
  } else {
    const sorted = [...parents].sort((a, b) => a.x - b.x);
    const p1 = sorted[0]!;
    const p2 = sorted[1]!;
    const p1Off = parentOffsets?.get(p1.id) ?? 0;
    const p2Off = parentOffsets?.get(p2.id) ?? 0;
    const midX = (p1.x + S / 2 + p2.x - S / 2) / 2;
    const coupleEdge = edges.find(
      (e) =>
        (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
        parentIds.includes(e.sourceId) &&
        parentIds.includes(e.targetId),
    );
    const trackIndex =
      coupleEdge && hasIntermediate ? computeEdgeLoopTrack(coupleEdge.id, edges, nodes, parentOffsets) : 0;
    const coupleY = hasIntermediate
      ? maxBottom + 12 + trackIndex * 8
      : (p1.y + p1Off + p2.y + p2Off) / 2 + coupleYOffset;

    const hasBridgeAtMid =
      coupleEdge && hasIntermediate
        ? computeCrossingXCoordinates(
            coupleEdge,
            coupleY,
            Math.min(p1.x, p2.x),
            Math.max(p1.x, p2.x),
            edges,
            nodes,
            parentOffsets,
            S,
            showAutoLabels,
            autoLabels,
          ).some((cx) => Math.abs(cx - midX) < 1)
        : false;
    const startY =
      (hasBridgeAtMid ? coupleY - 6 : coupleY) + (hasIntermediate && edgeType === "consanguinity" ? 1.75 : 0);

    if (children.length === 1 && Math.abs(midX - children[0]!.x) < 1) {
      const c = children[0]!;
      const verticalCrossings = computeVerticalCrossingYCoordinates(
        midX,
        startY,
        cy(c),
        edges,
        nodes,
        parentOffsets,
        S,
        showAutoLabels,
        autoLabels,
        coupleEdge?.id,
        annotations,
      );
      paths.push(
        buildVerticalPathWithBridges(midX, startY, cy(c), showBridges ? verticalCrossings : [], edgeArcRadius),
      );
    } else {
      // C6 fix: bar spans non-twin children + twin drop midpoints (not twin node positions)
      const nonTwinXs = children.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x);
      const twinDropMidXs: number[] = [];
      for (const [, members] of twinGroups) {
        if (members.length >= 2) {
          const twinXs = members.map((m) => m.x);
          twinDropMidXs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
        }
      }
      const allBarXs = [...nonTwinXs, ...twinDropMidXs];
      const barLeft = Math.min(...allBarXs);
      const barRight = Math.max(...allBarXs);

      const childCenter = (barLeft + barRight) / 2;
      const isStepped = midX < barLeft || midX > barRight;

      if (isStepped) {
        const stepY = barY - 15;
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          midX,
          startY,
          stepY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          coupleEdge?.id,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(midX, startY, stepY, showBridges ? verticalCrossings : [], edgeArcRadius),
          `M ${midX} ${stepY} L ${childCenter} ${stepY} L ${childCenter} ${barY}`,
          `M ${barLeft} ${barY} L ${barRight} ${barY}`,
        );
      } else {
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          midX,
          startY,
          barY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          coupleEdge?.id,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(midX, startY, barY, showBridges ? verticalCrossings : [], edgeArcRadius),
          `M ${barLeft} ${barY} L ${barRight} ${barY}`,
        );
      }

      for (const [, members] of twinGroups) {
        if (members.length < 2) continue;
        const twinXs = members.map((m) => m.x).sort((a, b) => a - b);
        const twinMidX = twinXs.reduce((a, b) => a + b, 0) / twinXs.length;
        const dropY = barY + TWIN_DROP;
        const isMono = twinMap.get(members[0]!.id)?.twinType === "m";
        const verticalCrossings = computeVerticalCrossingYCoordinates(
          twinMidX,
          barY,
          dropY,
          edges,
          nodes,
          parentOffsets,
          S,
          showAutoLabels,
          autoLabels,
          undefined,
          annotations,
        );
        paths.push(
          buildVerticalPathWithBridges(twinMidX, barY, dropY, showBridges ? verticalCrossings : [], edgeArcRadius),
        );
        for (const m of members) {
          paths.push(`M ${twinMidX} ${dropY} L ${m.x} ${cy(m)}`);
        }
        if (isMono) {
          const firstChild = members[0]!;
          const lastChild = members[members.length - 1]!;
          const twinBarY = (dropY + cy(firstChild)) / 2;
          const barLeft = (twinMidX + firstChild.x) / 2;
          const barRight = (twinMidX + lastChild.x) / 2;
          paths.push(`M ${barLeft} ${twinBarY} L ${barRight} ${twinBarY}`);
        }
      }

      for (const c of children) {
        if (!twinChildIds.has(c.id)) {
          const verticalCrossings = computeVerticalCrossingYCoordinates(
            c.x,
            barY,
            cy(c),
            edges,
            nodes,
            parentOffsets,
            S,
            showAutoLabels,
            autoLabels,
            undefined,
            annotations,
          );
          paths.push(
            buildVerticalPathWithBridges(c.x, barY, cy(c), showBridges ? verticalCrossings : [], edgeArcRadius),
          );
        }
      }
    }
  }
  const isPlaceholderEdge =
    parents.some((p) => p.isPlaceholder) || (children.length > 0 && children.every((c) => c.isPlaceholder));
  const combinedPath = paths.join(" ");
  if (!onDoubleClick && !onShowHint) {
    return (
      <path
        d={combinedPath}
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
    <g data-placeholder-edge={isPlaceholderEdge ? "true" : undefined} opacity={isPlaceholderEdge ? 0.35 : undefined}>
      <path
        d={combinedPath}
        fill="none"
        stroke={stroke}
        strokeWidth={sw}
        strokeDasharray={dash}
        strokeLinecap="square"
      />
      <path
        d={combinedPath}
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
