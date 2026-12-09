import type { PendingAnnotationDrag } from "./annotation-drag-shared";
import { useCanvasAnnotationDrag } from "./use-canvas-annotation-drag";
import { useCanvasBackgroundPress } from "./use-canvas-background-press";
import { useCanvasLasso } from "./use-canvas-lasso";
import { useCanvasMouseMoveUp } from "./use-canvas-mouse-move-up";
import { useCanvasViewport } from "./use-canvas-viewport";
import { useNodeDrag } from "./use-node-drag";
import { useSvgCoords, type Point } from "./use-svg-coords";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorAction, PedigreeEditorState } from "@/features/pedigree-editor/context/types";

interface UsePedigreeCanvasParams {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: React.Dispatch<PedigreeEditorAction>;
  svgRef: React.RefObject<SVGSVGElement | null>;
  lassoRef: React.MutableRefObject<{ startSVG: Point; curSVG: Point } | null>;
  isLassoingRef: React.MutableRefObject<boolean>;
  lassoRectRef: React.RefObject<SVGRectElement | null>;
  spaceHeldRef: React.MutableRefObject<boolean>;
  preDragCanvasRef: React.MutableRefObject<CanvasData | null>;
  rafRef: React.MutableRefObject<number | null>;
  pendingAnnDragRef: React.MutableRefObject<PendingAnnotationDrag | null>;
  justCtrlSelectedNodeIdRef: React.MutableRefObject<string | null>;
}

/**
 * Pointer handling for the pedigree canvas: node drags, annotation drags,
 * lasso selection, panning, and zoom. Each part lives in its own hook.
 */
export function usePedigreeCanvas(params: UsePedigreeCanvasParams) {
  const {
    stateRef, dispatch,
    svgRef, lassoRef, isLassoingRef, lassoRectRef,
    spaceHeldRef, preDragCanvasRef, rafRef, pendingAnnDragRef,
    justCtrlSelectedNodeIdRef,
  } = params;

  // Each sub-hook returns callbacks that stay the same between renders. Callers depend on those
  // callbacks one by one, not on the whole returned object, which is new every render.
  const getSVGCoords = useSvgCoords(svgRef);
  const drag = useNodeDrag({
    stateRef, dispatch, rafRef, preDragCanvasRef, justCtrlSelectedNodeIdRef, getSVGCoords,
  });
  const annotationDrag = useCanvasAnnotationDrag({
    stateRef, dispatch, rafRef, pendingAnnDragRef, preDragCanvasRef, getSVGCoords,
  });
  const lasso = useCanvasLasso({
    stateRef, dispatch, svgRef, lassoRef, isLassoingRef, lassoRectRef, rafRef,
  });
  const { handleWheel, fitToScreen } = useCanvasViewport({ stateRef, dispatch, svgRef });
  const { handleMouseMove, handleMouseUp } = useCanvasMouseMoveUp({
    stateRef, dispatch, rafRef, pendingAnnDragRef, justCtrlSelectedNodeIdRef, drag, annotationDrag, lasso,
  });
  const handleSVGMouseDown = useCanvasBackgroundPress({
    stateRef, dispatch, svgRef, spaceHeldRef, getSVGCoords, beginLasso: lasso.beginLasso,
  });

  return {
    getSVGCoords,
    handleDragStart: drag.handleDragStart,
    handleMouseMove,
    handleMouseUp,
    handleSVGMouseDown,
    handleWheel,
    fitToScreen,
    lastDragEndTimeRef: drag.lastDragEndTimeRef,
  };
}
