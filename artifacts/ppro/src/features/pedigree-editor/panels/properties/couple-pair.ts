import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/**
 * Resolve the two roles for a couple-creating action from the two selected nodes.
 *
 * Guarantees the returned ids are always distinct. The previous implementation
 * could return the same id twice (e.g. unknown + male -> male for both roles),
 * which created a self-loop edge (sourceId === targetId).
 */
export function resolveCouplePair(
  a: Pick<PedigreeNode, "id" | "type">,
  b: Pick<PedigreeNode, "id" | "type">,
): { maleId: string; femaleId: string } {
  const male = [a, b].find((n) => n.type === "male");
  const female = [a, b].find((n) => n.type === "female");
  // The selected node that is not `picked`.
  const otherOf = (picked: Pick<PedigreeNode, "id">) => (picked.id === a.id ? b : a);

  if (male && female) return { maleId: male.id, femaleId: female.id };
  if (male) return { maleId: male.id, femaleId: otherOf(male).id };
  if (female) return { maleId: otherOf(female).id, femaleId: female.id };
  // Same/unspecified sex on both sides: keep selection order, never collapse to one id.
  return { maleId: a.id, femaleId: b.id };
}
