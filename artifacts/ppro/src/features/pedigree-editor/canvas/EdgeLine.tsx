import { memo } from "react";
import {
  getIntermediateNodes,
  computeRelationDropY,
  computeEdgeLoopTrack,
  computeCrossingXCoordinates,
  type CanvasRoutingIndex,
} from "./canvasUtils";
import type { PedigreeEdge, PedigreeNode, PedigreeAnnotation } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";

interface EdgeLineProps {
  edge: PedigreeEdge;
  nodes: PedigreeNode[];
  invalid: boolean;
  renderOffsets?: Map<string, number>;
  annotations?: PedigreeAnnotation[];
  edges?: PedigreeEdge[];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  onDoubleClick?: (edgeId: string, e: React.MouseEvent) => void;
  onShowHint?: (req: CanvasHoverHintRequest) => void;
  onHideHint?: () => void;
  effectivePlaceholderIds?: ReadonlySet<string>;
  routingIndex?: CanvasRoutingIndex;
}

export const EdgeLine = memo(function EdgeLine({
  edge,
  nodes,
  invalid,
  renderOffsets,
  annotations,
  edges = [],
  showAutoLabels = false,
  autoLabels,
  onDoubleClick,
  onShowHint,
  onHideHint,
  effectivePlaceholderIds,
  routingIndex,
}: EdgeLineProps) {
  const cfg = useCanvasConfig();
  const src = routingIndex ? routingIndex.nodeMap.get(edge.sourceId) : nodes.find((n) => n.id === edge.sourceId);
  const tgt = routingIndex ? routingIndex.nodeMap.get(edge.targetId) : nodes.find((n) => n.id === edge.targetId);
  if (!src || !tgt) return null;
  const S = cfg.config.nodeSize;
  const edgeStroke = invalid
    ? "#FF4040"
    : (cfg.config.edgeColor || "#000000").startsWith("hsl(")
      ? "hsl(var(--foreground) / 0.5)"
      : cfg.config.edgeColor || "#000000";
  const edgeWidth = invalid ? 2 : cfg.config.edgeWidthNormal;
  const edgeDash = invalid ? "5 3" : undefined;
  const isPlaceholderEdge = effectivePlaceholderIds
    ? effectivePlaceholderIds.has(src.id) || effectivePlaceholderIds.has(tgt.id)
    : Boolean(src.isPlaceholder || tgt.isPlaceholder);

  const [left, right] = src.x <= tgt.x ? [src, tgt] : [tgt, src];
  const leftOff = renderOffsets?.get(left.id) ?? 0;
  const rightOff = renderOffsets?.get(right.id) ?? 0;
  const leftX = left.x,
    leftY = left.y + leftOff + S / 2;
  const rightX = right.x,
    rightY = right.y + rightOff + S / 2;

  const loopInfo = routingIndex?.getLoopEdgeInfo(edge.id);
  const intermediateNodes = routingIndex
    ? (loopInfo?.intermediateNodes ?? [])
    : getIntermediateNodes(left, right, nodes, renderOffsets);
  const hasIntermediate = intermediateNodes.length > 0;
  const baseDropY = hasIntermediate
    ? loopInfo
      ? loopInfo.baseDropY
      : computeRelationDropY(
          left,
          right,
          intermediateNodes,
          nodes,
          annotations,
          S,
          renderOffsets,
          showAutoLabels,
          autoLabels,
          cfg.config,
        )
    : 0;
  const trackIndex = hasIntermediate
    ? loopInfo
      ? loopInfo.trackIndex
      : computeEdgeLoopTrack(edge.id, edges, nodes, renderOffsets)
    : 0;
  const yDrop = loopInfo ? loopInfo.yDrop : baseDropY + trackIndex * 8;

  const showBridges = cfg.config.showEdgeBridges !== false;
  const crossings =
    hasIntermediate && showBridges
      ? routingIndex
        ? routingIndex.getHorizontalCrossingXs(edge.id, yDrop, leftX, rightX)
        : computeCrossingXCoordinates(
            edge,
            yDrop,
            leftX,
            rightX,
            edges,
            nodes,
            renderOffsets,
            S,
            showAutoLabels,
            autoLabels,
            cfg.config,
          )
      : [];

  const buildPath = (
    yVal: number,
    leftYVal: number = leftY,
    rightYVal: number = rightY,
    leftXVal: number = leftX,
    rightXVal: number = rightX,
  ) => {
    let d = `M ${leftXVal} ${leftYVal} L ${leftXVal} ${yVal}`;
    const r = cfg.config.edgeArcRadius ?? 6;
    for (const x of crossings) {
      d += ` L ${x - r} ${yVal} A ${r} ${r} 0 0 1 ${x + r} ${yVal}`;
    }
    d += ` L ${rightXVal} ${yVal} L ${rightXVal} ${rightYVal}`;
    return d;
  };

  const hitPathD = hasIntermediate
    ? buildPath(yDrop)
    : `M ${left.x + S / 2} ${left.y + leftOff} L ${right.x - S / 2} ${right.y + rightOff}`;

  const wrapInteractive = (content: React.ReactNode) => {
    if (!onDoubleClick && !onShowHint) {
      return isPlaceholderEdge ? (
        <g data-placeholder-edge="true" opacity={0.35}>
          {content}
        </g>
      ) : (
        content
      );
    }
    return (
      <g data-placeholder-edge={isPlaceholderEdge ? "true" : undefined} opacity={isPlaceholderEdge ? 0.35 : undefined}>
        {content}
        <path
          d={hitPathD}
          fill="none"
          stroke="transparent"
          strokeWidth={12}
          pointerEvents="stroke"
          style={{ cursor: onDoubleClick ? "pointer" : undefined }}
          onDoubleClick={(e) => {
            if (!onDoubleClick) return;
            e.stopPropagation();
            onHideHint?.();
            onDoubleClick(edge.id, e);
          }}
          onMouseEnter={(e) => {
            onShowHint?.({
              text: "Double-click to adjust line style",
              isQuickSettingsOnly: true,
              clientX: e.clientX,
              clientY: e.clientY,
            });
          }}
          onMouseLeave={() => onHideHint?.()}
        />
      </g>
    );
  };

  if (edge.type === "couple") {
    if (hasIntermediate) {
      return wrapInteractive(
        <path
          d={buildPath(yDrop)}
          stroke={edgeStroke}
          strokeWidth={edgeWidth}
          strokeDasharray={edgeDash}
          fill="none"
        />,
      );
    }
    return wrapInteractive(
      <line
        x1={left.x + S / 2}
        y1={left.y + leftOff}
        x2={right.x - S / 2}
        y2={right.y + rightOff}
        stroke={edgeStroke}
        strokeWidth={edgeWidth}
        strokeDasharray={edgeDash}
      />,
    );
  }

  if (edge.type === "consanguinity") {
    if (hasIntermediate) {
      const d1 = buildPath(yDrop + 1.75, leftY, rightY, leftX - 1.75, rightX + 1.75);
      const d2 = buildPath(yDrop - 1.75, leftY, rightY, leftX + 1.75, rightX - 1.75);
      return wrapInteractive(
        <g stroke={edgeStroke} strokeWidth={edgeWidth} strokeDasharray={edgeDash} fill="none">
          <path d={d1} />
          <path d={d2} />
        </g>,
      );
    }
    const x1 = left.x + S / 2,
      y1 = left.y + leftOff;
    const x2 = right.x - S / 2,
      y2 = right.y + rightOff;
    const dx = x2 - x1,
      dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ox = (-dy / len) * 3.5,
      oy = (dx / len) * 3.5;
    return wrapInteractive(
      <g stroke={edgeStroke} strokeWidth={edgeWidth} strokeDasharray={edgeDash} fill="none">
        <line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} />
        <line x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} />
      </g>,
    );
  }

  if (edge.type === "divorced") {
    if (hasIntermediate) {
      const midX = (leftX + rightX) / 2;
      const slashHalfHeight = Math.max(5, edgeWidth * 1.5);
      const slashHalfWidth = Math.max(2, edgeWidth * 0.6);
      const slashGap = Math.max(2, edgeWidth * 0.8);

      let suppressSlash = false;
      const slashBox = {
        left: midX - 10,
        right: midX + 10,
        top: yDrop - 10,
        bottom: yDrop + 10,
      };

      for (const n of intermediateNodes) {
        const nOff = renderOffsets?.get(n.id) ?? 0;
        const nodeBox = {
          left: n.x - S / 2,
          right: n.x + S / 2,
          top: n.y + nOff - S / 2,
          bottom: n.y + nOff + S * 1.5,
        };
        const overlapX = slashBox.right >= nodeBox.left && slashBox.left <= nodeBox.right;
        const overlapY = slashBox.bottom >= nodeBox.top && slashBox.top <= nodeBox.bottom;
        if (overlapX && overlapY) {
          suppressSlash = true;
          break;
        }
      }

      const hasChildren = routingIndex
        ? routingIndex.parentNodeIds.has(edge.sourceId) || routingIndex.parentNodeIds.has(edge.targetId)
        : edges.some(
            (e) => e.type === "parent-child" && (e.sourceId === edge.sourceId || e.sourceId === edge.targetId),
          );
      const slashX = hasChildren ? midX - 15 : midX;

      if (suppressSlash) {
        return wrapInteractive(
          <g stroke={edgeStroke} strokeWidth={edgeWidth} fill="none">
            <path d={buildPath(yDrop)} />
          </g>,
        );
      }

      return wrapInteractive(
        <g stroke={edgeStroke} strokeWidth={edgeWidth} fill="none">
          <path d={buildPath(yDrop)} />
          <line
            x1={slashX - slashGap - slashHalfWidth}
            y1={yDrop + slashHalfHeight}
            x2={slashX - slashGap + slashHalfWidth}
            y2={yDrop - slashHalfHeight}
          />
          <line
            x1={slashX + slashGap - slashHalfWidth}
            y1={yDrop + slashHalfHeight}
            x2={slashX + slashGap + slashHalfWidth}
            y2={yDrop - slashHalfHeight}
          />
        </g>,
      );
    }
    const x1 = left.x + S / 2,
      y1 = left.y + leftOff;
    const x2 = right.x - S / 2,
      y2 = right.y + rightOff;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const slashHalfHeight = Math.max(5, edgeWidth * 1.5);
    const slashHalfWidth = Math.max(2, edgeWidth * 0.6);
    const slashGap = Math.max(2, edgeWidth * 0.8);

    return wrapInteractive(
      <g stroke={edgeStroke} strokeWidth={edgeWidth} fill="none">
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        <line
          x1={midX - slashGap - slashHalfWidth}
          y1={midY + slashHalfHeight}
          x2={midX - slashGap + slashHalfWidth}
          y2={midY - slashHalfHeight}
        />
        <line
          x1={midX + slashGap - slashHalfWidth}
          y1={midY + slashHalfHeight}
          x2={midX + slashGap + slashHalfWidth}
          y2={midY - slashHalfHeight}
        />
      </g>,
    );
  }

  if (edge.type === "separated") {
    if (hasIntermediate) {
      return wrapInteractive(
        <path
          d={buildPath(yDrop)}
          stroke={edgeStroke}
          strokeWidth={edgeWidth}
          strokeDasharray={edgeDash ?? "6 4"}
          fill="none"
        />,
      );
    }
    return wrapInteractive(
      <line
        x1={left.x + S / 2}
        y1={left.y + leftOff}
        x2={right.x - S / 2}
        y2={right.y + rightOff}
        stroke={edgeStroke}
        strokeWidth={edgeWidth}
        strokeDasharray={edgeDash ?? "6 4"}
      />,
    );
  }

  return null;
});
