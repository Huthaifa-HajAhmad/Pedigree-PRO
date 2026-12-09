import type { ExportNode } from "../types";

// The pptxgenjs document and slide types, read from the library's own typings.
export type PptxDocument = InstanceType<typeof import("pptxgenjs").default>;
export type PptxSlide = ReturnType<PptxDocument["addSlide"]>;

export const SLIDE_WIDTH = 13.33;
export const SLIDE_HEIGHT = 7.5;

// Slide position in inches of each person, by person id.
export type PersonPositions = Map<string, { px: number; py: number }>;

// What the shape writers need: the slide, the document (for its shape names), the map from canvas units
// to slide inches, and the size of a person's symbol in inches.
export interface SlideFrame {
  pptx: PptxDocument;
  slide: PptxSlide;
  toSlide: (x: number, y: number) => { x: number; y: number };
  scale: number;
  nodeSize: number;
}

// Fits the pedigree into the slide area below the title. The same map places people, loops and family drops.
export function fitPedigreeToSlide(nodes: ExportNode[], offsets: Map<string, number>): Pick<SlideFrame, "toSlide" | "scale" | "nodeSize"> {
  const margin = 0.6;
  const dw = SLIDE_WIDTH - 2 * margin;
  const dh = SLIDE_HEIGHT - 2 * margin - 0.8;

  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y + (offsets.get(n.id) ?? 0));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const padX = 60;
  const padY = 60;
  const boxMinX = minX - padX;
  const boxMaxX = maxX + padX;
  const boxMinY = minY - padY;
  const boxMaxY = maxY + padY;

  const boxW = boxMaxX - boxMinX;
  const boxH = boxMaxY - boxMinY;

  const scale = Math.min(dw / boxW, dh / boxH);
  const nodeSize = Math.max(0.38, Math.min(44 * scale, 0.8));

  const toSlide = (x: number, y: number) => ({
    x: margin + (dw - boxW * scale) / 2 + (x - boxMinX) * scale,
    y: 0.8 + (dh - boxH * scale) / 2 + (y - boxMinY) * scale,
  });

  return { toSlide, scale, nodeSize };
}
