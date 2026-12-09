import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "./types";
import { computeCrossingXCoordinates } from "./crossing-coordinates";
import { computeEdgeLoopTrack } from "./loop-tracks";
import { computeRelationDropY } from "./relation-drop";
import { getIntermediateNodes } from "./intermediate-nodes";
import { nodeMapOf } from "./node-maps";
import { bridgeRun, freeSlashX } from "./crossing-bridges";

/** The drawn parts of a loop, as SVG path data in canvas units. */
export interface LoopGeometry {
  /** The loop line. A consanguinity loop has two (the double line). */
  paths: string[];
  /** Slash marks of a divorced loop, each a short line. */
  slashes: string[];
}

export interface LoopOptions {
  renderOffsets?: Map<string, number>;
  annotations?: PedigreeAnnotation[];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  /** The stroke width the loop is drawn with. Slash marks are sized from it. */
  strokeWidth: number;
}

// The line runs from (leftXVal, leftYVal) down to the loop at yVal, across, and back up to (rightXVal, rightYVal).
// Each crossing with another loop gets a hop.
function loopPath(
  crossings: number[], radius: number, yVal: number,
  leftYVal: number, rightYVal: number, leftXVal: number, rightXVal: number,
): string {
  const run = bridgeRun(yVal, leftXVal, rightXVal, crossings, radius, true);
  return `M ${leftXVal} ${leftYVal} L ${leftXVal} ${yVal} ${run} L ${rightXVal} ${rightYVal}`;
}

// A divorced slash mark is blocked when it would sit on a person's symbol.
function slashBlockedByPerson(
  midX: number, yDrop: number, intermediates: PedigreeNode[], renderOffsets: Map<string, number> | undefined, S: number,
): boolean {
  const slashBox = { left: midX - 10, right: midX + 10, top: yDrop - 10, bottom: yDrop + 10 };
  return intermediates.some((n) => {
    const nOff = renderOffsets?.get(n.id) ?? 0;
    const nodeBox = { left: n.x - S / 2, right: n.x + S / 2, top: n.y + nOff - S / 2, bottom: n.y + nOff + S * 1.5 };
    return slashBox.right >= nodeBox.left && slashBox.left <= nodeBox.right
      && slashBox.bottom >= nodeBox.top && slashBox.top <= nodeBox.bottom;
  });
}

// The two slash marks of a divorced loop, centred on `slashX`. Each is a line from lower-left to upper-right.
function divorcedSlashes(slashX: number, yDrop: number, strokeWidth: number): string[] {
  const halfHeight = Math.max(5, strokeWidth * 1.5);
  const halfWidth = Math.max(2, strokeWidth * 0.6);
  const gap = Math.max(2, strokeWidth * 0.8);
  return [slashX - gap, slashX + gap].map((cx) =>
    `M ${cx - halfWidth} ${yDrop + halfHeight} L ${cx + halfWidth} ${yDrop - halfHeight}`,
  );
}

function divorcedMarks(
  edge: PedigreeEdge, edges: PedigreeEdge[], intermediates: PedigreeNode[], leftX: number, rightX: number,
  yDrop: number, crossings: number[], radius: number, renderOffsets: Map<string, number> | undefined, S: number, strokeWidth: number,
): string[] {
  const midX = (leftX + rightX) / 2;
  if (slashBlockedByPerson(midX, yDrop, intermediates, renderOffsets, S)) return [];
  // With children, the slash moves left so the family drop does not sit on it.
  const hasChildren = edges.some((e) => e.type === "parent-child" && (e.sourceId === edge.sourceId || e.sourceId === edge.targetId));
  const reach = Math.max(2, strokeWidth * 0.8) + Math.max(2, strokeWidth * 0.6);
  const slashX = freeSlashX(hasChildren ? midX - 15 : midX, crossings, radius, reach, leftX, rightX);
  return slashX === null ? [] : divorcedSlashes(slashX, yDrop, strokeWidth);
}

/**
 * The drawn parts of a loop: a couple, consanguinity, divorced or separated edge whose partners
 * have people between them. Returns null for a straight line, which the caller draws itself.
 */
export function loopEdgeGeometry(
  edge: PedigreeEdge,
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  cfg: CanvasConfig,
  options: LoopOptions,
): LoopGeometry | null {
  if (edge.type === "parent-child") return null;
  const byId = nodeMapOf(nodes);
  const src = byId.get(edge.sourceId);
  const tgt = byId.get(edge.targetId);
  if (!src || !tgt) return null;
  const { renderOffsets, showAutoLabels = false, autoLabels, strokeWidth } = options;
  const annotations = options.annotations ?? [];
  const S = cfg.nodeSize;
  const [left, right] = src.x <= tgt.x ? [src, tgt] : [tgt, src];
  const intermediates = getIntermediateNodes(left, right, nodes, renderOffsets);
  if (intermediates.length === 0) return null;

  const leftX = left.x;
  const leftY = left.y + (renderOffsets?.get(left.id) ?? 0) + S / 2;
  const rightX = right.x;
  const rightY = right.y + (renderOffsets?.get(right.id) ?? 0) + S / 2;
  const baseDropY = computeRelationDropY(left, right, intermediates, nodes, annotations, S, renderOffsets, showAutoLabels, autoLabels, cfg);
  const yDrop = baseDropY + computeEdgeLoopTrack(edge.id, edges, nodes, renderOffsets) * 8;
  const crossings = cfg.showEdgeBridges !== false
    ? computeCrossingXCoordinates(edge, yDrop, leftX, rightX, edges, nodes, renderOffsets, S, showAutoLabels, autoLabels, cfg, annotations)
    : [];
  const radius = cfg.edgeArcRadius ?? 6;
  const main = loopPath(crossings, radius, yDrop, leftY, rightY, leftX, rightX);

  if (edge.type === "consanguinity") {
    // The two strokes of the double line sit 1.75 above and below the loop, and their ends are pulled in to match.
    return {
      paths: [
        loopPath(crossings, radius, yDrop + 1.75, leftY, rightY, leftX - 1.75, rightX + 1.75),
        loopPath(crossings, radius, yDrop - 1.75, leftY, rightY, leftX + 1.75, rightX - 1.75),
      ],
      slashes: [],
    };
  }
  if (edge.type === "divorced") {
    return {
      paths: [main],
      slashes: divorcedMarks(edge, edges, intermediates, leftX, rightX, yDrop, crossings, radius, renderOffsets, S, strokeWidth),
    };
  }
  return { paths: [main], slashes: [] };
}
