import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorState } from "@/features/pedigree-editor/context/types";

export interface WantsPropertiesPanelInput extends Pick<
  PedigreeEditorState,
  | "selectedIds"
  | "selectedAnnotationId"
  | "showRiskPanel"
  | "showValidation"
  | "showVersions"
  | "showSettings"
  | "editModalNodeId"
  | "familyPanelOpen"
  | "forcePropertiesPanel"
> {
  hasQuickSettingsTarget: boolean;
}

/**
 * Determines whether the right-hand PropertiesPanel should auto-open.
 * While the Family Interview panel is open, PropertiesPanel stays closed
 * unless the clinician explicitly clicks "Advanced" (`forcePropertiesPanel`).
 */
export function computeWantsPropertiesPanelOpen(input: WantsPropertiesPanelInput): boolean {
  const hasSelection = input.selectedIds.size > 0 || input.selectedAnnotationId !== null;
  if (!hasSelection) return false;
  if (
    input.showRiskPanel ||
    input.showValidation ||
    input.showVersions ||
    input.showSettings ||
    input.editModalNodeId ||
    input.hasQuickSettingsTarget
  ) {
    return false;
  }
  if (input.familyPanelOpen && !input.forcePropertiesPanel) {
    return false;
  }
  return true;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

export function getPartnersForNode(canvas: CanvasData, nodeId: string): PedigreeNode[] {
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const result: PedigreeNode[] = [];
  for (const edge of canvas.edges) {
    if (!COUPLE_TYPES.has(edge.type)) continue;
    const pid = edge.sourceId === nodeId ? edge.targetId : edge.targetId === nodeId ? edge.sourceId : null;
    if (pid && !result.some((n) => n.id === pid)) {
      const partner = byId.get(pid);
      if (partner) result.push(partner);
    }
  }
  return result;
}

export function countParents(canvas: CanvasData, nodeId: string): number {
  return canvas.edges.filter((e) => e.type === "parent-child" && e.targetId === nodeId).length;
}

export function getSiblingsForNode(canvas: CanvasData, nodeId: string): PedigreeNode[] {
  const parentIds = canvas.edges
    .filter((e) => e.type === "parent-child" && e.targetId === nodeId)
    .map((e) => e.sourceId);
  if (parentIds.length === 0) return [];
  const sibIds = new Set<string>();
  for (const e of canvas.edges) {
    if (e.type === "parent-child" && parentIds.includes(e.sourceId) && e.targetId !== nodeId) {
      sibIds.add(e.targetId);
    }
  }
  return canvas.nodes.filter((n) => sibIds.has(n.id));
}
