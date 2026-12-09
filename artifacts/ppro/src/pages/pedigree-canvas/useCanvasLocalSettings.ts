// Per-pedigree theme and canvas-setting overrides, saved with the pedigree instead of the app-wide settings.
import { useCallback, useContext, useEffect, useMemo } from "react";
import { THEMES, ThemeContext, applyThemeDom } from "@/lib/theme";
import type { ThemeId } from "@/lib/theme";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { usePedigreeEditor } from "@/features/pedigree-editor/context";

type EditorContext = ReturnType<typeof usePedigreeEditor>;

/** The theme this pedigree uses: its own choice if it has one, otherwise the app theme. */
export function useLocalTheme(state: EditorContext["state"], updateCanvas: EditorContext["ops"]["updateCanvas"]) {
  const parentThemeCtx = useContext(ThemeContext);
  const localThemeId = state.canvas.settings?.themeId;
  const activeThemeId = useMemo(() => localThemeId || parentThemeCtx.themeId, [localThemeId, parentThemeCtx.themeId]);
  const activeTheme = useMemo(() => THEMES.find((t) => t.id === activeThemeId) || THEMES[0]!, [activeThemeId]);

  useEffect(() => {
    applyThemeDom(activeThemeId, parentThemeCtx.colorPalette);
    return () => {
      applyThemeDom(parentThemeCtx.themeId, parentThemeCtx.colorPalette);
    };
  }, [activeThemeId, parentThemeCtx.themeId, parentThemeCtx.colorPalette]);

  return useMemo(() => ({
    themeId: activeThemeId,
    theme: activeTheme,
    setTheme: (id: ThemeId) => {
      updateCanvas((prev) => {
        const settings = prev.settings || {};
        return {
          ...prev,
          settings: { ...settings, themeId: id },
        };
      });
    },
    colorPalette: parentThemeCtx.colorPalette,
    setColorPalette: parentThemeCtx.setColorPalette,
    synced: true,
  }), [activeThemeId, activeTheme, parentThemeCtx.colorPalette, parentThemeCtx.setColorPalette, updateCanvas]);
}

/** Saves canvas-setting changes into this pedigree's own settings. An undefined value removes that override. */
export function useLocalConfigUpdate(updateCanvas: EditorContext["ops"]["updateCanvas"]) {
  return useCallback((patch: Partial<CanvasConfig>) => {
    updateCanvas((prev) => {
      const settings = prev.settings || {};
      const configOverrides = { ...(settings.config || {}) };
      Object.keys(patch).forEach((key) => {
        const val = patch[key as keyof CanvasConfig];
        if (val === undefined) {
          delete configOverrides[key as keyof CanvasConfig];
        } else {
          configOverrides[key as keyof CanvasConfig] = val as any;
        }
      });
      return {
        ...prev,
        settings: {
          ...settings,
          config: configOverrides,
        },
      };
    });
  }, [updateCanvas]);
}
