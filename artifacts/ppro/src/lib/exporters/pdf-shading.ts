import type { jsPDF } from "jspdf";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";

// One filled sector of a circle, drawn as eight thin triangles.
function drawWedge(doc: jsPDF, cx: number, cy: number, r: number, startAngle: number, endAngle: number): void {
  const steps = 8;
  const angleStep = (endAngle - startAngle) / steps;
  for (let i = 0; i < steps; i++) {
    const a1 = startAngle + i * angleStep;
    const a2 = a1 + angleStep;
    doc.triangle(
      cx, cy,
      cx + r * Math.cos(a1), cy + r * Math.sin(a1),
      cx + r * Math.cos(a2), cy + r * Math.sin(a2),
      "F"
    );
  }
}

// Diagonal lines for the striped and cross-hatched styles. The cross-hatched style adds the second diagonal set.
function drawHatch(doc: jsPDF, cx: number, cy: number, r: number, crossed: boolean): void {
  doc.setLineWidth(0.3);
  const offset = r * 0.707;
  doc.line(cx - offset, cy + offset, cx + offset, cy - offset);
  doc.line(cx - offset * 0.5, cy, cx, cy - offset * 0.5);
  doc.line(cx, cy + offset * 0.5, cx + offset * 0.5, cy);
  if (!crossed) return;
  doc.line(cx - offset, cy - offset, cx + offset, cy + offset);
  doc.line(cx - offset * 0.5, cy, cx, cy + offset * 0.5);
  doc.line(cx, cy - offset * 0.5, cx + offset * 0.5, cy);
}

function drawDots(doc: jsPDF, cx: number, cy: number, r: number): void {
  doc.circle(cx, cy, 0.35, "F");
  doc.circle(cx - r * 0.4, cy - r * 0.4, 0.25, "F");
  doc.circle(cx + r * 0.4, cy - r * 0.4, 0.25, "F");
  doc.circle(cx - r * 0.4, cy + r * 0.4, 0.25, "F");
  doc.circle(cx + r * 0.4, cy + r * 0.4, 0.25, "F");
}

// Fills the quarters named by a style such as "left-half" or "q1,q4".
function drawQuarters(doc: jsPDF, cx: number, cy: number, r: number, style: string): void {
  const [q1, q2, q3, q4] = getQuadrantsForStyle(style);
  if (q1) drawWedge(doc, cx, cy, r, -Math.PI / 2, 0);
  if (q2) drawWedge(doc, cx, cy, r, Math.PI, Math.PI * 1.5);
  if (q3) drawWedge(doc, cx, cy, r, Math.PI / 2, Math.PI);
  if (q4) drawWedge(doc, cx, cy, r, 0, Math.PI / 2);
}

export function drawShadedCircleInPdf(doc: jsPDF, lx: number, LYc: number, LS: number, style: string): void {
  const r = LS / 2;
  const cx = lx + r;
  const cy = LYc;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.35);
  doc.circle(cx, cy, r, "FD");

  doc.setFillColor(71, 85, 105);
  doc.setDrawColor(71, 85, 105);

  if (style === "solid") doc.circle(cx, cy, r, "FD");
  else if (style === "striped") drawHatch(doc, cx, cy, r, false);
  else if (style === "cross-hatched") drawHatch(doc, cx, cy, r, true);
  else if (style === "dots") drawDots(doc, cx, cy, r);
  else drawQuarters(doc, cx, cy, r, style);
}
