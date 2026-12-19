import type { jsPDF } from "jspdf";
import { drawLines, hasArabic } from "./arabic-text";
import type { RelationLabel } from "./relation-labels";
import type { ExportCanvas } from "./types";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";

export interface RosterPage {
  left: number;
  width: number;
  /** Rows may not reach below this height. */
  bottom: number;
  /** Ends the current page, starts a new one and returns where content begins. */
  breakPage: () => number;
}

export interface RosterData {
  /** The diagram's identifiers ("II:6"), by person id. */
  labels: Map<string, string>;
  relations: Map<string, RelationLabel>;
  /** The family from `loadReportFont`. The Arabic kinship term is left out if it is Helvetica. */
  font: string;
}

type Person = ExportCanvas["nodes"][number];

const COLUMNS = [
  { title: "Individual", width: 30 },
  { title: "Gen", width: 14 },
  { title: "Status", width: 28 },
  { title: "Condition / Diagnosis", width: 38 },
  { title: "Clinical Notes", width: 76 },
] as const;
const LINE = 4.5;

function columnX(page: RosterPage, column: number): number {
  return COLUMNS.slice(0, column).reduce((x, c) => x + c.width, page.left);
}

function nameStyle(n: Person): string {
  return n.proband || n.affected ? "bold" : "normal";
}

function statusStyle(n: Person): string {
  return n.affected || n.carrier ? "bold" : "normal";
}

function statusText(n: Person): string {
  const statusUnknown = Boolean(n.interview?.statusUnknown) && !n.affected;
  return (
    [
      n.proband && "Proband",
      n.affected && "Affected",
      statusUnknown && "Unknown",
      n.carrier && "Carrier",
      n.deceased && "Deceased",
    ]
      .filter(Boolean)
      .join(", ") || "Normal"
  );
}

function layoutRow(doc: jsPDF, n: Person, data: RosterData) {
  const relation = data.relations.get(n.id);
  const conditions = getNodeFeatures(n)
    .map((f) => f.text)
    .join(", ");
  const wrap = (text: string, column: number, style: string) => {
    doc.setFont(data.font, style);
    return doc.splitTextToSize(text, COLUMNS[column]!.width - 4) as string[];
  };

  doc.setFontSize(6);
  const name = wrap(`${n.label || n.type} (${data.labels.get(n.id) ?? n.id})`, 0, nameStyle(n));
  const relationEn = relation ? wrap(relation.en, 0, "italic") : [];
  const relationAr =
    relation && data.font !== "helvetica" && hasArabic(relation.ar) ? wrap(relation.ar, 0, "italic") : [];
  const condition = wrap(conditions || "-", 3, conditions ? "bolditalic" : "normal");
  const notes = wrap(n.notes || "-", 4, "normal");
  const status = wrap(statusText(n), 2, statusStyle(n));
  const hasCondition = conditions !== "";
  return { name, relationEn, relationAr, status, condition, hasCondition, notes };
}

type Row = ReturnType<typeof layoutRow>;

function lineCount(row: Row): number {
  const nameLines = row.name.length + row.relationEn.length + row.relationAr.length;
  return Math.max(nameLines, row.status.length, row.condition.length, row.notes.length, 1);
}

function rowHeight(row: Row): number {
  return lineCount(row) * LINE + 2.5;
}

/** Cuts a row too tall for one page. The rest keeps the name, so it can be told apart. */
function splitRow(row: Row, lines: number): [Row, Row] {
  const head = {
    ...row,
    status: row.status.slice(0, lines),
    condition: row.condition.slice(0, lines),
    notes: row.notes.slice(0, lines),
  };
  const rest = {
    ...row,
    relationEn: [],
    relationAr: [],
    status: row.status.slice(lines),
    condition: row.condition.slice(lines),
    notes: row.notes.slice(lines),
  };
  return [head, rest];
}

function drawTableHeader(doc: jsPDF, page: RosterPage, font: string, y: number): number {
  doc.setFillColor(15, 23, 42);
  doc.rect(page.left, y, page.width, 7, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(6.5);
  doc.setFont(font, "bold");
  COLUMNS.forEach((column, i) => doc.text(column.title, columnX(page, i) + 2, y + 4.8));
  return y + 7;
}

function drawRowFrame(doc: jsPDF, page: RosterPage, y: number, height: number, shaded: boolean): void {
  doc.setFillColor(shaded ? 248 : 255, shaded ? 250 : 255, shaded ? 252 : 255);
  doc.rect(page.left, y, page.width, height, "F");
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.line(page.left, y + height, page.left + page.width, y + height);
  for (let i = 1; i < COLUMNS.length; i++) {
    doc.line(columnX(page, i), y, columnX(page, i), y + height);
  }
}

function drawNameColumn(doc: jsPDF, n: Person, row: Row, font: string, x: number, y: number): void {
  doc.setTextColor(15, 23, 42);
  doc.setFont(font, nameStyle(n));
  drawLines(doc, row.name, x, y, LINE);
  doc.setTextColor(13, 148, 136);
  doc.setFont(font, "italic");
  const relationY = y + row.name.length * LINE;
  drawLines(doc, row.relationEn, x, relationY, LINE);
  drawLines(doc, row.relationAr, x, relationY + row.relationEn.length * LINE, LINE);
}

function drawStatus(doc: jsPDF, n: Person, row: Row, font: string, x: number, y: number): void {
  if (n.affected) doc.setTextColor(225, 29, 72);
  else if (n.carrier) doc.setTextColor(13, 148, 136);
  else doc.setTextColor(100, 116, 139);
  doc.setFont(font, statusStyle(n));
  drawLines(doc, row.status, x, y, LINE);
}

function drawRow(doc: jsPDF, page: RosterPage, n: Person, row: Row, data: RosterData, y: number): void {
  const x = (column: number) => columnX(page, column) + 2;
  const textY = y + LINE;
  doc.setFontSize(6);
  drawNameColumn(doc, n, row, data.font, x(0), textY);

  doc.setFont(data.font, "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(data.labels.get(n.id)?.split(":")[0] ?? "-", x(1), textY);
  drawStatus(doc, n, row, data.font, x(2), textY);

  doc.setFont(data.font, row.hasCondition ? "bolditalic" : "normal");
  if (row.hasCondition) doc.setTextColor(180, 120, 20);
  else doc.setTextColor(15, 23, 42);
  drawLines(doc, row.condition, x(3), textY, LINE);

  doc.setFont(data.font, "normal");
  doc.setTextColor(71, 85, 105);
  drawLines(doc, row.notes, x(4), textY, LINE);
}

/** Draws the roster table from `startY`, adding pages as needed, and returns where it ends. */
export function drawRosterTable(
  doc: jsPDF,
  page: RosterPage,
  people: Person[],
  data: RosterData,
  startY: number,
): number {
  let y = drawTableHeader(doc, page, data.font, startY);
  let onFreshPage = false;
  let shaded = false;
  const draw = (n: Person, row: Row) => {
    drawRowFrame(doc, page, y, rowHeight(row), shaded);
    drawRow(doc, page, n, row, data, y);
    y += rowHeight(row);
    onFreshPage = false;
  };
  for (const n of people) {
    let row: Row | null = layoutRow(doc, n, data);
    while (row) {
      if (y + rowHeight(row) <= page.bottom) {
        draw(n, row);
        row = null;
      } else if (onFreshPage) {
        const [head, rest]: [Row, Row] = splitRow(row, Math.floor((page.bottom - y - 2.5) / LINE));
        draw(n, head);
        row = rest;
      } else {
        y = drawTableHeader(doc, page, data.font, page.breakPage());
        onFreshPage = true;
      }
    }
    shaded = !shaded;
  }
  return y;
}
