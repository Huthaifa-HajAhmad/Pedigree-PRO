import type { jsPDF } from "jspdf";
import { drawText } from "./arabic-text";
import type { RosterPage } from "./clinical-roster";
import type { ExportAnnotation } from "./types";

const MAX_ANNOTATIONS = 12;
const FIRST_LINE = 6;
const NEXT_LINE = 3;

interface AnnotationData {
  /** Who the annotation is attached to, or "" for a free note. */
  nameOf: (nodeId: string) => string;
  font: string;
}

function channel(color: string, from: number, fallback: number): number {
  return parseInt(color.slice(from, from + 2), 16) || fallback;
}

/** Draws the name in the annotation's colour and returns the room it takes. */
function drawName(doc: jsPDF, page: RosterPage, annotation: ExportAnnotation, data: AnnotationData, y: number): number {
  const name = annotation.nodeId ? data.nameOf(annotation.nodeId) : "";
  if (!name) return 0;
  const { color } = annotation;
  doc.setFontSize(6);
  doc.setFont(data.font, "bold");
  doc.setTextColor(channel(color, 1, 80), channel(color, 3, 130), channel(color, 5, 80));
  // Left to right even for an Arabic name, so the colon stays next to the text.
  drawText(doc, `${name}:`, page.left, y, false);
  return doc.getTextWidth(`${name}: `);
}

function drawAnnotation(
  doc: jsPDF,
  page: RosterPage,
  annotation: ExportAnnotation,
  data: AnnotationData,
  startY: number,
): number {
  let y = startY + FIRST_LINE > page.bottom ? page.breakPage() : startY;
  const indent = drawName(doc, page, annotation, data, y + 3.5);
  const x = page.left + indent + 1;
  doc.setFontSize(6);
  doc.setFont(data.font, "normal");
  const lines = doc.splitTextToSize(annotation.text, page.width - indent - 12) as string[];
  doc.setTextColor(120, 120, 120);
  doc.setFontSize(5);
  doc.text(`(${annotation.position})`, page.left + page.width, y + 3.5, { align: "right" });
  lines.forEach((line, i) => {
    if (i > 0) y += NEXT_LINE;
    if (y + FIRST_LINE > page.bottom) y = page.breakPage();
    doc.setFontSize(6);
    doc.setFont(data.font, "normal");
    doc.setTextColor(80, 80, 80);
    drawText(doc, line, x, y + 3.5);
  });
  return y + FIRST_LINE;
}

/** Draws the annotation list from `startY`, adding pages as needed, and returns where it ends. */
export function drawAnnotationList(
  doc: jsPDF,
  page: RosterPage,
  annotations: ExportAnnotation[],
  data: AnnotationData,
  startY: number,
): number {
  let y = startY;
  for (const annotation of annotations.slice(0, MAX_ANNOTATIONS)) {
    y = drawAnnotation(doc, page, annotation, data, y);
  }
  if (annotations.length > MAX_ANNOTATIONS) {
    doc.setTextColor(120, 120, 120);
    doc.setFontSize(5.5);
    doc.text(`... and ${annotations.length - MAX_ANNOTATIONS} more annotation(s)`, page.left, y + 3);
  }
  return y;
}
