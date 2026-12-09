import { useRef, useEffect } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

type Point = { x: number; y: number };

/** The refs the editor's hooks share, plus the small effects that keep some of them up to date. */
export function useEditorRefs(id: number, canvas: CanvasData) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<CanvasData | null>(canvas);
  const preDragCanvasRef = useRef<CanvasData | null>(null);
  useEffect(() => { canvasRef.current = canvas; }, [canvas]);
  const lassoRef = useRef<{ startSVG: Point; curSVG: Point } | null>(null);
  const isLassoingRef = useRef(false);
  const lassoRectRef = useRef<SVGRectElement>(null);
  const spaceHeldRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const mouseCoordsRef = useRef<Point | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pendingAnnDragRef = useRef<{ annId: string; startSVG: Point; initOffset: Point; labelBelowHeight: number; stackIndex: number } | null>(null);
  const draftKeyRef = useRef(`ppro_draft_${id}`);
  useEffect(() => { draftKeyRef.current = `ppro_draft_${id}`; }, [id]);
  const initialSyncDoneRef = useRef(false);
  useEffect(() => { initialSyncDoneRef.current = false; }, [id]);
  const skipLiveLayoutRef = useRef(false);
  const justCtrlSelectedNodeIdRef = useRef<string | null>(null);
  return {
    svgRef, canvasRef, preDragCanvasRef, lassoRef, isLassoingRef, lassoRectRef, spaceHeldRef, rafRef,
    mouseCoordsRef, searchInputRef, pendingAnnDragRef, draftKeyRef, initialSyncDoneRef, skipLiveLayoutRef,
    justCtrlSelectedNodeIdRef,
  };
}

export type EditorRefs = ReturnType<typeof useEditorRefs>;
