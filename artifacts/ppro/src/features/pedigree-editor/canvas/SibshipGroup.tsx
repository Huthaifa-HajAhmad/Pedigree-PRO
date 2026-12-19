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

function buildChildDropPaths(targetChildren: PedigreeNode[], ctx: DescentRenderCtx): string[] {
  const paths: string[] = [];
  const targetIds = new Set(targetChildren.map((c) => c.id));
  const TWIN_DROP = 16;

  for (const [, members] of ctx.twinGroups) {
    if (members.length < 2 || !members.some((m) => targetIds.has(m.id))) continue;
    const twinXs = members.map((m) => m.x).sort((a, b) => a - b);
    const twinMidX = twinXs.reduce((a, b) => a + b, 0) / twinXs.length;
    const dropY = ctx.barY + TWIN_DROP;
    const verticalCrossings = computeVerticalCrossingYCoordinates(
      twinMidX,
      ctx.barY,
      dropY,
      ctx.edges,
      ctx.nodes,
      ctx.parentOffsets,
      ctx.S,
      ctx.showAutoLabels,
      ctx.autoLabels,
      undefined,
      ctx.annotations,
    );
    paths.push(
      buildVerticalPathWithBridges(
        twinMidX,
        ctx.barY,
        dropY,
        ctx.showBridges ? verticalCrossings : [],
        ctx.edgeArcRadius,
      ),
    );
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
    const verticalCrossings = computeVerticalCrossingYCoordinates(
      c.x,
      ctx.barY,
      cy,
      ctx.edges,
      ctx.nodes,
      ctx.parentOffsets,
      ctx.S,
      ctx.showAutoLabels,
      ctx.autoLabels,
      undefined,
      ctx.annotations,
    );
    paths.push(
      buildVerticalPathWithBridges(c.x, ctx.barY, cy, ctx.showBridges ? verticalCrossings : [], ctx.edgeArcRadius),
    );
  }

  return paths;
}

function computeTwoParentAnchor(
  parents: PedigreeNode[],
  edgeType: "couple" | "consanguinity" | "divorced" | "separated",
  maxBottom: number,
  coupleYOffset: number,
  ctx: DescentRenderCtx,
): { anchorX: number; startY: number; coupleEdgeId?: string } {
  const sorted = [...parents].sort((a, b) => a.x - b.x);
  const p1 = sorted[0]!;
  const p2 = sorted[1]!;
  const parentIds = parents.map((p) => p.id);
  const intermediateNodes = getIntermediateNodes(p1, p2, ctx.nodes, ctx.parentOffsets);
  const hasIntermediate = intermediateNodes.length > 0;
  const p1Off = ctx.parentOffsets?.get(p1.id) ?? 0;
  const p2Off = ctx.parentOffsets?.get(p2.id) ?? 0;
  const midX = (p1.x + ctx.S / 2 + p2.x - ctx.S / 2) / 2;
  const coupleEdge = ctx.edges.find(
    (e) =>
      (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
      parentIds.includes(e.sourceId) &&
      parentIds.includes(e.targetId),
  );
  const trackIndex =
    coupleEdge && hasIntermediate ? computeEdgeLoopTrack(coupleEdge.id, ctx.edges, ctx.nodes, ctx.parentOffsets) : 0;
  const coupleY = hasIntermediate ? maxBottom + 12 + trackIndex * 8 : (p1.y + p1Off + p2.y + p2Off) / 2 + coupleYOffset;

  const hasBridgeAtMid =
    coupleEdge && hasIntermediate
      ? computeCrossingXCoordinates(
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
        ).some((cx) => Math.abs(cx - midX) < 1)
      : false;
  const startY =
    (hasBridgeAtMid ? coupleY - 6 : coupleY) + (hasIntermediate && edgeType === "consanguinity" ? 1.75 : 0);
  return { anchorX: midX, startY, coupleEdgeId: coupleEdge?.id };
}

function buildDescentPaths(
  anchorX: number,
  startY: number,
  coupleEdgeId: string | undefined,
  targetChildren: PedigreeNode[],
  ctx: DescentRenderCtx,
): string[] {
  if (targetChildren.length === 0) return [];
  if (targetChildren.length === 1 && Math.abs(anchorX - targetChildren[0]!.x) < 1) {
    const c = targetChildren[0]!;
    const cy = getChildTopY(c, ctx);
    const verticalCrossings = computeVerticalCrossingYCoordinates(
      anchorX,
      startY,
      cy,
      ctx.edges,
      ctx.nodes,
      ctx.parentOffsets,
      ctx.S,
      ctx.showAutoLabels,
      ctx.autoLabels,
      coupleEdgeId,
      ctx.annotations,
    );
    return [
      buildVerticalPathWithBridges(anchorX, startY, cy, ctx.showBridges ? verticalCrossings : [], ctx.edgeArcRadius),
    ];
  }

  const allBarXs = getBarXsForChildren(targetChildren, ctx.twinGroups, ctx.twinChildIds);
  const barLeft = Math.min(...allBarXs);
  const barRight = Math.max(...allBarXs);
  const childCenter = (barLeft + barRight) / 2;
  const isStepped = anchorX < barLeft || anchorX > barRight;
  const dropEndY = isStepped ? ctx.barY - 15 : ctx.barY;
  const verticalCrossings = computeVerticalCrossingYCoordinates(
    anchorX,
    startY,
    dropEndY,
    ctx.edges,
    ctx.nodes,
    ctx.parentOffsets,
    ctx.S,
    ctx.showAutoLabels,
    ctx.autoLabels,
    coupleEdgeId,
    ctx.annotations,
  );

  const paths: string[] = [
    buildVerticalPathWithBridges(
      anchorX,
      startY,
      dropEndY,
      ctx.showBridges ? verticalCrossings : [],
      ctx.edgeArcRadius,
    ),
  ];
  if (isStepped) {
    paths.push(`M ${anchorX} ${dropEndY} L ${childCenter} ${dropEndY} L ${childCenter} ${ctx.barY}`);
  }
  paths.push(`M ${barLeft} ${ctx.barY} L ${barRight} ${ctx.barY}`, ...buildChildDropPaths(targetChildren, ctx));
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
) {
  if (!onDoubleClick && !onShowHint) {
    return (
      <path
        key={key}
        d={d}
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
      <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="square" />
      <path
        d={d}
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
  effectivePlaceholderIds,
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
  effectivePlaceholderIds?: ReadonlySet<string>;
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

  if (parents.length === 0 || children.length === 0) return null;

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
  };

  const isPh = (n: PedigreeNode) =>
    effectivePlaceholderIds ? effectivePlaceholderIds.has(n.id) : Boolean(n.isPlaceholder);
  const confirmedParents = parents.filter((p) => !isPh(p));
  const confirmedChildren = children.filter((c) => !isPh(c));
  const placeholderChildren = children.filter((c) => isPh(c));

  // If all parents or all children are placeholders, the entire sibship belongs to placeholders.
  if (confirmedParents.length === 0 || confirmedChildren.length === 0) {
    const anchor =
      parents.length === 1
        ? { anchorX: parents[0]!.x, startY: parents[0]!.y + (parentOffsets?.get(parents[0]!.id) ?? 0) + S / 2 }
        : computeTwoParentAnchor(parents, edgeType, maxBottom, coupleYOffset, ctx);
    const paths = buildDescentPaths(anchor.anchorX, anchor.startY, anchor.coupleEdgeId, children, ctx);
    return renderSibshipElement(paths.join(" "), true, stroke, sw, dash, onDoubleClick, onShowHint, onHideHint);
  }

  // Confirmed descent uses confirmed parents only (so a placeholder co-parent's removal
  // leaves a continuous line from the confirmed parent to confirmed children).
  const anchor =
    confirmedParents.length === 1
      ? {
          anchorX: confirmedParents[0]!.x,
          startY: confirmedParents[0]!.y + (parentOffsets?.get(confirmedParents[0]!.id) ?? 0) + S / 2,
          coupleEdgeId: undefined,
        }
      : computeTwoParentAnchor(confirmedParents, edgeType, maxBottom, coupleYOffset, ctx);

  const confirmedPaths = buildDescentPaths(anchor.anchorX, anchor.startY, anchor.coupleEdgeId, confirmedChildren, ctx);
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
  );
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
}
