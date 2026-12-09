import type { ExportAnnotation, ExportNode } from "../types";
import { CW, drawSectionBar, M, PW, type ReportData, type ReportState } from "./report-frame";

const MAX_ANNOTATIONS = 12;

// The list of annotations at the end of the analysis page. Only the first 12 are written, with a count of the rest.
export function drawAnnotationSection(state: ReportState, data: ReportData): void {
  const { doc } = state;
  const allAnns = data.annotations;
  if (allAnns.length === 0) return;

  state.y = drawSectionBar(doc, "ANNOTATIONS", state.y + 2);
  for (let i = 0; i < Math.min(allAnns.length, MAX_ANNOTATIONS); i++) {
    const ann = allAnns[i];
    if (!ann) continue;
    drawAnnotationLine(state, ann, data.byId);
    state.y += 6;
  }
  if (allAnns.length > MAX_ANNOTATIONS) {
    doc.setTextColor(120, 120, 120); doc.setFontSize(5.5);
    doc.text(`... and ${allAnns.length - MAX_ANNOTATIONS} more annotation(s)`, M, state.y + 3);
  }
}

// One annotation: the person's name in the annotation colour, the text, and the position on the right.
function drawAnnotationLine(state: ReportState, ann: ExportAnnotation, byId: Map<string, ExportNode>): void {
  const { doc } = state;
  const cy = state.y;
  const isFreeAnnotation = !ann.nodeId;
  const node = isFreeAnnotation ? undefined : byId.get(ann.nodeId);
  const nl = isFreeAnnotation ? "" : (node?.label || node?.type || ann.nodeId);
  const r = parseInt(ann.color.slice(1, 3), 16) || 80;
  const g = parseInt(ann.color.slice(3, 5), 16) || 130;
  const b = parseInt(ann.color.slice(5, 7), 16) || 80;
  doc.setFontSize(6); doc.setFont("helvetica", "bold");
  const prefixText = nl ? `${nl}:` : "";
  let prefixW = 0;
  if (prefixText) {
    doc.setTextColor(r, g, b);
    doc.text(prefixText, M, cy + 3.5);
    prefixW = doc.getTextWidth(`${prefixText} `);
  }
  doc.setFont("helvetica", "normal"); doc.setTextColor(80, 80, 80);
  const annLines = doc.splitTextToSize(ann.text, CW - prefixW - 12);
  if (annLines[0]) doc.text(annLines[0], M + prefixW + 1, cy + 3.5);
  doc.setTextColor(120, 120, 120); doc.setFontSize(5);
  doc.text(`(${ann.position})`, PW - M, cy + 3.5, { align: "right" });
}
