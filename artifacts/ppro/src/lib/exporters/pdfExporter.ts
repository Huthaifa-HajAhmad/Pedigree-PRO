import type { jsPDF } from "jspdf";
import { pageLayout, type PageLayout } from "./pdf-layout";
import { drawLegend } from "./pdf-legend";
import { capturePedigreeImage } from "./svgCapture";
import type { ExportCanvas, ExportInfo } from "./types";
import { safeFilename, triggerDownload } from "./utils";

export { drawShadedCircleInPdf } from "./pdf-shading";

// The family ID and print date card, top right of the header.
function drawFamilyCard(doc: jsPDF, title: string, today: string, PW: number, M: number): void {
  const cardX = PW - M - 50;
  const cardY = 8;
  const cardW = 50;
  const cardH = 14;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(cardX, cardY, cardW, cardH, 1, 1, "FD");

  doc.line(cardX + 25, cardY, cardX + 25, cardY + cardH);

  doc.setTextColor(100, 116, 139); doc.setFont("helvetica", "normal"); doc.setFontSize(5.5);
  doc.text("FAMILY ID", cardX + 3, cardY + 4.5);
  doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold"); doc.setFontSize(6.5);
  doc.text(title, cardX + 3, cardY + 9.5);

  doc.setTextColor(100, 116, 139); doc.setFont("helvetica", "normal"); doc.setFontSize(5.5);
  doc.text("PRINT DATE", cardX + 28, cardY + 4.5);
  doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold"); doc.setFontSize(6.5);
  doc.text(today, cardX + 28, cardY + 9.5);
}

function drawHeader(doc: jsPDF, title: string, today: string, page: PageLayout): void {
  const { PW, M } = page;
  doc.setFillColor(15, 23, 42); // Slate-900 top accent
  doc.rect(0, 0, PW, 1.5, "F");

  doc.setDrawColor(226, 232, 240); // Slate-200 border
  doc.setLineWidth(0.35);
  doc.line(M, 26, PW - M, 26);

  doc.setFillColor(15, 23, 42);
  doc.rect(M, 8.5, 2.0, 13, "F");
  doc.setFillColor(13, 148, 136);
  doc.rect(M + 2.8, 8.5, 0.8, 13, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("PEDIGREE DIAGRAM PRINTOUT", M + 5.5, 12.5);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "normal");
  doc.text("GENETIC COUNSELING & FAMILY HEALTH HISTORY", M + 5.5, 16.5);

  doc.setTextColor(13, 148, 136);
  doc.setFontSize(6);
  doc.setFont("helvetica", "bold");
  doc.text("FAMILY PEDIGREE DIAGRAM CHART", M + 5.5, 20.5);

  drawFamilyCard(doc, title, today, PW, M);
}

function drawFooter(doc: jsPDF, page: PageLayout): void {
  const { PW, PH, M } = page;
  const fy = PH - 6;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(M, fy - 2, PW - M, fy - 2);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(5.5);
  doc.setFont("helvetica", "normal");
  doc.text("Pedigree PRO - Generated diagram printout. Licensed clinical use only.", M, fy + 2);
}

// The pedigree picture, scaled to fit the frame between the header and the legend.
function drawPedigreeImage(doc: jsPDF, dataUrl: string, vb: { w: number; h: number }, page: PageLayout): void {
  const { PW, M, legendY } = page;
  const CANVAS_TOP = 30;
  const CANVAS_H = legendY - CANVAS_TOP - 4;
  const CANVAS_W = PW - 2 * M;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(M, CANVAS_TOP, CANVAS_W, CANVAS_H, 2.5, 2.5, "FD");

  const scale = Math.min((CANVAS_W - 12) / vb.w, (CANVAS_H - 12) / vb.h);
  const drawW = vb.w * scale;
  const drawH = vb.h * scale;
  const offsetX = M + 6 + (CANVAS_W - 12 - drawW) / 2;
  const offsetY = CANVAS_TOP + 6 + (CANVAS_H - 12 - drawH) / 2;
  doc.addImage(dataUrl, "PNG", offsetX, offsetY, drawW, drawH);
}

// Loads jsPDF on demand, so the page code is only fetched when a PDF is exported.
function loadJsPdf() {
  return import("jspdf")
    .then((m) => m.jsPDF)
    .catch(() => {
      throw new Error("PDF export requires the jspdf library. Run: pnpm add jspdf");
    });
}

export async function exportPDF(info: ExportInfo, canvas: ExportCanvas): Promise<void> {
  const jsPDF = await loadJsPdf();
  const { dataUrl, vb } = await capturePedigreeImage(canvas.nodes);
  const usePortrait = vb.h / vb.w > 1.3;
  const doc = new jsPDF({ orientation: usePortrait ? "portrait" : "landscape", unit: "mm", format: "a4" });
  const page = pageLayout(usePortrait);
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  drawHeader(doc, info.title, today, page);
  drawLegend(doc, canvas, info.notes, page);
  drawFooter(doc, page);
  drawPedigreeImage(doc, dataUrl, vb, page);

  const pdfBlob = doc.output("blob");
  await triggerDownload(pdfBlob as Blob, `${safeFilename(info.title)}.pdf`);
}
