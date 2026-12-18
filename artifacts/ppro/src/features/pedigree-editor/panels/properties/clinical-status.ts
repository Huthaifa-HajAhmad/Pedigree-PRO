import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type ClinicalStatus = "unaffected" | "affected" | "carrier";

export function clinicalStatusOf(node: PedigreeNode): ClinicalStatus | "unknown" {
  if (node.affected) return "affected";
  if (node.carrier) return "carrier";
  return node.interview?.statusUnknown ? "unknown" : "unaffected";
}

/** The changes for a status choice. It also answers the interview's question about the status. */
export function clinicalStatusUpdate(node: PedigreeNode, status: ClinicalStatus): Partial<PedigreeNode> {
  return {
    affected: status === "affected",
    carrier: status === "carrier",
    ...(status !== "affected" ? { shading: undefined } : {}),
    ...(node.interview ? { interview: { ...node.interview, statusUnknown: false, statusAsked: true } } : {}),
  };
}
