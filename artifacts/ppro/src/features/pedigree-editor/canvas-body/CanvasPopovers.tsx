import { useCallback } from "react";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { AnnotationQuickEditPopover } from "@/features/pedigree-editor/overlay/AnnotationQuickEditPopover";
import { ContextMenu } from "@/features/pedigree-editor/overlay/ContextMenu";
import { NodeColorPicker } from "@/features/pedigree-editor/overlay/NodeColorPicker";

/** Quick edit for the note being edited. Nothing is shown when that note no longer exists. */
function AnnotationQuickEdit() {
  const { state, ops, refs, dispatch } = usePedigreeEditor();
  const { canvas, editAnnotationId } = state;
  if (!editAnnotationId) return null;
  const editAnn = canvas.annotations.find((a) => a.id === editAnnotationId);
  if (!editAnn) return null;
  return (
    <AnnotationQuickEditPopover
      key={editAnnotationId}
      annotation={editAnn}
      svgRef={refs.svgRef}
      canvasNodes={canvas.nodes}
      onClose={() => dispatch({ type: "SET_STATE", patch: { editAnnotationId: null } })}
      onUpdateAnnotation={(updates) => ops.updateAnnotation(editAnn.id, updates)}
      onDeleteAnnotation={() => ops.deleteAnnotation(editAnn.id)}
    />
  );
}

/** The menu opened by right-clicking a person. */
function NodeContextMenu({ onClose }: { onClose: () => void }) {
  const { state, ops, dispatch } = usePedigreeEditor();
  const { canvas, contextMenu, selectedIds } = state;
  if (!contextMenu) return null;
  const ctxNode = canvas.nodes.find((n) => n.id === contextMenu.nodeId);
  if (!ctxNode) return null;
  return (
    <ContextMenu ctxNode={ctxNode}
      canvasEdges={canvas.edges} canvasNodes={canvas.nodes}
      position={{ x: contextMenu.x, y: contextMenu.y }}
      onClose={onClose}
      onSetNodeType={ops.setNodeType} onToggleNodeProp={ops.toggleNodeProp}
      onAddContextNode={ops.addContextNode} onDeleteSelected={ops.deleteSelected}
      onSetLinkMode={(mode, sourceId) => { dispatch({ type: "SET_STATE", patch: { linkMode: mode, linkSource: sourceId } }); }}
      onOpenColorPicker={(nodeId) => dispatch({ type: "SET_STATE", patch: { colorPickerNode: nodeId } })}
      selectedIds={selectedIds}
      onMarkAsTwins={ops.markAsTwins}
      onUnmarkTwins={ops.unmarkTwins}
      onAlignSelected={ops.alignSelected}
    />
  );
}

/** The colour picker for the person chosen from the menu. */
function NodeColorPickerPopover() {
  const { state, ops, refs, dispatch } = usePedigreeEditor();
  const { canvas, colorPickerNode } = state;
  if (!colorPickerNode) return null;
  const cpNode = canvas.nodes.find((n) => n.id === colorPickerNode);
  if (!cpNode) return null;
  return (
    <NodeColorPicker
      node={cpNode}
      svgRef={refs.svgRef}
      onSetColor={ops.setNodeColor}
      onClose={() => dispatch({ type: "SET_STATE", patch: { colorPickerNode: null } })}
    />
  );
}

/** Small floating panels that open over the canvas: quick annotation edit, the node menu and the colour picker. */
export function CanvasPopovers() {
  const { dispatch } = usePedigreeEditor();
  const handleCloseContextMenu = useCallback(() => dispatch({ type: "SET_STATE", patch: { contextMenu: null } }), [dispatch]);
  return (
    <>
      <AnnotationQuickEdit />
      <NodeContextMenu onClose={handleCloseContextMenu} />
      <NodeColorPickerPopover />
    </>
  );
}
