import type { PedigreeFeature, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/**
 * Returns structured clinical features for a node, falling back to its legacy
 * `condition` string when `features` has not been populated yet.
 */
export function getNodeFeatures(node: Pick<PedigreeNode, "features" | "condition">): PedigreeFeature[] {
  if (node.features !== undefined) {
    return node.features;
  }
  const trimmed = node.condition?.trim();
  if (trimmed) {
    return [{ id: "legacy-condition", text: trimmed }];
  }
  return [];
}

/**
 * Produces a concise comma-joined condition summary from structured features
 * (or `undefined` when empty) for legacy canvas/legend/report compatibility.
 */
export function syncConditionSummary(features?: readonly PedigreeFeature[]): string | undefined {
  if (!features || features.length === 0) return undefined;
  const parts = features.map((f) => f.text.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  return parts.join(", ");
}
