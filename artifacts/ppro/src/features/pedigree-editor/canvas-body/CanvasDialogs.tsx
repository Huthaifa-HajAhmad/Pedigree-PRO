import { lazy, Suspense } from "react";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { AddSiblingDialog } from "@/features/pedigree-editor/overlay/AddSiblingDialog";

// The share dialog loads the first time it is opened.
const ShareModal = lazy(() => import("@/components/ShareModal").then((m) => ({ default: m.ShareModal })));

/** Modal dialogs opened from the canvas: sharing, and adding siblings. */
export function CanvasDialogs() {
  const { state, ops, memo, pedigree, dispatch } = usePedigreeEditor();
  const { canvas, showShareModal, showAddSiblingDialog, siblingSourceId, showAutoLabels } = state;
  return (
    <>
      {showShareModal && pedigree && (
        <Suspense fallback={null}>
          <ShareModal
            pedigreeId={pedigree.id}
            pedigreeTitle={pedigree.title}
            canvasNodes={canvas.nodes}
            canvasEdges={canvas.edges}
            onClose={() => dispatch({ type: "SET_STATE", patch: { showShareModal: false } })}
            backgroundSaveVersion={ops.backgroundSaveVersion}
          />
        </Suspense>
      )}

      {showAddSiblingDialog && siblingSourceId && (() => {
        const srcNode = canvas.nodes.find((n) => n.id === siblingSourceId);
        if (!srcNode) return null;
        return (
          <AddSiblingDialog sourceNode={srcNode}
            autoLabel={showAutoLabels ? memo.autoLabels.get(siblingSourceId) : undefined}
            onConfirm={(siblings) => ops.addSiblings(siblingSourceId, siblings)}
            onCancel={() => dispatch({ type: "SET_STATE", patch: { showAddSiblingDialog: false, siblingSourceId: null } })}
          />
        );
      })()}
    </>
  );
}
