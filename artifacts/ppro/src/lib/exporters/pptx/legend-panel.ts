import { computeLegendItems } from "../legend";
import type { ExportCanvas, LegendItem } from "../types";
import { addShadingGlyph } from "./legend-shading";
import { SLIDE_HEIGHT, type PptxDocument, type PptxSlide, type SlideFrame } from "./slide-frame";

// Legend entries whose glyph is drawn by hand below, so the common symbol is not drawn for them.
const DRAWN_BY_HAND = new Set(["carrier", "slash", "arrow", "dbl-line", "unknown-status"]);

type ShapeOptions = NonNullable<Parameters<PptxSlide["addShape"]>[1]>;

// The basic symbol for a legend entry: its shape type and options.
function basicLegendSymbol(pptx: PptxDocument, item: LegendItem, lx: number, ly: number, lSize: number) {
  let shapeType = pptx.ShapeType.rect;
  const shapeOpts: ShapeOptions = {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fill: { color: "FFFFFF" },
    line: { color: "0F172A", width: 1 }
  };
  if (item.shape === "circle") {
    shapeType = pptx.ShapeType.ellipse;
  } else if (item.shape === "diamond" || item.shape === "pregnancy") {
    shapeType = pptx.ShapeType.diamond;
  } else if (item.shape === "sab") {
    shapeType = pptx.ShapeType.triangle;
    shapeOpts.fill = { color: "64748B" };
    shapeOpts.line = { color: "64748B", width: 1 };
  } else if (item.shape === "filled") {
    shapeOpts.fill = { color: "0F172A" };
  }
  return { shapeType, shapeOpts };
}

function addCarrierGlyph(frame: SlideFrame, lx: number, ly: number, lSize: number): void {
  const { slide, pptx } = frame;
  slide.addShape(pptx.ShapeType.ellipse, {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fill: { color: "FFFFFF" },
    line: { color: "0F172A", width: 1 }
  });
  const dotSize = lSize * 0.3;
  slide.addShape(pptx.ShapeType.ellipse, {
    x: lx + lSize / 2 - dotSize / 2,
    y: ly - dotSize / 2,
    w: dotSize,
    h: dotSize,
    fill: { color: "0D9488" },
    line: { color: "0D9488", width: 0 }
  });
}

function addSlashGlyph(frame: SlideFrame, lx: number, ly: number, lSize: number): void {
  const { slide, pptx } = frame;
  slide.addShape(pptx.ShapeType.rect, {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fill: { color: "FFFFFF" },
    line: { color: "0F172A", width: 1 }
  });
  slide.addShape(pptx.ShapeType.line, {
    x: lx + lSize / 2 - (lSize + 0.1) * 0.707,
    y: ly,
    w: (lSize + 0.1) * 1.414,
    h: 0,
    rotate: -45,
    line: { color: "0F172A", width: 1.5 }
  });
}

function addArrowGlyph(frame: SlideFrame, lx: number, ly: number, lSize: number): void {
  frame.slide.addShape(frame.pptx.ShapeType.line, {
    x: lx - 0.05 - 0.25 * lSize,
    y: ly - 0.1 * lSize,
    w: 1.7 * lSize,
    h: 0,
    rotate: -45,
    line: { color: "0F172A", width: 1.5, endArrowType: "triangle" }
  });
}

function addDblLineGlyph(frame: SlideFrame, lx: number, ly: number, lSize: number): void {
  const { slide, pptx } = frame;
  slide.addShape(pptx.ShapeType.line, {
    x: lx,
    y: ly - 0.03,
    w: lSize,
    h: 0,
    line: { color: "0F172A", width: 1 }
  });
  slide.addShape(pptx.ShapeType.line, {
    x: lx,
    y: ly + 0.03,
    w: lSize,
    h: 0,
    line: { color: "0F172A", width: 1 }
  });
}

// The glyphs that are drawn by hand rather than as one common shape.
function drawHandDrawnGlyph(frame: SlideFrame, item: LegendItem, lx: number, ly: number, lSize: number): void {
  if (item.shape === "carrier") {
    addCarrierGlyph(frame, lx, ly, lSize);
  } else if (item.shape === "slash") {
    addSlashGlyph(frame, lx, ly, lSize);
  } else if (item.shape === "arrow") {
    addArrowGlyph(frame, lx, ly, lSize);
  } else if (item.shape === "dbl-line") {
    addDblLineGlyph(frame, lx, ly, lSize);
  } else if (item.shape.startsWith("shading-")) {
    addShadingGlyph(frame, item.shape.replace("shading-", ""), lx, ly, lSize);
  }
}

// A single centred letter inside the legend symbol, such as "?" or "P".
function addLegendLetter(frame: SlideFrame, letter: string, lx: number, ly: number, lSize: number): void {
  frame.slide.addText(letter, {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fontSize: 7,
    bold: true,
    color: "0F172A",
    fontFace: "Arial",
    align: "center",
    valign: "middle"
  });
}

function addLegendGlyph(frame: SlideFrame, item: LegendItem, lx: number, ly: number, lSize: number): void {
  drawHandDrawnGlyph(frame, item, lx, ly, lSize);

  if (!DRAWN_BY_HAND.has(item.shape)) {
    const { shapeType, shapeOpts } = basicLegendSymbol(frame.pptx, item, lx, ly, lSize);
    frame.slide.addShape(shapeType, shapeOpts);
  }

  if (item.shape === "unknown-status") addLegendLetter(frame, "?", lx, ly, lSize);
  // Pregnancy carries a "P" inside the diamond, matching the canvas and legend panel.
  if (item.shape === "pregnancy") addLegendLetter(frame, "P", lx, ly, lSize);
}

// The key at the bottom of the slide: one symbol and label per kind of person or relationship on the chart.
export function addLegend(frame: SlideFrame, canvas: ExportCanvas): void {
  const legY = SLIDE_HEIGHT - 0.7;
  const legW = 1.3;

  computeLegendItems(canvas).forEach((item, i) => {
    const lx = 0.6 + i * legW;
    const ly = legY + 0.15;
    const lSize = 0.2;

    addLegendGlyph(frame, item, lx, ly, lSize);

    frame.slide.addText(item.label, {
      x: lx + lSize + 0.06,
      y: ly - 0.12,
      w: legW - lSize - 0.08,
      h: 0.3,
      fontSize: 8,
      color: "475569",
      fontFace: "Arial",
      align: "left",
      valign: "middle"
    });
  });
}
