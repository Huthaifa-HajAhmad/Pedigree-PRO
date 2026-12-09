import { loopEdgeGeometry } from "@/features/pedigree-editor/canvas/loop-paths";
import type { FamilyGroup } from "@/features/pedigree-editor/canvas/family-groups";
import { familyDropPaths } from "@/features/pedigree-editor/canvas/family-geometry";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { svgToCustomPath } from "../path-points";
import type { ExportCanvas, ExportEdge } from "../types";
import type { PersonPositions, SlideFrame } from "./slide-frame";

// pptxgenjs draws freeform shapes under this name, but its typings leave it out of the shape names.
const FREEFORM_SHAPE = "custGeom" as unknown as "rect";

// Draws a canvas path (SVG path data in canvas units) as a freeform shape, with hops as native arcs.
function addCanvasPath(frame: SlideFrame, d: string, width: number): void {
  const path = svgToCustomPath(d, frame.toSlide, frame.scale);
  frame.slide.addShape(FREEFORM_SHAPE, { ...path, line: { color: "0F172A", width } });
}

// The two slashes of a divorce or separation mark, drawn across the middle of a straight couple line.
function addDivorceSlashes(frame: SlideFrame, midX: number, y: number, divorced: boolean): void {
  const { slide, pptx } = frame;
  slide.addShape(pptx.ShapeType.line, {
    x: midX - 0.09,
    y: y,
    w: 0.18,
    h: 0,
    rotate: -63,
    line: { color: "0F172A", width: 1.5 }
  });
  if (divorced) {
    slide.addShape(pptx.ShapeType.line, {
      x: midX - 0.05,
      y: y,
      w: 0.18,
      h: 0,
      rotate: -63,
      line: { color: "0F172A", width: 1.5 }
    });
  }
}

// A straight line between two partners who have no one between them on their row.
function addStraightCouple(frame: SlideFrame, edge: ExportEdge, p1: { px: number; py: number }, p2: { px: number; py: number }): void {
  const { slide, pptx, nodeSize } = frame;
  const left = p1.px < p2.px ? p1 : p2;
  const right = p1.px < p2.px ? p2 : p1;

  const xStart = left.px + nodeSize / 2;
  const xEnd = right.px - nodeSize / 2;
  const y = left.py;

  slide.addShape(pptx.ShapeType.line, {
    x: xStart,
    y: y,
    w: xEnd - xStart,
    h: 0,
    line: { color: "0F172A", width: edge.type === "consanguinity" ? 2.5 : 1.5 }
  });

  if (edge.type === "divorced" || edge.type === "separated") {
    addDivorceSlashes(frame, (xStart + xEnd) / 2, y, edge.type === "divorced");
  }
}

// Couples: a loop below the row when someone sits between the partners, otherwise a straight line.
export function addCoupleEdges(frame: SlideFrame, canvas: ExportCanvas, offsets: Map<string, number>, positions: PersonPositions): void {
  const coupleEdges = canvas.edges.filter(e => e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated");
  for (const edge of coupleEdges) {
    const loopWidth = edge.type === "consanguinity" ? 2.5 : 1.5;
    const loop = loopEdgeGeometry(edge, canvas.nodes, canvas.edges, DEFAULT_CANVAS_CONFIG, { strokeWidth: 1.5, renderOffsets: offsets });
    if (loop) {
      for (const d of loop.paths) addCanvasPath(frame, d, loopWidth);
      for (const d of loop.slashes) addCanvasPath(frame, d, 1.5);
      continue;
    }
    const p1 = positions.get(edge.sourceId);
    const p2 = positions.get(edge.targetId);
    if (!p1 || !p2) continue;
    addStraightCouple(frame, edge, p1, p2);
  }
}

// Family drops use the same segments as the screen. Each family is one freeform, as on screen it is one path.
export function addFamilyDrops(
  frame: SlideFrame,
  canvas: ExportCanvas,
  families: FamilyGroup[],
  annotations: PedigreeAnnotation[],
  offsets: Map<string, number>,
): void {
  for (const family of families) {
    const paths = familyDropPaths({
      parentIds: family.parentIds,
      childIds: family.childIds,
      nodes: canvas.nodes,
      edges: canvas.edges,
      edgeType: family.edgeType,
      annotations,
      showAutoLabels: false,
      parentOffsets: offsets,
      childOffsets: offsets,
      config: DEFAULT_CANVAS_CONFIG,
    });
    if (paths) addCanvasPath(frame, paths.join(" "), 1.5);
  }
}
