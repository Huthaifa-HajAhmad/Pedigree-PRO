import type { ExportAnnotation, ExportEdge, ExportInfo, ExportNode } from "../types";

// A4 page size and margins, in millimetres.
export const PW = 210;
export const PH = 297;
export const M = 12;
export const CW = PW - 2 * M;

export type PdfDocument = InstanceType<typeof import("jspdf").jsPDF>;

// The people, links and counts the report is built from.
export interface ReportData {
  nodes: ExportNode[];
  // Only links between two people who are in the pedigree.
  edges: ExportEdge[];
  annotations: ExportAnnotation[];
  byId: Map<string, ExportNode>;
  genMap: Map<string, number>;
  maxGen: number;
  penetrance?: number;
  carrierFrequency?: number;
}

// The page being written. `y` is the next free line on the current page, in millimetres.
export interface ReportState {
  doc: PdfDocument;
  info: ExportInfo;
  today: string;
  pageNum: number;
  y: number;
}

// A grey bar with a bold title. Returns the height the content below it starts at.
export function drawSectionBar(doc: PdfDocument, title: string, y: number): number {
  doc.setFillColor(248, 250, 252);
  doc.rect(M, y, CW, 9, "F");

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(M, y + 9, PW - M, y + 9);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(title, M + 3, y + 6.2);

  return y + 14;
}

// The line at the foot of each page, with the page number on the right.
export function drawPageFooter(doc: PdfDocument, page: number): void {
  const fy = PH - 8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(M, fy, PW - M, fy);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(5.5);
  doc.setFont("helvetica", "normal");
  doc.text("For use by licensed genetic counselors only. Not for independent patient distribution.", M, fy + 4);
  doc.text(`Page ${page}`, PW - M, fy + 4, { align: "right" });
}
