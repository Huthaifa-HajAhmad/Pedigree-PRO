import { drawPageFooter, M, PW, type PdfDocument, type ReportState } from "./report-frame";

interface CardColumn {
  label: string;
  value: string;
  // Distance of the column's text from the left edge of the card, in millimetres.
  x: number;
}

// The small identity card at the top right. Each column after the first starts behind a thin divider.
function drawIdentityCard(doc: PdfDocument, cardX: number, cardW: number, columns: CardColumn[]): void {
  const cardY = 9;
  const cardH = 14;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(cardX, cardY, cardW, cardH, 1, 1, "FD");

  for (const col of columns.slice(1)) {
    doc.line(cardX + col.x - 3, cardY, cardX + col.x - 3, cardY + cardH);
  }

  for (const col of columns) {
    doc.setTextColor(100, 116, 139); doc.setFont("helvetica", "normal"); doc.setFontSize(5.5);
    doc.text(col.label, cardX + col.x, cardY + 4.5);
    doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold"); doc.setFontSize(6.5);
    doc.text(col.value, cardX + col.x, cardY + 9.5);
  }
}

// The band and title at the top of a page. `subtitle` is shown under the title when it is not empty.
// The identity card is shown only when `showTitle` is set; continuation pages leave it out.
export function drawPageHeader(state: ReportState, subtitle: string, showTitle = true): void {
  const { doc, info, today } = state;
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, PW, 1.5, "F");

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(M, 28, PW - M, 28);

  doc.setFillColor(15, 23, 42);
  doc.rect(M, 9.5, 2.0, 13, "F");
  doc.setFillColor(13, 148, 136);
  doc.rect(M + 2.8, 9.5, 0.8, 13, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("PEDIGREE CLINICAL REPORT", M + 5.5, 13.5);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "normal");
  doc.text("GENETIC COUNSELING & FAMILY HEALTH HISTORY", M + 5.5, 17.5);

  if (subtitle) {
    doc.setTextColor(13, 148, 136);
    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.text(subtitle.toUpperCase(), M + 5.5, 21.5);
  }

  doc.setFontSize(6.5);
  if (showTitle) {
    const patient = info.patientId ? `#${info.patientId}` : "N/A";
    drawIdentityCard(doc, PW - M - 75, 75, [
      { label: "FAMILY ID", value: info.title, x: 3 },
      { label: "PATIENT ID", value: patient, x: 28 },
      { label: "REPORT DATE", value: today, x: 53 },
    ]);
  } else {
    drawIdentityCard(doc, PW - M - 50, 50, [
      { label: "FAMILY ID", value: info.title, x: 3 },
      { label: "REPORT DATE", value: today, x: 28 },
    ]);
  }
}

// Closes the current page with its footer, then starts a new page with a header. The next line is at the top.
export function startNextPage(state: ReportState, subtitle: string, showTitle = true): void {
  drawPageFooter(state.doc, state.pageNum);
  state.pageNum++;
  state.doc.addPage();
  drawPageHeader(state, subtitle, showTitle);
  state.y = 32;
}
