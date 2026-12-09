import { familyGroups } from "@/features/pedigree-editor/canvas/family-groups";
import { computeFamilyOffsets } from "@/features/pedigree-editor/canvas/family-offsets";
import { labelShiftMap } from "@/features/pedigree-editor/canvas/label-shift";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { addAnnotationText } from "./pptx/annotation-text";
import { addLegend } from "./pptx/legend-panel";
import { addPersonShapes } from "./pptx/person-shapes";
import { addCoupleEdges, addFamilyDrops } from "./pptx/relationship-lines";
import { fitPedigreeToSlide, type SlideFrame } from "./pptx/slide-frame";
import { addTitleBlock } from "./pptx/title-block";
import type { ExportCanvas, ExportInfo } from "./types";
import { safeFilename, triggerDownload } from "./utils";

export async function exportPPTX(info: ExportInfo, canvas: ExportCanvas): Promise<void> {
  let PptxGenJs: typeof import("pptxgenjs").default;
  try {
    PptxGenJs = (await import("pptxgenjs")).default;
  } catch {
    throw new Error("PPTX export requires the pptxgenjs library. Run: pnpm add pptxgenjs");
  }

  const pptx = new PptxGenJs();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Pedigree PRO";
  pptx.company = "Pedigree PRO";
  pptx.subject = `Pedigree: ${info.title}`;
  pptx.title = info.title;

  const slide = pptx.addSlide();
  slide.background = { color: "FFFFFF" };
  addTitleBlock(slide, info.title);

  // The screen moves some children down to make room for their drop. The export places people the same way.
  const families = familyGroups(canvas.edges);
  // Export annotations have no id. The layout code only reads their fields, so a position-based id is enough.
  const annotations: PedigreeAnnotation[] = (canvas.annotations ?? []).map((a, i) => ({ ...a, id: `export-${i}` }));
  const offsets = computeFamilyOffsets(families, { nodes: canvas.nodes, edges: canvas.edges, annotations }, DEFAULT_CANVAS_CONFIG, false, new Map());
  const labelShifts = labelShiftMap(canvas.nodes, canvas.edges, { offsets });

  const frame: SlideFrame = { pptx, slide, ...fitPedigreeToSlide(canvas.nodes, offsets) };
  const positions = addPersonShapes(frame, canvas.nodes, offsets, labelShifts);
  addCoupleEdges(frame, canvas, offsets, positions);
  addFamilyDrops(frame, canvas, families, annotations, offsets);
  addLegend(frame, canvas);
  addAnnotationText(frame, canvas, positions);

  const blob = (await pptx.write({ outputType: "blob" })) as Blob;
  await triggerDownload(blob, `${safeFilename(info.title)}.pptx`);
}
