import { useCallback } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorContextValue, PedigreeEditorState } from "@/features/pedigree-editor/context/types";
import { useCanvasTouch } from "@/features/pedigree-editor/hooks/use-canvas-touch";

type Ops = PedigreeEditorContextValue["ops"];

interface CanvasTouchDeps {
  ops: Pick<Ops, "getSVGCoords" | "handleNodeClick" | "handleNodeDoubleClick" | "handleNodeContextMenu">;
  dispatch: PedigreeEditorContextValue["dispatch"];
  viewBox: PedigreeEditorState["viewBox"];
  canvasNodes: PedigreeNode[];
}

/** Touch and pen input on the canvas. Taps and long presses are turned into the same node events a mouse makes. */
export function useCanvasTouchHandlers({ ops, dispatch, viewBox, canvasNodes }: CanvasTouchDeps) {
  const { getSVGCoords, handleNodeClick, handleNodeDoubleClick, handleNodeContextMenu } = ops;

  const fakeMouseEvent = useCallback((clientX: number, clientY: number): React.MouseEvent => ({
    clientX, clientY,
    metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, button: 0,
    preventDefault: () => {}, stopPropagation: () => {},
  } as unknown as React.MouseEvent), []);

  return useCanvasTouch({
    getSVGCoords,
    setViewBox: (vb) => dispatch({ type: "SET_STATE", patch: { viewBox: typeof vb === "function" ? vb(viewBox) : vb } }),
    viewBox,
    W: 1400,
    H: 900,
    canvasNodes,
    onNodeTap: useCallback((nid: string) => { handleNodeClick(nid, fakeMouseEvent(0, 0)); }, [handleNodeClick, fakeMouseEvent]),
    onNodeDoubleTap: useCallback((nid: string) => { handleNodeDoubleClick(nid, fakeMouseEvent(0, 0)); }, [handleNodeDoubleClick, fakeMouseEvent]),
    onNodeContextMenu: useCallback((nid: string, clientX: number, clientY: number) => { handleNodeContextMenu(nid, fakeMouseEvent(clientX, clientY)); }, [handleNodeContextMenu, fakeMouseEvent]),
  });
}
