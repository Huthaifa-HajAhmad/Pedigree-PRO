import { useCallback, useMemo, useState } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import {
  tryApplyCoupleRelationship,
  type CoupleRelationshipKind,
  type CoupleRelationshipOptions,
} from "@/features/pedigree-editor/utils/consanguinity-builder";
import {
  analyzeCoupleLineage,
  analyzePartnerSide,
  type CoupleLineageAnalysis,
} from "@/features/pedigree-editor/utils/consanguinity-lineage";

interface ModalFlowState {
  pendingKind: CoupleRelationshipKind | null;
  olderPartnerId: string | undefined;
  errorReason: string | null;
}

const INITIAL_FLOW: ModalFlowState = {
  pendingKind: null,
  olderPartnerId: undefined,
  errorReason: null,
};

type ChoiceResolution =
  | { action: "commit"; kind: CoupleRelationshipKind; opts: CoupleRelationshipOptions }
  | { action: "prompt"; pendingKind: CoupleRelationshipKind; olderPartnerId?: string };

function resolveUncleNieceChoice(
  analysis: CoupleLineageAnalysis,
  canvas: CanvasData,
  nodeId: string,
  partnerId: string,
): ChoiceResolution {
  if (analysis.needsOlderGenFollowUp || !analysis.inferredOlderPartnerId) {
    return { action: "prompt", pendingKind: "uncle_niece" };
  }
  const side = resolveOlderSide(canvas, nodeId, partnerId, analysis.inferredOlderPartnerId);
  if (side) {
    return { action: "commit", kind: "uncle_niece", opts: { olderPartnerId: analysis.inferredOlderPartnerId, side } };
  }
  return { action: "prompt", pendingKind: "uncle_niece", olderPartnerId: analysis.inferredOlderPartnerId };
}

function resolveInitialChoice(
  analysis: CoupleLineageAnalysis,
  canvas: CanvasData,
  nodeId: string,
  partnerId: string,
  kind: CoupleRelationshipKind,
): ChoiceResolution {
  if (kind === "not_sure" || kind === "double_first_cousins") {
    return { action: "commit", kind, opts: {} };
  }
  if (kind === "uncle_niece") {
    return resolveUncleNieceChoice(analysis, canvas, nodeId, partnerId);
  }
  return analysis.needsSideFollowUp ? { action: "prompt", pendingKind: kind } : { action: "commit", kind, opts: {} };
}

function resolveOlderSide(
  canvas: CanvasData,
  nodeId: string,
  partnerId: string,
  chosenOlderId: string,
): "maternal" | "paternal" | undefined {
  const youngerId = chosenOlderId === nodeId ? partnerId : nodeId;
  const sideInfo = analyzePartnerSide(canvas, youngerId);
  return sideInfo.unambiguous ? sideInfo.side : undefined;
}

/** Manages step progression, follow-up prompts, and validation errors for `RelationshipModalPopover`. */
export function useRelationshipModal(
  canvas: CanvasData,
  nodeId: string,
  partnerId: string,
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void,
) {
  const [open, setOpen] = useState(false);
  const [flow, setFlow] = useState<ModalFlowState>(INITIAL_FLOW);
  const analysis = useMemo(
    () => (open ? analyzeCoupleLineage(canvas, nodeId, partnerId) : null),
    [open, canvas, nodeId, partnerId],
  );

  const commit = (kind: CoupleRelationshipKind, opts: CoupleRelationshipOptions = {}) => {
    const preview = tryApplyCoupleRelationship(canvas, nodeId, partnerId, kind, opts);
    if (!preview.ok) {
      setFlow({ ...INITIAL_FLOW, errorReason: preview.reason });
      return;
    }
    onUpdateCanvas((prev) =>
      prev === canvas ? preview.canvas : tryApplyCoupleRelationship(prev, nodeId, partnerId, kind, opts).canvas,
    );
    setFlow(INITIAL_FLOW);
    setOpen(false);
  };

  const handleOlderSelected = (chosenOlderId: string) => {
    const side = resolveOlderSide(canvas, nodeId, partnerId, chosenOlderId);
    if (side) return commit("uncle_niece", { olderPartnerId: chosenOlderId, side });
    setFlow((prev) => ({ ...prev, olderPartnerId: chosenOlderId }));
  };

  const handleChoice = (kind: CoupleRelationshipKind) => {
    const activeAnalysis = analysis ?? analyzeCoupleLineage(canvas, nodeId, partnerId);
    const next = resolveInitialChoice(activeAnalysis, canvas, nodeId, partnerId, kind);
    if (next.action === "commit") return commit(next.kind, next.opts);
    setFlow({ pendingKind: next.pendingKind, olderPartnerId: next.olderPartnerId, errorReason: null });
  };

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setFlow(INITIAL_FLOW);
  }, []);

  const sideTargetId =
    flow.pendingKind === "uncle_niece"
      ? flow.olderPartnerId === nodeId
        ? partnerId
        : nodeId
      : (analysis?.anchoredPartnerId ?? nodeId);

  return { ...flow, sideTargetId, open, handleOpenChange, handleChoice, handleOlderSelected, commit };
}
