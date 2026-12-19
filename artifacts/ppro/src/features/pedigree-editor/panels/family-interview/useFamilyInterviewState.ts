import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { deriveFamilyBlocks } from "@/features/pedigree-editor/utils/interview-mutations";
import { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";

export interface UseFamilyInterviewStateParams {
  open: boolean;
  mode: "listen" | "sweep";
  isOverlay: boolean;
  canvas?: CanvasData;
  nodes: PedigreeNode[];
  selectedIds?: Set<string>;
  answeredCount: number;
  totalCount: number;
  skippedQuestionIds?: ReadonlySet<string>;
  onSkipQuestion?: (questionId: string) => void;
  onResetSkipped?: () => void;
  onSelectNode?: (nodeId: string) => void;
  onClose: () => void;
}

export function useFamilyInterviewState({
  open,
  mode,
  isOverlay,
  canvas,
  nodes,
  selectedIds,
  answeredCount,
  totalCount,
  skippedQuestionIds,
  onSkipQuestion,
  onResetSkipped,
  onSelectNode,
  onClose,
}: UseFamilyInterviewStateParams) {
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectedId = selectedIds && selectedIds.size === 1 ? [...selectedIds][0] : undefined;
  const [internalSkippedIds, setInternalSkippedIds] = useState<Set<string>>(() => new Set());
  const prevSweepQRef = useRef<string | null>(null);

  const activeSkippedIds = skippedQuestionIds ?? internalSkippedIds;

  const sweepQueue = useMemo(
    () => (canvas ? buildSweepQueue(canvas) : { totalCount: 0, answeredCount: 0, openQuestions: [] }),
    [canvas],
  );
  const visibleOpen = useMemo(
    () => sweepQueue.openQuestions.filter((q) => !activeSkippedIds.has(q.id)),
    [sweepQueue.openQuestions, activeSkippedIds],
  );
  const activeSkippedCount = sweepQueue.openQuestions.length - visibleOpen.length;
  const activeQuestion = visibleOpen[0] ?? null;
  const effectiveAnswered = canvas ? sweepQueue.answeredCount : answeredCount;
  const effectiveTotal = canvas ? sweepQueue.totalCount : totalCount;
  const pct = effectiveTotal > 0 ? Math.min(100, Math.round((effectiveAnswered / effectiveTotal) * 100)) : 0;
  const targetNode = activeQuestion ? (canvas?.nodes.find((n) => n.id === activeQuestion.nodeId) ?? null) : null;

  const blocks = useMemo(() => {
    if (canvas) return deriveFamilyBlocks(canvas);
    if (nodes.length === 0) return [];
    return [
      { key: "extended" as const, title: "Family", items: nodes.map((n) => ({ node: n, roleLabel: n.label || n.id })) },
    ];
  }, [canvas, nodes]);

  useEffect(() => {
    if (!open || mode !== "sweep") {
      prevSweepQRef.current = null;
      return;
    }
    if (activeQuestion && activeQuestion.id !== prevSweepQRef.current) {
      prevSweepQRef.current = activeQuestion.id;
      onSelectNode?.(activeQuestion.nodeId);
    }
  }, [open, mode, activeQuestion, onSelectNode]);

  useEffect(() => {
    if (!open || !selectedId) return;
    const el = rowRefs.current.get(selectedId);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest" });
    }
  }, [open, selectedId]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isOverlay) return;
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!isOverlay) return;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.5) onClose();
  };

  const rowRefBinders = useRef<Map<string, (el: HTMLElement | null) => void>>(new Map());
  useEffect(() => {
    if (rowRefBinders.current.size === 0 && rowRefs.current.size === 0) return;
    const activeList = canvas?.nodes ?? nodes;
    const activeIds = new Set(activeList.map((n) => n.id));
    for (const key of rowRefBinders.current.keys()) {
      if (!activeIds.has(key)) rowRefBinders.current.delete(key);
    }
    for (const key of rowRefs.current.keys()) {
      if (!activeIds.has(key)) rowRefs.current.delete(key);
    }
  }, [canvas?.nodes, nodes]);
  const bindRowRef = useCallback((nodeId: string) => {
    let binder = rowRefBinders.current.get(nodeId);
    if (!binder) {
      binder = (el: HTMLElement | null) => {
        if (el) rowRefs.current.set(nodeId, el);
        else rowRefs.current.delete(nodeId);
      };
      rowRefBinders.current.set(nodeId, binder);
    }
    return binder;
  }, []);

  return {
    sweepQueue,
    visibleOpen,
    activeQuestion,
    effectiveAnswered,
    effectiveTotal,
    pct,
    targetNode,
    blocks,
    skippedCount: activeSkippedCount,
    skipQuestion: (qId: string) => {
      if (onSkipQuestion) onSkipQuestion(qId);
      else setInternalSkippedIds((prev) => new Set(prev).add(qId));
    },
    resetSkipped: () => {
      if (onResetSkipped) onResetSkipped();
      else setInternalSkippedIds(new Set());
    },
    handleTouchStart,
    handleTouchEnd,
    bindRowRef,
  };
}
