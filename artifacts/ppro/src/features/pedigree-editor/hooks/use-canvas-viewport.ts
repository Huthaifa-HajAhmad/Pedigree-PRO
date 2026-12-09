import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { zoomAroundPointer, fitViewBox } from "../utils/viewport";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";

interface ViewportDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

/** Wheel zoom and pan, plus the "fit all people on screen" action. */
export function useCanvasViewport({ stateRef, dispatch, svgRef }: ViewportDeps) {
  const handleWheel = useCallback((e: React.WheelEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const pointer = { px: e.clientX - rect.left, py: e.clientY - rect.top };
    const size = { width: rect.width, height: rect.height };

    const zoomAt = (factor: number) => {
      const s = stateRef.current;
      dispatch({ type: "SET_STATE", patch: { viewBox: zoomAroundPointer(s.viewBox, factor, pointer, size) } });
    };

    if (e.ctrlKey || e.metaKey) { zoomAt(Math.pow(0.98, e.deltaY)); return; }
    if (e.shiftKey) {
      const s = stateRef.current;
      dispatch({ type: "SET_STATE", patch: { viewBox: { ...s.viewBox, x: s.viewBox.x + e.deltaY * s.viewBox.zoom * 0.6 } } });
      return;
    }
    if (e.deltaMode === 0) {
      const s = stateRef.current;
      dispatch({
        type: "SET_STATE",
        patch: {
          viewBox: {
            ...s.viewBox,
            x: s.viewBox.x + e.deltaX * s.viewBox.zoom * 0.8,
            y: s.viewBox.y + e.deltaY * s.viewBox.zoom * 0.8,
          },
        },
      });
      return;
    }
    zoomAt(Math.pow(1.0003, -e.deltaY));
  }, [stateRef, dispatch, svgRef]);

  const fitToScreen = useCallback(() => {
    const s = stateRef.current;
    if (s.canvas.nodes.length === 0) return;
    dispatch({ type: "SET_STATE", patch: { viewBox: fitViewBox(s.canvas.nodes, NODE_SIZE) } });
  }, [stateRef, dispatch, svgRef]);

  return { handleWheel, fitToScreen };
}
