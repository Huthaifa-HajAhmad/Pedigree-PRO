import { drawAnnotationSection } from "./annotation-list";
import { drawPageFooter, drawSectionBar, PH, type ReportData, type ReportState } from "./report-frame";
import { drawPageHeader, startNextPage } from "./report-pages";
import { drawRiskAnalysis } from "./risk-analysis";
import { drawRosterTable } from "./roster-table";

// The second page onward: inheritance risk, the clinical roster and the annotations.
export function drawAnalysisPage(state: ReportState, data: ReportData): void {
  state.pageNum++;
  state.doc.addPage();
  drawPageHeader(state, "Clinical Analysis Report");
  state.y = drawSectionBar(state.doc, "INHERITANCE RISK ANALYSIS", 32);

  const proband = data.nodes.find((n) => n.proband) ?? data.nodes.find((n) => n.affected) ?? data.nodes[0];
  drawRiskAnalysis(state, data, proband);

  const clinicalNodes = data.nodes.filter((n) => n.affected || n.carrier || n.condition || n.notes || n.proband);
  if (clinicalNodes.length > 0) {
    if (state.y > PH - 35) startNextPage(state, "Clinical Roster & Notes", false);
    state.y = drawSectionBar(state.doc, "CLINICAL ROSTER & NOTES", state.y + 2);
    drawRosterTable(state, clinicalNodes, data.genMap);
  }

  drawAnnotationSection(state, data);
  drawPageFooter(state.doc, state.pageNum);
}
