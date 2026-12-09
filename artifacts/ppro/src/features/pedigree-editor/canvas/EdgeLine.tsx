import { memo, type ReactElement } from "react";
import { sameLabelMap } from "./connector-geometry-cache";
import { loopEdgeGeometry } from "./loop-paths";
import { nodeMapOf } from "./node-maps";
import type { PedigreeEdge, PedigreeNode, PedigreeAnnotation } from "./types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

interface EdgeLineProps {
  edge: PedigreeEdge;
  nodes: PedigreeNode[];
  invalid: boolean;
  renderOffsets?: Map<string, number>;
  annotations?: PedigreeAnnotation[];
  edges?: PedigreeEdge[];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  /** From connectorGeometryKey: changes only when something this edge's drawing reads changes. */
  geometryKey: string;
}

type Loop = NonNullable<ReturnType<typeof loopEdgeGeometry>>;

// The start and end points of a straight edge.
interface Ends {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// How an edge is stroked: its colour, its line width and its dash pattern (undefined for a solid line).
interface Stroke {
  colour: string;
  width: number;
  dash: string | undefined;
}

// `nodes`, `edges` and `renderOffsets` get a new identity on many drag frames, so they are not
// compared here. The geometry key already covers every position, offset and edge the drawing reads.
function sameEdgeGeometry(prev: EdgeLineProps, next: EdgeLineProps): boolean {
  return prev.invalid === next.invalid
    && prev.geometryKey === next.geometryKey
    && prev.annotations === next.annotations
    && prev.showAutoLabels === next.showAutoLabels
    && sameLabelMap(prev.autoLabels, next.autoLabels);
}

// Invalid edges are drawn red and dashed. Other edges use the configured colour and width.
function strokeFor(invalid: boolean, config: CanvasConfig): Stroke {
  if (invalid) return { colour: "#FF4040", width: 2, dash: "5 3" };
  const base = config.edgeColor || "#000000";
  const colour = base.startsWith("hsl(") ? "hsl(var(--foreground) / 0.5)" : base;
  return { colour, width: config.edgeWidthNormal, dash: undefined };
}

// A loop goes around the people in between. Separated loops are dashed by default; divorced loops are solid.
function loopEdge(loop: Loop, type: PedigreeEdge["type"], s: Stroke): ReactElement {
  const dash = type === "separated" ? (s.dash ?? "6 4") : type === "divorced" ? undefined : s.dash;
  return (
    <g stroke={s.colour} strokeWidth={s.width} strokeDasharray={dash} fill="none">
      {loop.paths.map((d, i) => <path key={`loop-${i}`} d={d} />)}
      {loop.slashes.map((d, i) => <path key={`slash-${i}`} d={d} />)}
    </g>
  );
}

// Two parallel lines, for a consanguinity union. Each line sits 3.5 units to one side of the centre line.
function consanguinityLines({ x1, y1, x2, y2 }: Ends, s: Stroke): ReactElement {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ox = (-dy / len) * 3.5, oy = (dx / len) * 3.5;
  return (
    <g stroke={s.colour} strokeWidth={s.width} strokeDasharray={s.dash} fill="none">
      <line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} />
      <line x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} />
    </g>
  );
}

// A line with two short slashes across its middle, for a divorced union.
function divorcedLines({ x1, y1, x2, y2 }: Ends, s: Stroke): ReactElement {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const slashHalfHeight = Math.max(5, s.width * 1.5);
  const slashHalfWidth = Math.max(2, s.width * 0.6);
  const slashGap = Math.max(2, s.width * 0.8);
  return (
    <g stroke={s.colour} strokeWidth={s.width} fill="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <line x1={midX - slashGap - slashHalfWidth} y1={midY + slashHalfHeight} x2={midX - slashGap + slashHalfWidth} y2={midY - slashHalfHeight} />
      <line x1={midX + slashGap - slashHalfWidth} y1={midY + slashHalfHeight} x2={midX + slashGap + slashHalfWidth} y2={midY - slashHalfHeight} />
    </g>
  );
}

// A straight edge of the given type. Returns null for edge types that are not drawn as a connector here.
function straightEdge(type: PedigreeEdge["type"], ends: Ends, s: Stroke): ReactElement | null {
  const { x1, y1, x2, y2 } = ends;
  if (type === "couple") {
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.colour} strokeWidth={s.width} strokeDasharray={s.dash} />;
  }
  if (type === "consanguinity") return consanguinityLines(ends, s);
  if (type === "divorced") return divorcedLines(ends, s);
  if (type === "separated") {
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.colour} strokeWidth={s.width} strokeDasharray={s.dash ?? "6 4"} />;
  }
  return null;
}

// The ends of a straight edge: from the right side of the left person's symbol to the left side of the right
// person's symbol. Each end follows its person's render offset.
function endsOf(src: PedigreeNode, tgt: PedigreeNode, renderOffsets: Map<string, number> | undefined, S: number): Ends {
  const [left, right] = src.x <= tgt.x ? [src, tgt] : [tgt, src];
  const leftOff = renderOffsets?.get(left.id) ?? 0;
  const rightOff = renderOffsets?.get(right.id) ?? 0;
  return { x1: left.x + S / 2, y1: left.y + leftOff, x2: right.x - S / 2, y2: right.y + rightOff };
}

function EdgeLineDrawing({ edge, nodes, invalid, renderOffsets, annotations, edges = [], showAutoLabels = false, autoLabels }: EdgeLineProps) {
  const cfg = useCanvasConfig();
  const byId = nodeMapOf(nodes);
  const src = byId.get(edge.sourceId);
  const tgt = byId.get(edge.targetId);
  if (!src || !tgt) return null;
  const stroke = strokeFor(invalid, cfg.config);

  const loop = loopEdgeGeometry(edge, nodes, edges, cfg.config, { renderOffsets, annotations, showAutoLabels, autoLabels, strokeWidth: stroke.width });
  if (loop) return loopEdge(loop, edge.type, stroke);

  return straightEdge(edge.type, endsOf(src, tgt, renderOffsets, cfg.config.nodeSize), stroke);
}

export const EdgeLine = memo(EdgeLineDrawing, sameEdgeGeometry);
