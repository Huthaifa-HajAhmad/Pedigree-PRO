import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";
import type { SlideFrame } from "./slide-frame";

const PATTERN_COLOR = "64748B";

// A legend swatch for a shading style: a white circle with the pattern drawn on it.
export function addShadingGlyph(frame: SlideFrame, style: string, lx: number, ly: number, lSize: number): void {
  const { slide, pptx } = frame;
  slide.addShape(pptx.ShapeType.ellipse, {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fill: { color: "FFFFFF" },
    line: { color: "0F172A", width: 1 }
  });

  if (style === "solid") {
    slide.addShape(pptx.ShapeType.ellipse, {
      x: lx,
      y: ly - lSize / 2,
      w: lSize,
      h: lSize,
      fill: { color: PATTERN_COLOR },
      line: { color: PATTERN_COLOR, width: 0 }
    });
  } else if (style && (style === "left-half" || style === "right-half" || style === "top-half" || style === "bottom-half" || style === "quadrant" || style.startsWith("q"))) {
    addQuadrantSwatch(frame, style, lx, ly, lSize);
  } else if (style === "striped") {
    slide.addShape(pptx.ShapeType.line, {
      x: lx + 0.05,
      y: ly,
      w: lSize - 0.1,
      h: 0,
      line: { color: PATTERN_COLOR, width: 1.5 },
      rotate: 45
    });
  } else if (style === "cross-hatched") {
    slide.addShape(pptx.ShapeType.line, {
      x: lx + 0.05,
      y: ly,
      w: lSize - 0.1,
      h: 0,
      line: { color: PATTERN_COLOR, width: 1.2 },
      rotate: 45
    });
    slide.addShape(pptx.ShapeType.line, {
      x: lx + 0.05,
      y: ly,
      w: lSize - 0.1,
      h: 0,
      line: { color: PATTERN_COLOR, width: 1.2 },
      rotate: -45
    });
  } else if (style === "dots") {
    slide.addShape(pptx.ShapeType.ellipse, {
      x: lx + lSize / 2 - 0.03,
      y: ly - 0.03,
      w: 0.06,
      h: 0.06,
      fill: { color: PATTERN_COLOR },
      line: { color: PATTERN_COLOR, width: 0 }
    });
  }
}

// The filled quarters of a quadrant style, with an outline circle drawn over them.
function addQuadrantSwatch(frame: SlideFrame, style: string, lx: number, ly: number, lSize: number): void {
  const { slide, pptx } = frame;
  const [q1, q2, q3, q4] = getQuadrantsForStyle(style);
  const quarter = (x: number, y: number) => slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w: lSize / 2,
    h: lSize / 2,
    fill: { color: PATTERN_COLOR },
    line: { color: PATTERN_COLOR, width: 0 }
  });
  if (q1) quarter(lx + lSize / 2, ly - lSize / 2);
  if (q2) quarter(lx, ly - lSize / 2);
  if (q3) quarter(lx, ly);
  if (q4) quarter(lx + lSize / 2, ly);
  slide.addShape(pptx.ShapeType.ellipse, {
    x: lx,
    y: ly - lSize / 2,
    w: lSize,
    h: lSize,
    fill: { color: "transparent" },
    line: { color: "0F172A", width: 1 }
  });
}
