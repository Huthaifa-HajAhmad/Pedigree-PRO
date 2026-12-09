import { useCallback } from "react";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { linkParentChild } from "../utils/parent-link";
import { toggleTwinCandidates } from "../utils/twin-candidates";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { LayoutConflict } from "@/lib/layout-bounds";

type LinkMode = NonNullable<PedigreeEditorState["linkMode"]>;
type CanvasUpdater = (p: CanvasData) => CanvasData | LayoutConflict;

const isPairOf = (a: string, b: string) => (ed: { sourceId: string; targetId: string }) =>
  (ed.sourceId === a && ed.targetId === b) || (ed.sourceId === b && ed.targetId === a);

/** The edge change made when a second person is picked while a link mode is on. */
function linkTargetUpdater(
  mode: LinkMode,
  sourceId: string,
  targetId: string,
  configRef: React.MutableRefObject<CanvasConfig>,
): CanvasUpdater | null {
  if (mode === "consanguinity") {
    return (p) => ({
      ...p,
      edges: [
        ...p.edges.filter((ed) => !(ed.type === "couple" && isPairOf(sourceId, targetId)(ed))),
        { id: `e${Date.now()}`, type: "consanguinity", sourceId, targetId },
      ],
    });
  }
  if (mode === "parent-child") {
    return (p) => linkParentChild(p, sourceId, targetId, configRef.current);
  }
  if (mode === "couple") {
    return (p) => ({
      ...p,
      edges: [
        ...p.edges.filter((ed) => !(ed.type === "consanguinity" && isPairOf(sourceId, targetId)(ed))),
        { id: `e${Date.now()}`, type: "couple", sourceId, targetId },
      ],
    });
  }
  return null;
}

/**
 * Second click of a link: completes the link from the link source to this person.
 * Returns false when no link is waiting for a target.
 */
function completeLink(
  s: PedigreeEditorState,
  nid: string,
  configRef: React.MutableRefObject<CanvasConfig>,
  dispatch: (action: PedigreeEditorAction) => void,
): boolean {
  if (!(s.linkMode && s.linkSource && s.linkSource !== nid)) return false;
  const update = linkTargetUpdater(s.linkMode, s.linkSource, nid, configRef);
  if (update) dispatch({ type: "UPDATE_CANVAS", updater: update });
  dispatch({ type: "SET_STATE", patch: { linkMode: null, linkSource: null } });
  return true;
}

/** The new selection after a click. With multi-select on, the person is added or removed; otherwise only they stay selected. */
function nextSelection(current: ReadonlySet<string>, nid: string, multi: boolean): Set<string> {
  if (!multi) return new Set([nid]);
  const next = new Set(current);
  if (next.has(nid)) next.delete(nid);
  else next.add(nid);
  return next;
}

/**
 * Click on a person. In twin-select mode it toggles a twin candidate. In link
 * mode the second click completes the link. Otherwise it changes the selection.
 */
export function useNodeClick(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  configRef: React.MutableRefObject<CanvasConfig>,
  dispatch: (action: PedigreeEditorAction) => void,
  lastDragEndTimeRef: React.MutableRefObject<number>,
  justCtrlSelectedNodeIdRef: React.MutableRefObject<string | null>,
) {
  return useCallback((nid: string, e: React.MouseEvent) => {
    if (Date.now() - lastDragEndTimeRef.current < 300) {
      justCtrlSelectedNodeIdRef.current = null;
      return;
    }
    const s = stateRef.current;
    if (s.twinSelectMode) {
      dispatch({ type: "SET_STATE", patch: { twinCandidateIds: toggleTwinCandidates(s.twinCandidateIds, [nid]) } });
      return;
    }
    if (completeLink(s, nid, configRef, dispatch)) return;
    const isMulti = e.shiftKey || e.ctrlKey || e.metaKey;
    if (isMulti && justCtrlSelectedNodeIdRef.current === nid) {
      // Pressing the mouse button already added this person to the selection.
      justCtrlSelectedNodeIdRef.current = null;
      return;
    }
    dispatch({ type: "SET_STATE", patch: { selectedIds: nextSelection(s.selectedIds, nid, isMulti), selectedAnnotationId: null } });
  }, [configRef, dispatch, lastDragEndTimeRef]);
}
