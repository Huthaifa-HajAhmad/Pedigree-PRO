import { computeLegendItems } from "../legend";
import { drawLegendStrip, LEGEND_CARD_H } from "./legend-strip";
import { CW, drawPageFooter, M, type PdfDocument, type ReportData, type ReportState } from "./report-frame";
import { drawPageHeader } from "./report-pages";
import { drawSummaryMetrics } from "./summary-cards";

// The pedigree drawing captured as an image, with its size in canvas units.
export interface PedigreeFigure {
  dataUrl: string;
  vb: { w: number; h: number };
}

const DEFAULT_NOTE = "No general pedigree notes documented.";
const DIAGRAM_TOP = 32;

// The pedigree drawing, centred in a framed box with the patient ID in its corner.
function drawFigureBox(state: ReportState, figure: PedigreeFigure, boxH: number): void {
  const { doc, info } = state;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(M, DIAGRAM_TOP, CW, boxH, 2.5, 2.5, "FD");

  const imgW = figure.vb.w;
  const imgH = figure.vb.h;
  const imgCW = CW - 6;
  const imgCH = boxH - 6;
  const imgScale = Math.min(imgCW / imgW, imgCH / imgH);
  const drawW = imgW * imgScale;
  const drawH = imgH * imgScale;
  const imgX = M + 3 + (imgCW - drawW) / 2;
  const imgY = DIAGRAM_TOP + 3 + (imgCH - drawH) / 2;

  doc.addImage(figure.dataUrl, "PNG", imgX, imgY, drawW, drawH);

  if (info.patientId) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.text(`Patient ID: #${info.patientId}`, M + 5, DIAGRAM_TOP + 6);
  }
}

// The indication and notes box. Shows up to three lines and returns its height.
function drawNotesBox(doc: PdfDocument, notesY: number, notesText: string): number {
  const notesH = 20;
  doc.setFillColor(250, 250, 250);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(M, notesY, CW, notesH, 1.5, 1.5, "FD");

  doc.setTextColor(15, 23, 42); doc.setFontSize(6.5); doc.setFont("helvetica", "bold");
  doc.text("Clinical Indication & Notes:", M + 3, notesY + 5);
  doc.setTextColor(71, 85, 105); doc.setFont("helvetica", "normal");
  const noteLines = doc.splitTextToSize(notesText, CW - 6);
  doc.text(noteLines.slice(0, 3), M + 3, notesY + 9.5);
  return notesH;
}

// The first page: the pedigree figure, its legend, the notes and the summary metrics.
export function drawPedigreePage(state: ReportState, data: ReportData, figure: PedigreeFigure): void {
  drawPageHeader(state, "");

  const notesText = state.info.notes?.trim() ?? "";
  const hasNotes = notesText !== "" && notesText !== DEFAULT_NOTE && notesText.toLowerCase() !== "no general pedigree notes documented";

  const boxH = hasNotes ? 110 : 125;
  drawFigureBox(state, figure, boxH);

  const legendY = DIAGRAM_TOP + boxH + 4;
  drawLegendStrip(state.doc, legendY, computeLegendItems({ nodes: data.nodes, edges: data.edges, annotations: data.annotations }));

  const notesY = legendY + LEGEND_CARD_H + 4;
  const notesH = hasNotes ? drawNotesBox(state.doc, notesY, notesText) : 0;
  drawSummaryMetrics(state.doc, data, notesY + (notesH ? notesH + 4 : 0));

  drawPageFooter(state.doc, state.pageNum);
}
