import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { replaceCoupleLink } from "../utils/couple-links";
import { nodesInLassoBox } from "../utils/lasso-select";
import { toggleTwinCandidates } from "../utils/twin-candidates";
import type { Point } from "./use-svg-coords";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type LassoGesture = { startSVG: Point; curSVG: Point } | null;

/**
 * The link a lasso around two people should write in link mode, or null when the
 * lasso writes none. A consanguinity link needs a male and a female.
 */
function lassoLinkTypeFor(
  linkMode: PedigreeEditorState["linkMode"],
  enclosed: PedigreeNode[],
): "couple" | "consanguinity" | null {
  if (enclosed.length !== 2) return null;
  if (linkMode === "couple") return "couple";
  if (linkMode !== "consanguinity") return null;
  const nA = enclosed[0]!, nB = enclosed[1]!;
  const isMixedSex = (nA.type === "male" && nB.type === "female") || (nA.type === "female" && nB.type === "male");
  return isMixedSex ? "consanguinity" : null;
}

interface LassoFinishDeps {
  dispatch: (action: PedigreeEditorAction) => void;
  lassoRef: React.MutableRefObject<LassoGesture>;
  isLassoingRef: React.MutableRefObject<boolean>;
}

/** Ends a lasso on mouse release: selects the people inside it, or applies a link or twin pick. */
export function useLassoFinish({ dispatch, lassoRef, isLassoingRef }: LassoFinishDeps) {
  /**
   * Finishes a lasso on mouse release. Returns true when the gesture is fully
   * handled and the caller should stop. `resetGesture` clears the lasso and drag state.
   */
  return useCallback((s: PedigreeEditorState, resetGesture: () => void): boolean => {
    const lasso = lassoRef.current;
    if (!lasso) return false;
    if (!isLassoingRef.current) {
      dispatch({ type: "SET_STATE", patch: { selectedIds: new Set(), selectedAnnotationId: null, showRiskPanel: false, showValidation: false, showVersions: false } });
      return false;
    }
    const enclosed = nodesInLassoBox(s.canvas.nodes, lasso.startSVG, lasso.curSVG);
    const newSelectedIds = new Set(enclosed.map(n => n.id));

    if (s.twinSelectMode) {
      dispatch({ type: "SET_STATE", patch: { twinCandidateIds: toggleTwinCandidates(s.twinCandidateIds, enclosed.map(n => n.id)) } });
      resetGesture();
      return true;
    }
    const linkType = lassoLinkTypeFor(s.linkMode, enclosed);
    if (linkType) {
      const aId = enclosed[0]!.id, bId = enclosed[1]!.id;
      dispatch({ type: "UPDATE_CANVAS", updater: (p: CanvasData) => ({ ...p, edges: replaceCoupleLink(p.edges, aId, bId, linkType) }) });
      dispatch({ type: "SET_STATE", patch: { selectedIds: newSelectedIds, linkMode: null, linkSource: null } });
      resetGesture();
      return true;
    }
    dispatch({ type: "SET_STATE", patch: { selectedIds: newSelectedIds } });
    return false;
  }, [dispatch, lassoRef, isLassoingRef]);
}
