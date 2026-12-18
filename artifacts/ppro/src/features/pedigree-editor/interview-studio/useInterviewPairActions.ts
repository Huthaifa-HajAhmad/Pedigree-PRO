import type React from "react";
import { useCallback, useMemo, useRef } from "react";
import { linkPairAsCouple, setPairUnionStatus, type UnionStatus } from "./pair-actions";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorAction, PedigreeEditorOps } from "@/features/pedigree-editor/context/types";
import { useToast } from "@/hooks/use-toast";

interface Params {
  canvas: CanvasData;
  selectedIds: Set<string>;
  ops: PedigreeEditorOps;
  dispatch: React.Dispatch<PedigreeEditorAction>;
  showStudioNotice: (label: string) => void;
}

/** Two-person selection in the interview Studio and the actions it offers. */
export function useInterviewPairActions({ canvas, selectedIds, ops, dispatch, showStudioNotice }: Params) {
  const { toast } = useToast();
  const latestCanvasRef = useRef(canvas);
  latestCanvasRef.current = canvas;

  // Exactly two selected people, in the order they were picked (Set keeps insertion order).
  const selectedPair = useMemo((): readonly [PedigreeNode, PedigreeNode] | null => {
    if (selectedIds.size !== 2) return null;
    const [a, b] = [...selectedIds].map((id) => canvas.nodes.find((n) => n.id === id));
    return a && b ? [a, b] : null;
  }, [canvas.nodes, selectedIds]);

  const handleLinkPair = useCallback(
    (aId: string, bId: string) => {
      // Decide from the canvas as it is now, not from the description the panel
      // rendered: a refused link must not push an empty undo step or claim success.
      const result = linkPairAsCouple(latestCanvasRef.current, aId, bId);
      if (!result.ok) {
        toast({ title: "Couldn't link them as a couple", description: result.reason, variant: "destructive" });
        return;
      }
      ops.updateCanvas(() => result.canvas);
      showStudioNotice(
        result.kinshipLabel
          ? `Linked as consanguineous couple · child F = ${result.kinshipLabel}`
          : result.consanguineous
            ? "Linked as consanguineous couple"
            : "Linked as a couple",
      );
    },
    [ops, showStudioNotice, toast],
  );

  const handleSetUnionStatus = useCallback(
    (aId: string, bId: string, status: UnionStatus) => {
      if (setPairUnionStatus(latestCanvasRef.current, aId, bId, status) === latestCanvasRef.current) return;
      ops.updateCanvas((prev) => setPairUnionStatus(prev, aId, bId, status));
      showStudioNotice(status === "couple" ? "Marked as together" : `Marked as ${status}`);
    },
    [ops, showStudioNotice],
  );

  const handleAddPairChild = useCallback(
    (sourceId: string, sex: PedigreeNode["type"], otherPartnerId: string) => {
      ops.interviewAddChild(sourceId, sex, otherPartnerId);
      showStudioNotice(
        sex === "male" ? "Added their son" : sex === "female" ? "Added their daughter" : "Added their child",
      );
    },
    [ops, showStudioNotice],
  );

  const handleSelectPair = useCallback(
    (aId: string, bId: string) => {
      dispatch({ type: "SET_STATE", patch: { selectedIds: new Set([aId, bId]), selectedAnnotationId: null } });
    },
    [dispatch],
  );

  const handleClearSelection = useCallback(() => {
    dispatch({ type: "SET_STATE", patch: { selectedIds: new Set<string>(), selectedAnnotationId: null } });
  }, [dispatch]);

  return {
    selectedPair,
    handleLinkPair,
    handleSetUnionStatus,
    handleAddPairChild,
    handleSelectPair,
    handleClearSelection,
  };
}
