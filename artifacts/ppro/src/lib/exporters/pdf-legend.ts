import type { jsPDF } from "jspdf";
import { computeLegendItems } from "./legend";
import { LEGEND_H, type PageLayout } from "./pdf-layout";
import { drawShadedCircleInPdf } from "./pdf-shading";
import type { ExportCanvas } from "./types";

const LEGEND_LS = 4;
const SYMBOL_RGB = [71, 85, 105] as const;

type LegendSymbol = (doc: jsPDF, lx: number, LYc: number, LS: number) => void;

function diamondSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  const dc = lx + LS / 2;
  doc.lines([[LS / 2, LS / 2], [-LS / 2, LS / 2], [-LS / 2, -LS / 2]], dc, LYc - LS / 2, [1, 1], "FD", true);
}

function sabSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  doc.setFillColor(100, 116, 139);
  const tx = lx + LS / 2;
  const ty = LYc + LS / 6;
  doc.triangle(tx, ty - LS / 2, tx - LS / 2, ty + LS / 3, tx + LS / 2, ty + LS / 3, "FD");
}

// A smaller square with a slash, and "SB" written beside it.
function stillbirthSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  const scaleLS = LS * 0.65;
  const offset = (LS - scaleLS) / 2;
  const lxScaled = lx + offset;
  const lycScaled = LYc;
  doc.rect(lxScaled, lycScaled - scaleLS / 2, scaleLS, scaleLS, "FD");
  doc.line(lxScaled - 1, lycScaled + scaleLS / 2 + 1, lxScaled + scaleLS + 1, lycScaled - scaleLS / 2 - 1);
  doc.setFontSize(4);
  doc.text("SB", lxScaled + scaleLS + 1, lycScaled + scaleLS / 2);
}

function carrierSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  doc.circle(lx + LS / 2, LYc, LS / 2, "FD");
  doc.setFillColor(13, 148, 136);
  doc.circle(lx + LS / 2, LYc, LS / 5, "FD");
}

function slashSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  doc.rect(lx, LYc - LS / 2, LS, LS, "FD");
  doc.line(lx, LYc + LS / 2, lx + LS, LYc - LS / 2);
}

// The arrow that marks the proband. Its label is written by the caller like any other.
function arrowSymbol(doc: jsPDF, lx: number, LYc: number): void {
  doc.setDrawColor(30, 41, 59);
  doc.setFillColor(30, 41, 59);
  doc.setLineWidth(0.45);
  doc.line(lx, LYc + 1.5, lx + 2.2, LYc - 0.7);
  doc.triangle(lx + 3.0, LYc - 1.5, lx + 1.2, LYc - 1.5, lx + 3.0, LYc + 0.3, "FD");
}

function dblLineSymbol(doc: jsPDF, lx: number, LYc: number, LS: number): void {
  doc.setDrawColor(71, 85, 105);
  doc.line(lx, LYc - 0.8, lx + LS, LYc - 0.8);
  doc.line(lx, LYc + 0.8, lx + LS, LYc + 0.8);
}

const LEGEND_SYMBOLS = new Map<string, LegendSymbol>([
  ["square", (doc, lx, LYc, LS) => doc.rect(lx, LYc - LS / 2, LS, LS, "FD")],
  ["circle", (doc, lx, LYc, LS) => doc.circle(lx + LS / 2, LYc, LS / 2, "FD")],
  ["diamond", diamondSymbol],
  ["pregnancy", diamondSymbol],
  ["sab", sabSymbol],
  ["stillbirth", stillbirthSymbol],
  ["filled", (doc, lx, LYc, LS) => {
    doc.setFillColor(225, 29, 72);
    doc.circle(lx + LS / 2, LYc, LS / 2, "FD");
  }],
  ["carrier", carrierSymbol],
  ["slash", slashSymbol],
  ["unknown-status", (doc, lx, LYc, LS) => doc.text("?", lx + LS / 2, LYc + 1.2, { align: "center" })],
  ["arrow", (doc, lx, LYc) => arrowSymbol(doc, lx, LYc)],
  ["dbl-line", dblLineSymbol],
]);

function drawLegendSymbol(doc: jsPDF, shape: string, lx: number, LYc: number, LS: number): void {
  if (shape.startsWith("shading-")) {
    drawShadedCircleInPdf(doc, lx, LYc, LS, shape.replace("shading-", ""));
    return;
  }
  LEGEND_SYMBOLS.get(shape)?.(doc, lx, LYc, LS);
}

// The legend strip: one symbol and label per shape present, then the notes on the right.
export function drawLegend(doc: jsPDF, canvas: ExportCanvas, notes: string | null | undefined, page: PageLayout): void {
  const { PW, M, CW, legendY } = page;
  const LYc = legendY + LEGEND_H / 2;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(M, legendY, CW, LEGEND_H, 2, 2, "FD");

  let lx = M + 4;
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");

  for (const item of computeLegendItems(canvas)) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...SYMBOL_RGB);
    doc.setLineWidth(0.35);
    drawLegendSymbol(doc, item.shape, lx, LYc, LEGEND_LS);

    doc.setTextColor(...SYMBOL_RGB);
    doc.text(item.label, lx + LEGEND_LS + 2, LYc + 1.2);
    lx += LEGEND_LS + doc.getTextWidth(item.label) + 8;
    // The arrow never stops the legend early, so it is always drawn.
    if (item.shape !== "arrow" && lx > PW - 40) break;
  }

  if (notes) {
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "italic");
    doc.text(`Notes: ${notes.slice(0, 150)}`, PW - M - 2, LYc + 1.2, { align: "right", maxWidth: 100 });
  }
}
