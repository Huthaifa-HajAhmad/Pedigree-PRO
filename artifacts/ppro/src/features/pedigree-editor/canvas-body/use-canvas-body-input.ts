import { useAnnotationPointer } from "./use-annotation-pointer";
import { useCanvasTouchHandlers } from "./use-canvas-touch-handlers";
import { useCanvasWheel } from "./use-canvas-wheel";
import { useGenerationRailDrag } from "./use-generation-rail-drag";
import type { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/**
 * Handlers for pointer, touch, wheel and annotation input on the canvas.
 * The wheel listener is added after the touch handlers, as it always was.
 */
export function useCanvasBodyInput(config: ReturnType<typeof useCanvasConfig>["config"]) {
  const { state, ops, memo, refs, dispatch } = usePedigreeEditor();
  const { canvas, viewBox, showAutoLabels, selectedAnnotationId } = state;

  const railHandlers = useGenerationRailDrag(state.railX, viewBox.zoom, dispatch);
  const touchHandlers = useCanvasTouchHandlers({ ops, dispatch, viewBox, canvasNodes: canvas.nodes });
  useCanvasWheel(refs.svgRef, ops.handleWheel);
  const annotationHandlers = useAnnotationPointer({
    canvas, showAutoLabels, autoLabels: memo.autoLabels, config, selectedAnnotationId,
    getSVGCoords: ops.getSVGCoords, addFreeAnnotation: ops.addFreeAnnotation, dispatch,
    preDragCanvasRef: refs.preDragCanvasRef, pendingAnnDragRef: refs.pendingAnnDragRef,
  });

  return { railHandlers, touchHandlers, annotationHandlers };
}
