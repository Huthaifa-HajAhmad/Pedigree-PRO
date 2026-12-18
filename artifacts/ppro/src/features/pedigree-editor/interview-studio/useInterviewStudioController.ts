import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ConsanguinityPreviewResult } from "./interview-batch-mutations";
import { useInterviewPairActions } from "./useInterviewPairActions";
import { useInterviewSpotlightCamera } from "./useInterviewSpotlightCamera";
import { usePedigreeFlipAnimation } from "./usePedigreeFlipAnimation";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type {
  PedigreeEditorAction,
  PedigreeEditorOps,
  PedigreeEditorState,
} from "@/features/pedigree-editor/context/types";
import { panViewBoxToNode } from "@/features/pedigree-editor/utils/base-family";
import type { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";

export interface UseInterviewStudioControllerParams {
  pedigreeId?: number;
  state: PedigreeEditorState;
  canvas: CanvasData;
  selectedIds: Set<string>;
  dispatch: React.Dispatch<PedigreeEditorAction>;
  ops: PedigreeEditorOps;
  viewBox: { x: number; y: number; zoom: number };
  vbW: number;
  vbH: number;
  svgRef: React.RefObject<SVGSVGElement | null>;
  familyOffsets: ReadonlyMap<string, number>;
  sweepCounts: ReturnType<typeof buildSweepQueue>;
}

/**
 * Encapsulates Living Pedigree Studio state, shared Sweep skip queue,
 * history-verified Undo toast, Loom previews, FLIP animations,
 * and Spotlight camera framing.
 */
export function useInterviewStudioController({
  pedigreeId,
  state,
  canvas,
  selectedIds,
  dispatch,
  ops,
  viewBox,
  vbW,
  vbH,
  svgRef,
  familyOffsets,
  sweepCounts,
}: UseInterviewStudioControllerParams) {
  const isStudioOpen = state.familyPanelOpen && !state.isPreviewMode;

  const [view, setView] = useState<"summary" | "relations" | null>(null);
  const [skippedSweepIds, setSkippedSweepIds] = useState<Set<string>>(() => new Set());
  const [loomCoupleIds, setLoomCoupleIds] = useState<[string, string] | null>(null);
  const [loomPreview, setLoomPreview] = useState<ConsanguinityPreviewResult | null>(null);
  const [undoNoticeState, setUndoNoticeState] = useState<{
    label: string;
    expectedHistoryTop: CanvasData;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const undoNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevStudioSweepQuestionRef = useRef<string | null>(null);
  const latestCanvasRef = useRef(state.canvas);
  latestCanvasRef.current = state.canvas;
  const announceTickRef = useRef(0);

  const announceLive = useCallback((text: string) => {
    announceTickRef.current += 1;
    const suffix = announceTickRef.current % 2 === 1 ? "\u200B" : "";
    setLiveAnnouncement(`${text}${suffix}`);
  }, []);

  const showStudioNotice = useCallback(
    (label: string) => {
      if (undoNoticeTimerRef.current) clearTimeout(undoNoticeTimerRef.current);
      setUndoNoticeState({ label, expectedHistoryTop: latestCanvasRef.current });
      announceLive(label);
      undoNoticeTimerRef.current = setTimeout(() => setUndoNoticeState(null), 5000);
    },
    [announceLive],
  );

  useEffect(() => {
    return () => {
      if (undoNoticeTimerRef.current) clearTimeout(undoNoticeTimerRef.current);
    };
  }, []);

  const pairActions = useInterviewPairActions({ canvas, selectedIds, ops, dispatch, showStudioNotice });

  const singleSelectedId = selectedIds.size === 1 ? ([...selectedIds][0] ?? undefined) : undefined;
  const singleSelectedNode = useMemo(
    () => (singleSelectedId ? (canvas.nodes.find((n) => n.id === singleSelectedId) ?? null) : null),
    [canvas.nodes, singleSelectedId],
  );
  const studioMode = view ?? state.familyPanelMode;

  const studioOpenQuestions = useMemo(
    () => sweepCounts.openQuestions.filter((q) => !skippedSweepIds.has(q.id)),
    [sweepCounts.openQuestions, skippedSweepIds],
  );
  const activeSweepQuestion = studioOpenQuestions[0] ?? null;
  const effectiveSkippedCount = sweepCounts.openQuestions.length - studioOpenQuestions.length;

  const sweepTargetNode = useMemo(
    () => (activeSweepQuestion ? (canvas.nodes.find((n) => n.id === activeSweepQuestion.nodeId) ?? null) : null),
    [activeSweepQuestion, canvas.nodes],
  );
  const loomPair = useMemo(() => {
    if (!loomCoupleIds) return null;
    const a = canvas.nodes.find((n) => n.id === loomCoupleIds[0]);
    const b = canvas.nodes.find((n) => n.id === loomCoupleIds[1]);
    return a && b ? { node: a, partner: b } : null;
  }, [loomCoupleIds, canvas.nodes]);

  const undoNotice =
    undoNoticeState && state.history[state.history.length - 1] === undoNoticeState.expectedHistoryTop
      ? undoNoticeState.label
      : null;

  useEffect(() => {
    if (isStudioOpen) return;
    setLoomCoupleIds(null);
    setLoomPreview(null);
    setView(null);
    setUndoNoticeState(null);
  }, [isStudioOpen]);

  useEffect(() => {
    setSkippedSweepIds(new Set());
    setLoomCoupleIds(null);
    setLoomPreview(null);
    setView(null);
    setUndoNoticeState(null);
    prevStudioSweepQuestionRef.current = null;
  }, [pedigreeId]);

  useEffect(() => {
    if (!isStudioOpen || studioMode !== "sweep") {
      prevStudioSweepQuestionRef.current = null;
      return;
    }
    if (activeSweepQuestion && activeSweepQuestion.id !== prevStudioSweepQuestionRef.current) {
      prevStudioSweepQuestionRef.current = activeSweepQuestion.id;
      dispatch({
        type: "SET_STATE",
        patch: { selectedIds: new Set([activeSweepQuestion.nodeId]), selectedAnnotationId: null },
      });
    }
  }, [isStudioOpen, studioMode, activeSweepQuestion, dispatch]);

  usePedigreeFlipAnimation({
    svgRef,
    nodes: canvas.nodes,
    familyOffsets,
    enabled: isStudioOpen,
    isDragging: state.isDragging,
  });

  const studioFocusNodeId = studioMode === "sweep" ? activeSweepQuestion?.nodeId : singleSelectedId;
  const { spotlightNeighborIds } = useInterviewSpotlightCamera({
    enabled: isStudioOpen,
    spotlightOn: state.interviewSpotlight,
    isDragging: state.isDragging,
    // Keep both ends of a relationship visible while tracing a path.
    mode: studioMode === "relations" ? "summary" : studioMode,
    canvas,
    focusNodeId: studioFocusNodeId,
    viewBox,
    vbW,
    vbH,
    dispatch,
  });

  const handleSelectFamilyNode = useCallback(
    (nodeId: string) => {
      const target = canvas.nodes.find((n) => n.id === nodeId);
      const shouldPan = !isStudioOpen || !state.interviewSpotlight;
      const nextViewBox = shouldPan && target ? panViewBoxToNode(viewBox, target, vbW, vbH) : null;
      dispatch({
        type: "SET_STATE",
        patch: {
          selectedIds: new Set([nodeId]),
          selectedAnnotationId: null,
          ...(nextViewBox ? { viewBox: nextViewBox } : {}),
        },
      });
    },
    [canvas.nodes, isStudioOpen, state.interviewSpotlight, viewBox, vbW, vbH, dispatch],
  );

  const handleOpenAdvancedInterview = useCallback(
    () =>
      dispatch({
        type: "SET_STATE",
        patch: {
          forcePropertiesPanel: true,
          showRiskPanel: false,
          showValidation: false,
          showVersions: false,
          showSettings: false,
        },
      }),
    [dispatch],
  );

  const handleStudioModeChange = useCallback(
    (nextMode: "listen" | "sweep" | "summary" | "relations") => {
      if (nextMode === "summary" || nextMode === "relations") {
        setView(nextMode);
        return;
      }
      setView(null);
      dispatch({ type: "SET_STATE", patch: { familyPanelMode: nextMode } });
    },
    [dispatch],
  );

  const handleStudioNextQuestion = useCallback(() => {
    if (studioMode !== "sweep") {
      setView(null);
      dispatch({ type: "SET_STATE", patch: { familyPanelMode: "sweep" } });
      return;
    }
    if (activeSweepQuestion) {
      setSkippedSweepIds((prev) => new Set(prev).add(activeSweepQuestion.id));
    } else if (effectiveSkippedCount > 0) {
      setSkippedSweepIds(new Set());
    }
  }, [studioMode, activeSweepQuestion, effectiveSkippedCount, dispatch]);

  const handleStudioAddSiblingsBatch = useCallback(
    (sourceId: string, sex: "female" | "male", count: number) => {
      ops.interviewAddSiblingsBatch(sourceId, sex, count);
      const noun = sex === "female" ? (count === 1 ? "sister" : "sisters") : count === 1 ? "brother" : "brothers";
      showStudioNotice(`Added ${count} ${noun}`);
    },
    [ops, showStudioNotice],
  );

  const handleStudioClearUnaskedSibs = useCallback(
    (sourceId: string) => {
      ops.interviewClearUnaskedSiblings(sourceId);
      showStudioNotice("Marked unasked sibs unaffected");
    },
    [ops, showStudioNotice],
  );

  const handleStudioOpenCoupleLoom = useCallback((partnerAId: string, partnerBId: string) => {
    setLoomCoupleIds([partnerAId, partnerBId]);
  }, []);

  const handleStudioUndo = useCallback(() => {
    ops.undo();
    setUndoNoticeState(null);
    announceLive("Undid last interview change");
  }, [ops, announceLive]);

  const skipQuestion = useCallback((qid: string) => {
    setSkippedSweepIds((prev) => new Set(prev).add(qid));
  }, []);

  const resetSkipped = useCallback(() => {
    setSkippedSweepIds(new Set());
  }, []);

  const clearLoom = useCallback(() => {
    setLoomCoupleIds(null);
    setLoomPreview(null);
  }, []);

  return {
    isStudioOpen,
    singleSelectedId,
    singleSelectedNode,
    ...pairActions,
    studioMode,
    activeSweepQuestion,
    sweepTargetNode,
    effectiveSkippedCount,
    loomPair,
    loomPreview,
    undoNotice,
    liveAnnouncement,
    spotlightNeighborIds,
    setLoomPreview,
    showStudioNotice,
    handleSelectFamilyNode,
    handleOpenAdvancedInterview,
    handleStudioModeChange,
    handleStudioNextQuestion,
    handleStudioAddSiblingsBatch,
    handleStudioClearUnaskedSibs,
    handleStudioOpenCoupleLoom,
    handleStudioUndo,
    skipQuestion,
    resetSkipped,
    clearLoom,
  };
}
