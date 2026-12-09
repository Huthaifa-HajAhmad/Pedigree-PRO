import { drawAnalysisPage } from "./clinical-report/analysis-page";
import { drawPedigreePage } from "./clinical-report/pedigree-page";
import type { ReportData, ReportState } from "./clinical-report/report-frame";
import { capturePedigreeImage } from "./svgCapture";
import type { ExportCanvas, ExportInfo } from "./types";
import { computeGenerations, safeFilename, triggerDownload } from "./utils";

// penetrance (optional): the value used for the risk figures. Left out, the report says it is not set.
// carrierFrequency (optional): the population carrier chance as a fraction, such as 0.02 for 1 in 50.
export async function exportClinicalReport(
  info: ExportInfo,
  canvas: ExportCanvas,
  options: { penetrance?: number; carrierFrequency?: number } = {},
): Promise<void> {
  let jsPDF: typeof import("jspdf").jsPDF;
  try {
    jsPDF = (await import("jspdf")).jsPDF;
  } catch {
    throw new Error("Clinical report export requires the jspdf library. Run: pnpm add jspdf");
  }

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { dataUrl, vb } = await capturePedigreeImage(canvas.nodes);

  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  // A link to a person who is no longer in the pedigree is stale, so it is left out of every figure and count.
  const edges = canvas.edges.filter((e) => byId.has(e.sourceId) && byId.has(e.targetId));
  const genMap = computeGenerations(canvas.nodes, edges);
  const data: ReportData = {
    nodes: canvas.nodes,
    edges,
    annotations: canvas.annotations ?? [],
    byId,
    genMap,
    maxGen: Math.max(0, ...Array.from(genMap.values())),
    penetrance: options.penetrance,
    carrierFrequency: options.carrierFrequency,
  };
  const state: ReportState = {
    doc,
    info,
    today: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    pageNum: 1,
    y: 0,
  };

  drawPedigreePage(state, data, { dataUrl, vb });
  drawAnalysisPage(state, data);

  const crBlob = doc.output("blob");
  await triggerDownload(crBlob as Blob, `${safeFilename(info.title)}_clinical_report.pdf`);
}
