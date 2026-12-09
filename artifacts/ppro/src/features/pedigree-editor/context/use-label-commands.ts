import { useCallback } from "react";
import type { PedigreeEditorAction } from "./types";
import { computeAutoLabels } from "@/lib/pedigree-labels";

/** Commands that fill in or replace the automatic labels of people. */
export function useLabelCommands(dispatch: (action: PedigreeEditorAction) => void) {
  // Fills in labels only for people who have none.
  const bakeEmptyLabels = useCallback(() => {
    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => {
        const labelsMap = computeAutoLabels(p.nodes, p.edges);
        return {
          ...p,
          nodes: p.nodes.map((n) => {
            if (n.label && n.label.trim() !== "") return n;
            const computed = labelsMap.get(n.id) ?? "";
            return { ...n, label: computed };
          })
        };
      }
    });
  }, [dispatch]);

  // Replaces every label with its computed label.
  const bakeAllLabels = useCallback(() => {
    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => {
        const labelsMap = computeAutoLabels(p.nodes, p.edges);
        return {
          ...p,
          nodes: p.nodes.map((n) => ({ ...n, label: labelsMap.get(n.id) ?? "" }))
        };
      }
    });
  }, [dispatch]);

  return { bakeEmptyLabels, bakeAllLabels };
}
