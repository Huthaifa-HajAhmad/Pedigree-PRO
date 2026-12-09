import { useCallback, useRef } from "react";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction } from "../context/types";
import { addParentsForGroup, addCoupleAndChild, toggleCoupleInvertedEdge } from "../utils/family-edits";
import { addSiblingsToFamily, type SiblingInput } from "../utils/sibling-placement";
import { toast } from "@/hooks/use-toast";

/** Edits that add people to a family: parents, a child, siblings, and the flip of a couple. */
export function useFamilyEdits(
  configRef: React.MutableRefObject<CanvasConfig>,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const addSiblingsBlockedRef = useRef(false);

  const createParentsForGroup = useCallback((nodeIds: string[]) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => addParentsForGroup(p, nodeIds, configRef.current) });
  }, [configRef, dispatch]);

  const createCoupleAndChild = useCallback((maleId: string, femaleId: string) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => addCoupleAndChild(p, maleId, femaleId, configRef.current) });
  }, [configRef, dispatch]);

  const addSiblings = useCallback((sourceId: string, siblings: SiblingInput[]) => {
    addSiblingsBlockedRef.current = false;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => addSiblingsToFamily(p, sourceId, siblings, configRef.current) });

    if (addSiblingsBlockedRef.current) {
      toast({ title: "No free space nearby", description: "Please move existing nodes or use auto-layout to make room for siblings.", duration: 4000 });
      addSiblingsBlockedRef.current = false;
      return;
    }

    dispatch({ type: "SET_STATE", patch: { showAddSiblingDialog: false, siblingSourceId: null } });
  }, [configRef, dispatch]);

  const toggleCoupleInverted = useCallback((edgeId: string) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => toggleCoupleInvertedEdge(p, edgeId, configRef.current) });
  }, [configRef, dispatch]);

  return {
    createParentsForGroup,
    createCoupleAndChild,
    addSiblings,
    toggleCoupleInverted,
  };
}
