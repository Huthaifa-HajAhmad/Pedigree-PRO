import type { ExportNode } from "../types";
import type { PptxSlide, SlideFrame } from "./slide-frame";

type ShapeOptions = NonNullable<Parameters<PptxSlide["addShape"]>[1]>;

// The main symbol of a person (square, circle, diamond or triangle), with its adoption brackets and text inside.
export function addPersonBody(frame: SlideFrame, n: ExportNode, px: number, py: number, nodeS: number): void {
  const { slide, pptx } = frame;
  let shapeType = pptx.ShapeType.rect;
  const shapeOpts: ShapeOptions = {
    x: px - nodeS / 2,
    y: py - nodeS / 2,
    w: nodeS,
    h: nodeS,
    fill: { color: n.affected ? "0F172A" : "FFFFFF" },
    line: { color: "0F172A", width: 1.5 }
  };

  if (n.type === "female") {
    shapeType = pptx.ShapeType.ellipse;
  } else if (n.type === "unknown" || n.type === "pregnancy") {
    shapeType = pptx.ShapeType.diamond;
  } else if (n.type === "sab") {
    shapeType = pptx.ShapeType.triangle;
    shapeOpts.fill = { color: "64748B" };
    shapeOpts.line = { color: "64748B", width: 1 };
  }

  slide.addShape(shapeType, shapeOpts);

  // Adoption is indicated with square brackets around the symbol.
  if (n.adopted) {
    const bw = nodeS * 0.42;
    const bh = nodeS * 1.05;
    slide.addText("[", {
      x: px - nodeS / 2 - bw,
      y: py - bh / 2,
      w: bw,
      h: bh,
      fontSize: Math.max(8, nodeS * 22),
      color: "0F172A",
      fontFace: "Arial",
      align: "right",
      valign: "middle"
    });
    slide.addText("]", {
      x: px + nodeS / 2,
      y: py - bh / 2,
      w: bw,
      h: bh,
      fontSize: Math.max(8, nodeS * 22),
      color: "0F172A",
      fontFace: "Arial",
      align: "left",
      valign: "middle"
    });
  }

  if (n.insideText) {
    slide.addText(n.insideText, {
      x: px - nodeS / 2,
      y: py - nodeS / 2,
      w: nodeS,
      h: nodeS,
      fontSize: Math.max(6, nodeS * 14),
      bold: true,
      color: n.affected ? "FFFFFF" : "0F172A",
      fontFace: "Arial",
      align: "center",
      valign: "middle"
    });
  }
}

// The marks that sit on or beside the symbol: carrier dot, deceased and stillbirth strike, "SB" and proband arrow.
export function addPersonMarks(frame: SlideFrame, n: ExportNode, px: number, py: number, nodeS: number): void {
  const { slide, pptx } = frame;

  if (n.carrier && !n.affected) {
    const dotSize = nodeS * 0.28;
    slide.addShape(pptx.ShapeType.ellipse, {
      x: px - dotSize / 2,
      y: py - dotSize / 2,
      w: dotSize,
      h: dotSize,
      fill: { color: "0D9488" },
      line: { color: "0D9488", width: 0 }
    });
  }

  if (n.deceased || n.stillbirth) {
    slide.addShape(pptx.ShapeType.line, {
      x: px - nodeS * 0.85,
      y: py,
      w: nodeS * 1.7,
      h: 0,
      rotate: -45,
      line: { color: "0F172A", width: 2 }
    });
  }

  if (n.stillbirth) {
    slide.addText("SB", {
      x: px + nodeS / 2,
      y: py + nodeS / 2 - 0.05,
      w: 0.2,
      h: 0.15,
      fontSize: 8,
      color: "0F172A",
      bold: true
    });
  }

  if (n.proband) {
    slide.addShape(pptx.ShapeType.line, {
      x: px - nodeS * 1.203,
      y: py + nodeS * 0.85,
      w: nodeS * 0.707,
      h: 0,
      rotate: -45,
      line: { color: "0F172A", width: 2, endArrowType: "triangle" }
    });
  }
}
