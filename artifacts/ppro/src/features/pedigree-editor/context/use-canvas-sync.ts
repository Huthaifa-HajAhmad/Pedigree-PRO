import { useEffect, useRef, type MutableRefObject } from "react";
import type { PedigreeEditorAction } from "./types";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";
import { fitViewBox } from "@/features/pedigree-editor/utils/viewport";

interface CanvasSyncDeps {
  canvas: CanvasData;
  canvasData: string | null | undefined;
  dispatch: (action: PedigreeEditorAction) => void;
  skipLiveLayoutRef: MutableRefObject<boolean>;
  initialSyncDoneRef: MutableRefObject<boolean>;
}

/**
 * Loads the saved canvas once when the pedigree arrives, and keeps the
 * live-layout bookkeeping in step with later canvas changes.
 */
export function useCanvasSync({ canvas, canvasData, dispatch, skipLiveLayoutRef, initialSyncDoneRef }: CanvasSyncDeps) {
  const lastNodesLengthRef = useRef(canvas.nodes.length);
  const lastEdgesLengthRef = useRef(canvas.edges.length);

  useEffect(() => {
    if (canvasData !== undefined && !initialSyncDoneRef.current) {
      const parsed = parseCanvas(canvasData);
      skipLiveLayoutRef.current = true;
      dispatch({ type: "SET_CANVAS", canvas: parsed });
      initialSyncDoneRef.current = true;
      // The first view uses a person size of 40. Fit-to-screen uses 44, so this
      // keeps the view a user sees on first open unchanged.
      if (parsed.nodes.length > 0) {
        dispatch({ type: "SET_STATE", patch: { viewBox: fitViewBox(parsed.nodes, 40) } });
      }
    }
  }, [canvasData, dispatch, skipLiveLayoutRef, initialSyncDoneRef]);

  useEffect(() => {
    const curNodesLen = canvas.nodes.length;
    const curEdgesLen = canvas.edges.length;

    if (skipLiveLayoutRef.current) {
      skipLiveLayoutRef.current = false;
      lastNodesLengthRef.current = curNodesLen;
      lastEdgesLengthRef.current = curEdgesLen;
      return;
    }

    lastNodesLengthRef.current = curNodesLen;
    lastEdgesLengthRef.current = curEdgesLen;
  }, [canvas, skipLiveLayoutRef]);
}
