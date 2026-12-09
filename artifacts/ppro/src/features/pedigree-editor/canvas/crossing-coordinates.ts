import { getModuleCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { connectorGeometry } from "./connector-geometry-cache";
import { bridgeRange, dedupeCrossings, isBridgeable, sortedBy, strictlyBetween } from "./crossing-bridges";
import type { LabelDrawingConfig } from "./canvasUtils";
import { computeLoopLegSegments } from "./loop-leg-segments";
import { nodeMapOf } from "./node-maps";
import { computeVerticalSegments } from "./vertical-crossing-segments";
import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "./types";

/**
 * ARC CROSSING DRAWING CONVENTION:
 * - The segment displaced from its natural row (drops, loops) carries the arc.
 * - The stable segment (sibling bar, node row) stays flat.
 */

// Text form of a drawing input, made once per object. The canvas passes the same config, annotations
// and label map to every call in a frame, and each of them is replaced (never edited) when it changes.
const keyTexts = new WeakMap<object, string>();
function keyTextOf(value: object): string {
  let text = keyTexts.get(value);
  if (text === undefined) {
    text = JSON.stringify(value instanceof Map ? [...value] : value);
    keyTexts.set(value, text);
  }
  return text;
}

// The part of a crossing cache key that depends on drawing settings, not on positions.
// The settings are turned into text with JSON.stringify, so every value must be plain JSON: text,
// numbers, true or false, and plain objects or arrays. A Set, a function or a class instance would
// turn into nothing useful in the key, so two different settings could share one cached result.
// Only the label map is converted from a Map (in keyTextOf). A setting left as undefined is dropped
// from the text, which is harmless, because the drawing code treats undefined the same as missing.
function drawingInputKey(autoLabels: Map<string, string> | undefined, config: object | undefined, annotations: PedigreeAnnotation[] | undefined): string {
  return [
    autoLabels ? keyTextOf(autoLabels) : "",
    keyTextOf(config ?? getModuleCanvasConfig()),
    annotations ? keyTextOf(annotations) : "",
  ].join("|");
}

// Edge id to edge, built once per edges array (same pattern as nodeMapOf).
const edgeMaps = new WeakMap<PedigreeEdge[], Map<string, PedigreeEdge>>();
function edgeMapOf(edges: PedigreeEdge[]): Map<string, PedigreeEdge> {
  let map = edgeMaps.get(edges);
  if (!map) {
    map = new Map(edges.map((e) => [e.id, e]));
    edgeMaps.set(edges, map);
  }
  return map;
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
  config?: LabelDrawingConfig,
  annotations?: PedigreeAnnotation[],
): number[] {
  const nodeMap = nodeMapOf(nodes);
  const targetEdge = edgeMapOf(allEdges).get(edge.id);
  const targetSrc = targetEdge && nodeMap.get(targetEdge.sourceId);
  if (!targetSrc) return [];
  const targetY = targetSrc.y + (renderOffsets?.get(targetSrc.id) ?? 0);
  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).horizontal;
  const key = `${targetY}|${S}|${showAutoLabels}|${drawingInputKey(autoLabels, config, annotations)}`;
  let segments = cache.get(key);
  if (!segments) {
    segments = sortedBy(computeLoopLegSegments(targetY, allEdges, nodes, renderOffsets, S, showAutoLabels, autoLabels, config, annotations), segment => segment.x);
    cache.set(key, segments);
  }
  const [lo, hi] = bridgeRange(leftX, rightX);
  const crossings = strictlyBetween(segments, segment => segment.x, lo, hi)
    .filter(segment => segment.edgeId !== edge.id && isBridgeable(yDrop, segment.top, segment.bottom))
    .map(segment => segment.x);
  return dedupeCrossings(crossings);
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
  config?: LabelDrawingConfig,
): number[] {
  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).crossings;
  const key = `${S}|${showAutoLabels}|${drawingInputKey(autoLabels, config, annotations)}`;
  let segments = cache.get(key);
  if (!segments) {
    segments = sortedBy(computeVerticalSegments(allEdges, nodes, renderOffsets, S, showAutoLabels, autoLabels, annotations, config), segment => segment.y);
    cache.set(key, segments);
  }
  const [lo, hi] = bridgeRange(topY, bottomY);
  const crossings = strictlyBetween(segments, segment => segment.y, lo, hi)
    .filter(segment => (!segment.loop || segment.edgeId !== ownEdgeId) && isBridgeable(midX, segment.left, segment.right))
    .map(segment => segment.y);
  return dedupeCrossings(crossings);
}
