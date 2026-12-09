import { drawShadedCircleInPdf } from "../pdfExporter";
import type { LegendItem } from "../types";
import { CW, M, PW, type PdfDocument } from "./report-frame";

export const LEGEND_CARD_H = 13;

// Draws one legend symbol with its centre at (lx + LS / 2, LYc).
type SymbolDrawer = (doc: PdfDocument, lx: number, LYc: number, LS: number) => void;

const SYMBOL_DRAWERS: Record<string, SymbolDrawer> = {
  square: (doc, lx, LYc, LS) => {
    doc.roundedRect(lx, LYc - LS / 2, LS, LS, 0.5, 0.5, "FD");
  },
  circle: (doc, lx, LYc, LS) => {
    doc.circle(lx + LS / 2, LYc, LS / 2, "FD");
  },
  diamond: drawDiamond,
  pregnancy: drawDiamond,
  sab: (doc, lx, LYc, LS) => {
    doc.setFillColor(100, 116, 139);
    const tx = lx + LS / 2;
    const ty = LYc + LS / 6;
    doc.triangle(tx, ty - LS / 2, tx - LS / 2, ty + LS / 3, tx + LS / 2, ty + LS / 3, "FD");
  },
  stillbirth: (doc, lx, LYc, LS) => {
    const scaleLS = LS * 0.65;
    const offset = (LS - scaleLS) / 2;
    const lxScaled = lx + offset;
    const lycScaled = LYc;
    doc.rect(lxScaled, lycScaled - scaleLS / 2, scaleLS, scaleLS, "FD");
    doc.line(lxScaled - 1, lycScaled + scaleLS / 2 + 1, lxScaled + scaleLS + 1, lycScaled - scaleLS / 2 - 1);
    doc.setFontSize(4);
    doc.text("SB", lxScaled + scaleLS + 1, lycScaled + scaleLS / 2);
  },
  filled: (doc, lx, LYc, LS) => {
    doc.setFillColor(225, 29, 72);
    doc.circle(lx + LS / 2, LYc, LS / 2, "FD");
  },
  carrier: (doc, lx, LYc, LS) => {
    doc.circle(lx + LS / 2, LYc, LS / 2, "FD");
    doc.setFillColor(13, 148, 136);
    doc.circle(lx + LS / 2, LYc, LS / 5, "FD");
  },
  slash: (doc, lx, LYc, LS) => {
    doc.rect(lx, LYc - LS / 2, LS, LS, "FD");
    doc.line(lx, LYc + LS / 2, lx + LS, LYc - LS / 2);
  },
  "unknown-status": (doc, lx, LYc, LS) => {
    doc.text("?", lx + LS / 2, LYc + 1.0, { align: "center" });
  },
  arrow: (doc, lx, LYc) => {
    doc.setDrawColor(30, 41, 59);
    doc.setFillColor(30, 41, 59);
    doc.setLineWidth(0.45);
    doc.line(lx, LYc + 1.5, lx + 2.2, LYc - 0.7);
    doc.triangle(lx + 3.0, LYc - 1.5, lx + 1.2, LYc - 1.5, lx + 3.0, LYc + 0.3, "FD");
  },
  "dbl-line": (doc, lx, LYc, LS) => {
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.35);
    doc.line(lx, LYc - 0.6, lx + LS, LYc - 0.6);
    doc.line(lx, LYc + 0.6, lx + LS, LYc + 0.6);
  },
};

function drawDiamond(doc: PdfDocument, lx: number, LYc: number, LS: number): void {
  const dc = lx + LS / 2;
  doc.lines([[LS / 2, LS / 2], [-LS / 2, LS / 2], [-LS / 2, -LS / 2]], dc, LYc - LS / 2, [1, 1], "FD", true);
}

function drawLegendSymbol(doc: PdfDocument, item: LegendItem, lx: number, LYc: number, LS: number): void {
  if (item.shape.startsWith("shading-")) {
    drawShadedCircleInPdf(doc, lx, LYc, LS, item.shape.replace("shading-", ""));
    return;
  }
  SYMBOL_DRAWERS[item.shape]?.(doc, lx, LYc, LS);
}

// Draws the legend card along the bottom of the first page. Stops early when the row runs out of room.
export function drawLegendStrip(doc: PdfDocument, LY0: number, items: LegendItem[]): void {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(M, LY0, CW, LEGEND_CARD_H, 2, 2, "FD");

  let lx = M + 4;
  const LYc = LY0 + LEGEND_CARD_H / 2;
  const LS = 3.8;
  doc.setFontSize(6.5);

  for (const item of items) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.35);
    drawLegendSymbol(doc, item, lx, LYc, LS);

    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.text(item.label, lx + LS + 2, LYc + 1.0);
    lx += LS + doc.getTextWidth(item.label) + 6;
    // The row check is skipped for arrow entries, so an arrow never ends the row.
    if (item.shape !== "arrow" && lx > PW - 25) break;
  }
}
