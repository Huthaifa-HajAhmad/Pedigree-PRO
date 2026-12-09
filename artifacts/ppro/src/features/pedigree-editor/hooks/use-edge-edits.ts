import { useCallback } from "react";
import type { PedigreeEditorAction } from "../context/types";
import { replaceCoupleLink } from "../utils/couple-links";
import { markTwinEdges, unmarkTwinEdges } from "../utils/twin-edges";
import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

/** Edits to the lines between people: couple and consanguinity links, twin marks, and edge types. */
export function useEdgeEdits(dispatch: (action: PedigreeEditorAction) => void) {
  const createConsanguinityEdge = useCallback((sourceId: string, targetId: string) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({
      ...p,
      edges: replaceCoupleLink(p.edges, sourceId, targetId, "consanguinity"),
    }) });
  }, [dispatch]);

  const createCoupleEdge = useCallback((sourceId: string, targetId: string) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({
      ...p,
      edges: replaceCoupleLink(p.edges, sourceId, targetId, "couple"),
    }) });
  }, [dispatch]);

  const markAsTwins = useCallback((nodeIds: string[], twinType: "m" | "d") => {
    const group = `twins_${Date.now()}`;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({
      ...p,
      edges: markTwinEdges(p.edges, nodeIds, group, twinType),
    }) });
  }, [dispatch]);

  const unmarkTwins = useCallback((nodeIds: string[]) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({
      ...p,
      edges: unmarkTwinEdges(p.edges, nodeIds),
    }) });
  }, [dispatch]);

  const removeEdges = useCallback((edgeIds: string[]) => {
    dispatch({ type: "REMOVE_EDGES", edgeIds });
  }, [dispatch]);

  const updateEdgeType = useCallback((edgeId: string, type: PedigreeEdge["type"]) => {
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({
      ...p,
      edges: p.edges.map((e) => e.id === edgeId ? { ...e, type } : e)
    }) });
  }, [dispatch]);

  return {
    createConsanguinityEdge,
    createCoupleEdge,
    markAsTwins,
    unmarkTwins,
    removeEdges,
    updateEdgeType,
  };
}
