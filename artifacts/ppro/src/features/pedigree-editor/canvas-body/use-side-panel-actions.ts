import { useCallback } from "react";
import { reorderAnnotations } from "./reorder-annotations";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/**
 * The handlers the side panel calls. Most are the editor's own operations. The rest change which
 * panel is open, the chosen risk mode, or the issue that is expanded.
 */
export function useSidePanelActions() {
  const { state, ops, dispatch } = usePedigreeEditor();
  const { updateCanvas } = ops;
  const handleReorderAnnotations = useCallback((annId: string, direction: "up" | "down") => {
    updateCanvas((prev) => reorderAnnotations(prev, annId, direction));
  }, [updateCanvas]);

  return {
    onUpdateSelectedNode: ops.updateSelectedNode,
    onBulkUpdate: ops.bulkUpdate,
    onDeleteSelected: ops.deleteSelected,
    onAddAnnotation: ops.addAnnotation,
    onUpdateAnnotation: ops.updateAnnotation,
    onDeleteAnnotation: ops.deleteAnnotation,
    onSelectAnnotation: (annId: string | null) => {
      dispatch({ type: "SET_STATE", patch: { selectedAnnotationId: annId, editAnnotationId: annId } });
    },
    onReorderAnnotations: handleReorderAnnotations,
    onAlignSelected: ops.alignSelected,
    onDistributeSelected: ops.distributeSelected,
    onMarkAsTwins: ops.markAsTwins,
    onUnmarkTwins: ops.unmarkTwins,
    onRemoveEdges: ops.removeEdges,
    onUpdateEdgeType: ops.updateEdgeType,
    onToggleCoupleInverted: ops.toggleCoupleInverted,
    onCreateCoupleEdge: ops.createCoupleEdge,
    onCreateConsanguinityEdge: ops.createConsanguinityEdge,
    onCreateCoupleAndChild: ops.createCoupleAndChild,
    onCreateParentsForGroup: ops.createParentsForGroup,
    onCloseSettings: () => dispatch({ type: "SET_STATE", patch: { showSettings: false } }),
    onRiskModeChange: (m: typeof state.riskMode) => dispatch({ type: "SET_STATE", patch: { riskMode: m } }),
    onCloseRiskPanel: () => dispatch({ type: "SET_STATE", patch: { showRiskPanel: false } }),
    onToggleIssue: (id: string) => dispatch({ type: "SET_STATE", patch: { expandedIssueId: state.expandedIssueId === id ? null : id } }),
    onFocusIssue: (nodeIds: string[]) => {
      if (nodeIds.length > 0) {
        dispatch({
          type: "SET_STATE",
          patch: { selectedIds: new Set(nodeIds), showValidation: true, showRiskPanel: false, showVersions: false },
        });
      }
    },
    onCloseValidation: () => dispatch({ type: "SET_STATE", patch: { showValidation: false } }),
    onCloseVersions: () => dispatch({ type: "SET_STATE", patch: { showVersions: false } }),
  };
}
