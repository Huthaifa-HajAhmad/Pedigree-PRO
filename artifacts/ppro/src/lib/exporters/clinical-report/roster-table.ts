import type { ExportNode } from "../types";
import { toRoman } from "../utils";
import { CW, M, PH, type PdfDocument, type ReportState } from "./report-frame";
import { startNextPage } from "./report-pages";

// Column widths in millimetres: individual, generation, status, condition, notes.
const COL_WIDTHS = [30, 14, 28, 38, 76] as const;
const COL_XS = [
  M,
  M + COL_WIDTHS[0],
  M + COL_WIDTHS[0] + COL_WIDTHS[1],
  M + COL_WIDTHS[0] + COL_WIDTHS[1] + COL_WIDTHS[2],
  M + COL_WIDTHS[0] + COL_WIDTHS[1] + COL_WIDTHS[2] + COL_WIDTHS[3],
] as const;
const HEADER_H = 7;

// One person's row, with its text already split into the lines that fit each column.
interface RosterRow {
  n: ExportNode;
  genStr: string;
  statusParts: string;
  wrappedName: string[];
  wrappedCond: string[];
  wrappedNotes: string[];
  rowH: number;
}

function drawRosterHeader(doc: PdfDocument, y: number): void {
  doc.setFillColor(15, 23, 42);
  doc.rect(M, y, CW, HEADER_H, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "bold");

  doc.text("Individual", COL_XS[0] + 2, y + 4.8);
  doc.text("Gen", COL_XS[1] + 2, y + 4.8);
  doc.text("Status", COL_XS[2] + 2, y + 4.8);
  doc.text("Condition / Diagnosis", COL_XS[3] + 2, y + 4.8);
  doc.text("Clinical Notes", COL_XS[4] + 2, y + 4.8);
}

// Splits the text of one row into column lines and works out the row height. The text is split with
// the font that is set when this runs, so it must run before the row is drawn.
function measureRosterRow(doc: PdfDocument, n: ExportNode, genMap: Map<string, number>): RosterRow {
  const nameLabel = n.label ? `${n.label} (${n.id})` : `${n.type} (${n.id})`;
  const genNum = genMap.get(n.id) ?? 1;

  const statusParts = [
    n.proband && "Proband",
    n.affected && "Affected",
    n.carrier && "Carrier",
    n.deceased && "Deceased"
  ].filter(Boolean).join(", ") || "Normal";

  const wrappedNotes = doc.splitTextToSize(n.notes || "-", COL_WIDTHS[4] - 4);
  const wrappedCond = doc.splitTextToSize(n.condition || "-", COL_WIDTHS[3] - 4);
  const wrappedName = doc.splitTextToSize(nameLabel, COL_WIDTHS[0] - 4);

  const linesCount = Math.max(wrappedNotes.length, wrappedCond.length, wrappedName.length, 1);
  return {
    n,
    genStr: toRoman(genNum),
    statusParts,
    wrappedName,
    wrappedCond,
    wrappedNotes,
    rowH: linesCount * 4.5 + 2.5,
  };
}

// The status colour: affected in red, carrier in teal, otherwise grey.
function setStatusStyle(doc: PdfDocument, n: ExportNode): void {
  if (n.affected) {
    doc.setTextColor(225, 29, 72);
    doc.setFont("helvetica", "bold");
  } else if (n.carrier) {
    doc.setTextColor(13, 148, 136);
    doc.setFont("helvetica", "bold");
  } else {
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
  }
}

function drawRosterRow(doc: PdfDocument, row: RosterRow, y: number, isAlt: boolean): void {
  const { n, rowH } = row;
  doc.setFillColor(isAlt ? 248 : 255, isAlt ? 250 : 255, isAlt ? 252 : 255);
  doc.rect(M, y, CW, rowH, "F");

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.line(M, y + rowH, M + CW, y + rowH);

  doc.line(COL_XS[1], y, COL_XS[1], y + rowH);
  doc.line(COL_XS[2], y, COL_XS[2], y + rowH);
  doc.line(COL_XS[3], y, COL_XS[3], y + rowH);
  doc.line(COL_XS[4], y, COL_XS[4], y + rowH);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);

  doc.setTextColor(15, 23, 42);
  if (n.proband || n.affected) doc.setFont("helvetica", "bold");
  for (let i = 0; i < row.wrappedName.length; i++) {
    doc.text(row.wrappedName[i]!, COL_XS[0] + 2, y + 4.5 + i * 4.5);
  }

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(row.genStr, COL_XS[1] + 2, y + 4.5);

  setStatusStyle(doc, n);
  doc.text(row.statusParts, COL_XS[2] + 2, y + 4.5);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  if (n.condition) {
    doc.setFont("helvetica", "bolditalic");
    doc.setTextColor(180, 120, 20);
  }
  for (let i = 0; i < row.wrappedCond.length; i++) {
    doc.text(row.wrappedCond[i]!, COL_XS[3] + 2, y + 4.5 + i * 4.5);
  }

  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  for (let i = 0; i < row.wrappedNotes.length; i++) {
    doc.text(row.wrappedNotes[i]!, COL_XS[4] + 2, y + 4.5 + i * 4.5);
  }
}

// The table of people with a condition, a status, a note or the proband. Rows that do not fit start a new page.
export function drawRosterTable(state: ReportState, people: ExportNode[], genMap: Map<string, number>): void {
  const { doc } = state;
  drawRosterHeader(doc, state.y);
  state.y += HEADER_H;

  let isAlt = false;
  for (const n of people) {
    const row = measureRosterRow(doc, n, genMap);
    if (state.y + row.rowH > PH - 25) {
      startNextPage(state, "Clinical Roster & Notes (continued)", false);
      drawRosterHeader(doc, state.y);
      state.y += HEADER_H;
    }
    drawRosterRow(doc, row, state.y, isAlt);
    state.y += row.rowH;
    isAlt = !isAlt;
  }
}
