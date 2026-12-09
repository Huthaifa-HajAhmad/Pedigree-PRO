import { formatAgeLabel } from "@/features/pedigree-editor/canvas/age-label";
import { parseGenotypeSegments } from "@/lib/genotypeFormatting";
import type { ExportNode } from "../types";
import type { SlideFrame } from "./slide-frame";

type LabelRun = { text: string; options?: { italic?: boolean; breakLine?: boolean } };

// The lines under a symbol, one per run: "?" for a person not examined, then label, age, condition and genotypes.
function labelRuns(n: ExportNode): LabelRun[] {
  const runs: LabelRun[] = [];
  // A recorded "not examined" status gets a "?" as the first line under the symbol, above the label.
  if (n.phenotypeStatus === "unknown") runs.push({ text: "?", options: { breakLine: true } });
  if (n.label) runs.push({ text: n.label, options: { breakLine: true } });
  if (n.age) runs.push({ text: formatAgeLabel(n.age), options: { breakLine: true } });
  if (n.condition) runs.push({ text: n.condition, options: { breakLine: true } });
  const genotypes = [n.genotype, n.genotype2, ...(n.additionalGenotypes ?? [])].filter(
    (g): g is string => typeof g === "string" && g.trim() !== "",
  );
  // Only written gene names are italicised; allele and chromosome symbols stay upright.
  if (genotypes.length > 0) {
    const segments = parseGenotypeSegments(genotypes.join("  "));
    segments.forEach((seg, idx) => {
      const isLastSegment = idx === segments.length - 1;
      runs.push({
        text: seg.text,
        options: {
          italic: seg.italic,
          ...(isLastSegment ? { breakLine: true } : {}),
        },
      });
    });
  }
  return runs;
}

// Writes the label block under a person. `shift` moves the block sideways, in canvas units, so a line
// leaving the symbol does not cross the text.
export function addPersonLabel(frame: SlideFrame, n: ExportNode, px: number, py: number, shift: number): void {
  const runs = labelRuns(n);
  if (runs.length === 0) return;
  runs[runs.length - 1]!.options!.breakLine = false;
  frame.slide.addText(runs, {
    x: px + shift * frame.scale - 1.0,
    y: py + frame.nodeSize / 2 + 0.05,
    w: 2.0,
    h: 0.8,
    fontSize: 7.5,
    color: "334155",
    fontFace: "Arial",
    align: "center",
    valign: "top"
  });
}
