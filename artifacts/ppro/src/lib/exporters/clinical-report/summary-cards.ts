import { CW, drawSectionBar, M, type PdfDocument, type ReportData } from "./report-frame";

const SUM_COL_W = (CW - 6) / 3;
const SUM_COL_H = 30;

interface SummaryRow {
  label: string;
  val: string;
}

function drawSumCard(doc: PdfDocument, title: string, items: SummaryRow[], startX: number, startY: number): void {
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(startX, startY, SUM_COL_W, SUM_COL_H, 1.5, 1.5, "FD");

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(startX + 0.1, startY + 0.1, SUM_COL_W - 0.2, 6, 1.5, 1.5, "F");
  doc.rect(startX + 0.1, startY + 5, SUM_COL_W - 0.2, 1.1, "F");
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(startX, startY + 6, startX + SUM_COL_W, startY + 6);

  doc.setTextColor(71, 85, 105); doc.setFontSize(7); doc.setFont("helvetica", "bold");
  doc.text(title.toUpperCase(), startX + 3.5, startY + 4.5);

  let ly = startY + 11.5;
  for (const item of items) {
    doc.setTextColor(100, 116, 139); doc.setFontSize(6.5); doc.setFont("helvetica", "normal");
    doc.text(item.label, startX + 3.5, ly);
    doc.setTextColor(15, 23, 42); doc.setFontSize(6.5); doc.setFont("helvetica", "bold");
    doc.text(item.val, startX + SUM_COL_W - 3.5, ly, { align: "right" });
    ly += 5.5;
  }
}

// The "Pedigree Summary Metrics" bar and its three cards: demographics, clinical status and structure.
export function drawSummaryMetrics(doc: PdfDocument, data: ReportData, startY: number): void {
  const y = drawSectionBar(doc, "PEDIGREE SUMMARY METRICS", startY);
  const { nodes, edges } = data;

  const totalCount = nodes.length;
  const maleCount = nodes.filter(n => n.type === "male").length;
  const femaleCount = nodes.filter(n => n.type === "female").length;
  const unknownCount = nodes.filter(n => n.type === "unknown" || n.type === "pregnancy" || n.type === "sab").length;

  const affectedCount = nodes.filter(n => n.affected).length;
  const carrierCount = nodes.filter(n => n.carrier && !n.affected).length;
  const deceasedCount = nodes.filter(n => n.deceased).length;

  const couplesCount = edges.filter(e => e.type !== "parent-child").length;
  const linksCount = edges.filter(e => e.type === "parent-child").length;

  drawSumCard(doc, "Demographics", [
    { label: "Total Individuals", val: `${totalCount}` },
    { label: "Males / Females", val: `${maleCount} / ${femaleCount}` },
    { label: "Other / Unknown", val: `${unknownCount}` }
  ], M, y);

  drawSumCard(doc, "Clinical Status", [
    { label: "Affected Individuals", val: `${affectedCount}` },
    { label: "Carrier Status", val: `${carrierCount}` },
    { label: "Deceased Members", val: `${deceasedCount}` }
  ], M + SUM_COL_W + 3, y);

  drawSumCard(doc, "Pedigree Structure", [
    { label: "Generations", val: `${data.maxGen}` },
    { label: "Relationships", val: `${couplesCount}` },
    { label: "Parent-Child Links", val: `${linksCount}` }
  ], M + 2 * SUM_COL_W + 6, y);
}
