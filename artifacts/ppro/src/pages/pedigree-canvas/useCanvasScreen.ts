// Gathers the editor, toggles, theme, config and export pieces the canvas screen needs, and runs the first-visit tour and preview exit.
import { useEffect, useState } from "react";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useRiskSettings } from "@/features/pedigree-editor/context/RiskSettingsContext";
import { useCanvasToggles } from "@/pages/pedigree-canvas/useCanvasToggles";
import { useLocalTheme, useLocalConfigUpdate } from "@/pages/pedigree-canvas/useCanvasLocalSettings";
import { useCanvasExportHandlers } from "@/pages/pedigree-canvas/useCanvasExportHandlers";

export function useCanvasScreen() {
  const ctx = usePedigreeEditor();
  const riskSettings = useRiskSettings();
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem("ppro_feature_tour_seen");
    if (seen !== "true") {
      setShowTour(true);
    }
  }, []);

  useEffect(() => {
    if (!ctx.state.showVersions && ctx.state.isPreviewMode) {
      ctx.dispatch({ type: "EXIT_PREVIEW" });
    }
  }, [ctx.state.showVersions, ctx.state.isPreviewMode, ctx.dispatch]);

  const toggle = useCanvasToggles(ctx);
  const localTheme = useLocalTheme(ctx.state, ctx.ops.updateCanvas);
  const handleUpdateLocalConfig = useLocalConfigUpdate(ctx.ops.updateCanvas);
  const exportHandlers = useCanvasExportHandlers(ctx, riskSettings);

  return { ctx, toggle, localTheme, handleUpdateLocalConfig, exportHandlers, showTour, setShowTour };
}
