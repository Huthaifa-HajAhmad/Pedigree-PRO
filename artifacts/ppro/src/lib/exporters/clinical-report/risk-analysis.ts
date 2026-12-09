import { describeXInbreeding } from "@/lib/inbreeding";
import { computeRisk } from "@/lib/risk-calculator";
import { penetrancePercent } from "@/lib/risk-penetrance";
import type { ExportNode } from "../types";
import { CW, M, PH, type ReportData, type ReportState } from "./report-frame";
import { startNextPage } from "./report-pages";

const ANALYSIS_TITLE = "Clinical Analysis Report";
const MODES_LIST: { id: "AD" | "AR" | "XLR" | "XLD"; title: string }[] = [
  { id: "AD", title: "Autosomal Dominant" },
  { id: "AR", title: "Autosomal Recessive" },
  { id: "XLR", title: "X-Linked Recessive" },
  { id: "XLD", title: "X-Linked Dominant" },
];

// Writes one wrapped text block at the cursor, starting a new page when the bottom is reached.
function writeRiskText(state: ReportState, text: string, bold = false): void {
  const { doc } = state;
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(7);
  const lines: string[] = doc.splitTextToSize(text, CW - 4);
  for (const line of lines) {
    if (state.y > PH - 18) startNextPage(state, ANALYSIS_TITLE, false);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(7);
    doc.setTextColor(51, 65, 85);
    doc.text(line, M + 2, state.y + 3);
    state.y += 4;
  }
}

// The risk figures for one person: each inheritance model, then the notes on inbreeding.
function writeSubjectRisk(state: ReportState, data: ReportData, subject: ExportNode, proband: ExportNode): void {
  const subjectTag = subject.id !== proband.id ? " - Parent of proband (recorded unaffected)"
    : subject.proband ? " - Proband" : subject.affected ? " - Affected" : "";
  writeRiskText(state, `Analysis subject: ${subject.label || `Individual (${subject.type})`}${subjectTag}`, true);
  for (const mode of MODES_LIST) {
    const result = computeRisk(data.nodes, data.edges, subject.id, mode.id, data.carrierFrequency, data.penetrance);
    const confidence = result.confidence === "strong" ? "Model-based" : result.confidence;
    writeRiskText(state, mode.title + " (" + confidence + ")", true);
    if (!result.entries.length) writeRiskText(state, "Insufficient evidence");
    for (const entry of result.entries) writeRiskText(state, entry.label + "  " + entry.percent);
    for (const assumption of result.basis) writeRiskText(state, assumption);
    state.y += 3;
  }
  writeRiskText(state, describeXInbreeding(data.nodes, data.edges, subject.id));
  state.y += 3;
}

// The inheritance risk section. It is written for the proband and for each parent recorded as unaffected.
export function drawRiskAnalysis(state: ReportState, data: ReportData, proband: ExportNode | undefined): void {
  if (!proband) {
    state.doc.setTextColor(148, 163, 184); state.doc.setFontSize(7);
    state.doc.text("No individuals present in pedigree.", M, state.y + 4);
    state.y += 10;
    return;
  }

  const penetranceText = data.penetrance === undefined ? "not set" : penetrancePercent(data.penetrance);
  writeRiskText(state, `Penetrance used: ${penetranceText}`, true);
  const carrierText = data.carrierFrequency === undefined ? "not set" : `1 in ${Math.round(1 / data.carrierFrequency)}`;
  writeRiskText(state, `Carrier frequency used: ${carrierText}`, true);
  state.y += 1;

  // The proband, then each parent of the proband who is recorded as unaffected. A recorded unaffected parent's figures
  // are conditioned on that record, so each person gets their own heading, figures and basis lines.
  const parentIds = data.edges.filter((e) => e.type === "parent-child" && e.targetId === proband.id).map((e) => e.sourceId);
  const subjects = [proband, ...data.nodes.filter((n) => parentIds.includes(n.id) && n.phenotypeStatus === "unaffected")];
  for (const subject of subjects) writeSubjectRisk(state, data, subject, proband);
}
