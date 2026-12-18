import type { ExportCanvas } from "./types";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { familyRelations } from "@/features/pedigree-editor/interview-studio/family-relations";

export interface RelationLabel {
  en: string;
  ar: string;
}

export const PROBAND_TERM: RelationLabel = { en: "Proband", ar: "الحالة الدالّة" };

/**
 * Each person's relationship to the proband, in English and Arabic, using the same
 * kinship terms as the interview Studio. Empty when the pedigree has no proband.
 * Unnamed kinship (in-laws) comes back as a step chain such as "Partner > Sister".
 */
export function relationsToProband(canvas: ExportCanvas): Map<string, RelationLabel> {
  const proband = canvas.nodes.find((n) => n.proband);
  const labels = new Map<string, RelationLabel>();
  if (!proband) return labels;
  labels.set(proband.id, PROBAND_TERM);
  for (const [id, row] of familyRelations(canvas as unknown as CanvasData, proband.id)) {
    // The report's Latin font has no arrows, so chains are written with ">".
    labels.set(id, { en: row.en.replaceAll("→", ">"), ar: row.ar.replaceAll("←", ">") });
  }
  return labels;
}
