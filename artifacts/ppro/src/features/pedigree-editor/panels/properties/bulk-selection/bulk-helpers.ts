import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** True for edges that join two partners: couple, consanguineous, divorced or separated. */
export function isPartnerEdge(edge: PedigreeEdge): boolean {
  return edge.type === "couple" || edge.type === "consanguinity" || edge.type === "divorced" || edge.type === "separated";
}

/** The status word for one node: affected, carrier or unaffected. */
export function getStatus(node: PedigreeNode): string {
  return node.affected ? "affected" : node.carrier ? "carrier" : "unaffected";
}

/** The value every item shares, or "" when they differ. An empty list gives "". */
export function commonValue(values: (string | undefined)[]): string {
  return values.every((v) => v === values[0]) ? values[0] || "" : "";
}
