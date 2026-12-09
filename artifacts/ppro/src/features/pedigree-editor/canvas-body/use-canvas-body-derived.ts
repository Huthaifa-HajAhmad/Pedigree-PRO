import { useMemo } from "react";
import { usePreviewDiff } from "./use-preview-diff";
import { useFamilyOffsets } from "@/features/pedigree-editor/canvas/use-family-offsets";
import { useLabelShifts } from "@/features/pedigree-editor/canvas/use-label-shifts";
import type { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeEditorState } from "@/features/pedigree-editor/context/types";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/** The properties panel opens for a selection or a chosen note, but never on top of another panel. */
function isPropertiesOpen(state: PedigreeEditorState, anySelected: boolean): boolean {
  const hasSubject = anySelected || state.selectedAnnotationId !== null;
  const otherPanelOpen = state.showRiskPanel || state.showValidation || state.showVersions || state.showSettings || !!state.editModalNodeId;
  return hasSubject && !otherPanelOpen;
}

/** Values the canvas body draws from, worked out from the editor state. */
export function useCanvasBodyDerived(config: ReturnType<typeof useCanvasConfig>["config"]) {
  const { state, memo, versions } = usePedigreeEditor();
  const { canvas, showAutoLabels } = state;
  const { anySelected, autoLabels } = memo;

  const nodeIdsWithEdges = useMemo(() => {
    const ids = new Set<string>();
    for (const e of canvas.edges) { ids.add(e.sourceId); ids.add(e.targetId); }
    return ids;
  }, [canvas.edges]);

  const familyOffsets = useFamilyOffsets(canvas, config, showAutoLabels, autoLabels);
  const labelShifts = useLabelShifts(canvas, familyOffsets, showAutoLabels, autoLabels);
  const { diffs, previewVersion } = usePreviewDiff(state, canvas.nodes, versions);

  const isPropertiesPanelOpen = isPropertiesOpen(state, anySelected);
  const isSidePanelOpen = isPropertiesPanelOpen || state.showSettings || state.showRiskPanel || state.showValidation || state.showVersions;

  return {
    nodeIdsWithEdges, familyOffsets, labelShifts, diffs, previewVersion, isPropertiesPanelOpen, isSidePanelOpen,
  };
}
