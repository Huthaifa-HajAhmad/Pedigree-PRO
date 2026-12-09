import { useCallback } from "react";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { NEW_PERSON_DEFAULTS } from "../utils/new-person";
import { findFreeSpot } from "../utils/node-mutations";
import { addRelativeNode, type RelativeKind } from "../utils/relative-placement";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { toast } from "@/hooks/use-toast";

/** Adds a new person: a free-standing one, or a relative of the selected person. */
export function useNodeCreation(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  configRef: React.MutableRefObject<CanvasConfig>,
  canvasRef: React.MutableRefObject<CanvasData | null>,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const addNode = useCallback((type: PedigreeNode["type"]) => {
    const cn = canvasRef.current; if (!cn) return;
    const { x, y } = findFreeSpot(cn.nodes, stateRef.current.viewBox);
    const nid = `n${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({ ...p, nodes: [...p.nodes, { id: nid, type, ...NEW_PERSON_DEFAULTS, x, y }] }) });
    dispatch({ type: "SET_STATE", patch: { selectedIds: new Set([nid]) } });
  }, [canvasRef, stateRef, dispatch]);

  const addContextNode = useCallback((rel: RelativeKind) => {
    const sids = stateRef.current.selectedIds; if (sids.size !== 1) {
      toast({ title: "Select a node first (click a symbol)", duration: 2000 });
      return;
    }
    const sid = [...sids][0]; if (!sid) return;
    if (rel === "sibling") {
      dispatch({ type: "SET_STATE", patch: { showAddSiblingDialog: true, siblingSourceId: sid } });
      return;
    }
    if (rel === "child" || rel === "partner") {
      const sourceNode = stateRef.current.canvas.nodes.find((n) => n.id === sid);
      if (sourceNode?.type === "unknown") {
        toast({ title: "Set gender first", description: "Select Male or Female before adding children.", duration: 2500 });
        return;
      }
    }
    const now = Date.now(), nid = `n${now}-${Math.random().toString(36).slice(2, 6)}`;
    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => addRelativeNode(p, rel, sid, nid, now, configRef.current),
      selectedIdsOnSuccess: new Set([nid]),
    });
  }, [stateRef, configRef, dispatch]);

  return { addNode, addContextNode };
}
