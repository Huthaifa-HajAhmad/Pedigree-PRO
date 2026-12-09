import { useCallback } from "react";
import { annotationStackIndexes } from "./annotation-stack";
import { computeLabelBelowHeight } from "@/features/pedigree-editor/canvas/canvasUtils";
import type { CanvasData, PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import type { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeEditorContextValue } from "@/features/pedigree-editor/context/types";

type Ops = PedigreeEditorContextValue["ops"];
type Refs = PedigreeEditorContextValue["refs"];

interface AnnotationPointerDeps {
  canvas: CanvasData;
  showAutoLabels: boolean;
  autoLabels: PedigreeEditorContextValue["memo"]["autoLabels"];
  config: ReturnType<typeof useCanvasConfig>["config"];
  selectedAnnotationId: string | null;
  getSVGCoords: Ops["getSVGCoords"];
  addFreeAnnotation: Ops["addFreeAnnotation"];
  dispatch: PedigreeEditorContextValue["dispatch"];
  preDragCanvasRef: Refs["preDragCanvasRef"];
  pendingAnnDragRef: Refs["pendingAnnDragRef"];
}

/** The note's starting position for a drag: its own spot when free, otherwise its offset from its person. */
function dragOriginOf(ann: PedigreeAnnotation) {
  return ann.nodeId
    ? { x: ann.offsetX ?? 0, y: ann.offsetY ?? 0 }
    : { x: ann.x ?? 0, y: ann.y ?? 0 };
}

/** Pointer handling for annotations: select on click, start a drag, and add a free note on double-click. */
export function useAnnotationPointer({
  canvas, showAutoLabels, autoLabels, config, selectedAnnotationId, getSVGCoords, addFreeAnnotation,
  dispatch, preDragCanvasRef, pendingAnnDragRef,
}: AnnotationPointerDeps) {
  const handleAnnotationClick = useCallback((annId: string, nodeId: string) => {
    dispatch({ type: "SET_STATE", patch: { selectedAnnotationId: selectedAnnotationId === annId ? null : annId, selectedIds: nodeId ? new Set([nodeId]) : new Set(), showSettings: false } });
  }, [selectedAnnotationId, dispatch]);

  const handleAnnotationDragStart = useCallback((annId: string, e: React.MouseEvent) => {
    const coords = getSVGCoords(e);
    if (!coords) return;
    preDragCanvasRef.current = canvas;
    const ann = canvas.annotations.find((a) => a.id === annId);
    if (!ann) return;
    const node = ann.nodeId ? canvas.nodes.find((n) => n.id === ann.nodeId) : undefined;
    const autoLabel = node && showAutoLabels ? autoLabels.get(ann.nodeId) : undefined;
    const labelBelowHeight = node ? computeLabelBelowHeight(node, autoLabel, config) : 0;
    const stackIndex = annotationStackIndexes(canvas.annotations).get(annId) ?? 0;
    pendingAnnDragRef.current = { annId, startSVG: coords, initOffset: dragOriginOf(ann), labelBelowHeight, stackIndex };
  }, [getSVGCoords, canvas, preDragCanvasRef, pendingAnnDragRef, showAutoLabels, autoLabels, config]);

  const handleSVGDoubleClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as Element).getAttribute("data-canvas-svg") === "true") {
      const coords = getSVGCoords(e);
      if (!coords) return;
      addFreeAnnotation(coords.x, coords.y);
    }
  }, [getSVGCoords, addFreeAnnotation]);

  return { handleAnnotationClick, handleAnnotationDragStart, handleSVGDoubleClick };
}
