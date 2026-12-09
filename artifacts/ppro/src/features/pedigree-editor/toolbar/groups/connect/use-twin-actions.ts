import { useEffect, useState, type MouseEvent } from "react";
import type { ConnectActionsInput } from "@/features/pedigree-editor/toolbar/groups/connect/connect-types";
import { areSelectedNodesSiblings } from "@/features/pedigree-editor/toolbar/groups/connect/connect-helpers";

type TwinInput = Pick<ConnectActionsInput,
  "selectedIds" | "canvasEdges" | "twinSelectMode" | "twinCandidateIds" | "toggleTwinSelectMode" | "markAsTwins">;

/** The Twin button: picks selected siblings or a twin-select candidate list, and the identical / fraternal menu. */
export function useTwinActions(input: TwinInput) {
  const { selectedIds, canvasEdges, twinSelectMode, twinCandidateIds, toggleTwinSelectMode, markAsTwins } = input;
  const [showTwinDropdown, setShowTwinDropdown] = useState(false);

  const onTwin = (e: MouseEvent) => {
    e.stopPropagation();
    if (showTwinDropdown) {
      setShowTwinDropdown(false);
      return;
    }
    if (twinSelectMode) {
      if (twinCandidateIds.size >= 2) {
        setShowTwinDropdown(true);
      } else {
        toggleTwinSelectMode(); // exit mode if less than 2 candidates
      }
      return;
    }
    if (selectedIds.size >= 2 && areSelectedNodesSiblings(selectedIds, canvasEdges)) {
      setShowTwinDropdown(true);
      return;
    }
    toggleTwinSelectMode();
  };

  const onPickTwin = (type: "m" | "d") => {
    const ids = twinSelectMode ? [...twinCandidateIds] : [...selectedIds];
    markAsTwins(ids, type);
    setShowTwinDropdown(false);
    if (twinSelectMode) {
      toggleTwinSelectMode();
    }
  };

  // Auto-show twin type dropdown when 2+ candidates are selected in twin select mode
  useEffect(() => {
    if (twinSelectMode && twinCandidateIds.size >= 2 && !showTwinDropdown) {
      setShowTwinDropdown(true);
    }
  }, [twinSelectMode, twinCandidateIds.size, showTwinDropdown]);

  return { showTwinDropdown, setShowTwinDropdown, onTwin, onPickTwin };
}
