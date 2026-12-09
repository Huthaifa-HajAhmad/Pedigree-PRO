import { useEffect } from "react";
import type { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeEditorAction } from "@/features/pedigree-editor/context/types";

interface CanvasBodyKeysDeps {
  showRiskPanel: boolean;
  showValidation: boolean;
  showVersions: boolean;
  showSettings: boolean;
  devMode: boolean | undefined;
  dispatch: (action: PedigreeEditorAction) => void;
  updateConfig: ReturnType<typeof useCanvasConfig>["updateConfig"];
}

/** Escape closes the open panels. Ctrl/Cmd + Alt + D toggles developer mode. */
export function useCanvasBodyKeys({
  showRiskPanel, showValidation, showVersions, showSettings, devMode, dispatch, updateConfig,
}: CanvasBodyKeysDeps) {
  useEffect(() => {
    if (!showRiskPanel && !showValidation && !showVersions && !showSettings) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dispatch({ type: "SET_STATE", patch: { showRiskPanel: false, showValidation: false, showVersions: false, showSettings: false } });
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [showRiskPanel, showValidation, showVersions, showSettings, dispatch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isControlModifier = e.metaKey || e.ctrlKey;
      if (isControlModifier && e.altKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        updateConfig({ devMode: !devMode });
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [devMode, updateConfig]);
}
