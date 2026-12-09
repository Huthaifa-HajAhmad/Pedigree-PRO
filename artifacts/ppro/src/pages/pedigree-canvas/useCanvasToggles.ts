// Turns the canvas's on/off switches into setters that write through the editor's state reducer.
import { useMemo } from "react";
import type { usePedigreeEditor } from "@/features/pedigree-editor/context";

type EditorContext = ReturnType<typeof usePedigreeEditor>;

// Plain on/off switches and values: each setter just writes its own field.
function useFlagToggles(ctx: EditorContext) {
  const { state } = ctx;
  return useMemo(() => ({
    setSnapEnabled: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { snapEnabled: typeof v === "function" ? v(state.snapEnabled) : v } }),
    setShowGrid: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showGrid: typeof v === "function" ? v(state.showGrid) : v } }),
    setShowMinimap: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showMinimap: typeof v === "function" ? v(state.showMinimap) : v } }),
    setShowLayoutMenu: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showLayoutMenu: typeof v === "function" ? v(state.showLayoutMenu) : v } }),
    setLiveLayout: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { liveLayout: typeof v === "function" ? v(state.liveLayout) : v } }),
    setShowAutoLabels: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showAutoLabels: typeof v === "function" ? v(state.showAutoLabels) : v } }),
    setShowLabelsMenu: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showLabelsMenu: typeof v === "function" ? v(state.showLabelsMenu) : v } }),
    setShowTemplates: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showTemplates: typeof v === "function" ? v(state.showTemplates) : v } }),
    setShowLegend: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showLegend: typeof v === "function" ? v(state.showLegend) : v } }),
    setShowSaveModal: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showSaveModal: typeof v === "function" ? v(state.showSaveModal) : v } }),
    setSessionLabel: (v: React.SetStateAction<string>) => ctx.dispatch({ type: "SET_STATE", patch: { sessionLabel: typeof v === "function" ? v(state.sessionLabel) : v } }),
    setShowShareModal: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showShareModal: typeof v === "function" ? v(state.showShareModal) : v } }),
    setShowExportMenu: (v: React.SetStateAction<boolean>) => ctx.dispatch({ type: "SET_STATE", patch: { showExportMenu: typeof v === "function" ? v(state.showExportMenu) : v } }),
    setViewBox: (vb: React.SetStateAction<{ x: number; y: number; zoom: number }>) => ctx.dispatch({ type: "SET_STATE", patch: { viewBox: typeof vb === "function" ? vb(state.viewBox) : vb } }),
    setLinkMode: (m: React.SetStateAction<"couple" | "parent-child" | "consanguinity" | null>) => ctx.dispatch({ type: "SET_STATE", patch: { linkMode: typeof m === "function" ? m(state.linkMode) : m } }),
    setLinkSource: (s: React.SetStateAction<string | null>) => ctx.dispatch({ type: "SET_STATE", patch: { linkSource: typeof s === "function" ? s(state.linkSource) : s } }),
  }), [ctx, state.snapEnabled, state.showGrid, state.showMinimap, state.showLayoutMenu, state.liveLayout, state.showAutoLabels, state.showLabelsMenu, state.showTemplates, state.showLegend, state.showSaveModal, state.sessionLabel, state.showShareModal, state.showExportMenu, state.viewBox, state.linkMode, state.linkSource]);
}

// Side panels replace each other, so opening one closes the others.
function usePanelToggles(ctx: EditorContext) {
  const { state } = ctx;
  return useMemo(() => ({
    setShowRiskPanel: (v: React.SetStateAction<boolean>) => {
      const newVal = typeof v === "function" ? v(state.showRiskPanel) : v;
      ctx.dispatch({
        type: "SET_STATE",
        patch: newVal
          ? { showRiskPanel: true, showValidation: false, showVersions: false, showSettings: false }
          : { showRiskPanel: false }
      });
    },
    setShowValidation: (v: React.SetStateAction<boolean>) => {
      const newVal = typeof v === "function" ? v(state.showValidation) : v;
      ctx.dispatch({
        type: "SET_STATE",
        patch: newVal
          ? { showValidation: true, showRiskPanel: false, showVersions: false, showSettings: false }
          : { showValidation: false }
      });
    },
    setShowVersions: (v: React.SetStateAction<boolean>) => {
      const newVal = typeof v === "function" ? v(state.showVersions) : v;
      ctx.dispatch({ type: "SET_STATE", patch: { showVersions: newVal, showRiskPanel: false, showValidation: false, showSaveModal: false, showSettings: false } });
    },
    setShowSettings: (v: React.SetStateAction<boolean>) => {
      const newVal = typeof v === "function" ? v(state.showSettings) : v;
      ctx.dispatch({
        type: "SET_STATE",
        patch: newVal
          ? {
              showSettings: true,
              showRiskPanel: false,
              showValidation: false,
              showVersions: false,
              selectedIds: new Set(),
              selectedAnnotationId: null,
            }
          : { showSettings: false }
      });
    },
  }), [ctx, state.showRiskPanel, state.showValidation, state.showVersions, state.showSettings]);
}

export function useCanvasToggles(ctx: EditorContext) {
  const flags = useFlagToggles(ctx);
  const panels = usePanelToggles(ctx);
  return { ...flags, ...panels };
}

export type CanvasToggles = ReturnType<typeof useCanvasToggles>;
