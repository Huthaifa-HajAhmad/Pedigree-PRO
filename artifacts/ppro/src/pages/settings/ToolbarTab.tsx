// The Toolbar tab: toolbar height slider and reset.
import { PanelTop, RotateCcw } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { useCanvasSettings } from "@/pages/settings/useCanvasSettings";

export function ToolbarTab() {
  const { config, updateConfig, ctxUpdate } = useCanvasSettings();

  const resetConfig = () => {
    ctxUpdate({ toolbarHeight: 96 });
  };

  return (
    <div className="space-y-6">
      <PanelSection title="Toolbar Height" icon={<PanelTop className="w-3.5 h-3.5" />}>
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground uppercase tracking-widest">Height</span>
              <span className="text-xs font-mono text-foreground tabular-nums">{config.toolbarHeight ?? 96}px</span>
            </div>
            <input
              type="range"
              aria-label="Toolbar height in pixels"
              min={72}
              max={140}
              step={4}
              value={config.toolbarHeight ?? 96}
              onChange={(e) => updateConfig("toolbarHeight", Number(e.target.value))}
              className="w-full accent-primary h-1.5"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground/50 mt-0.5">
              <span>72px</span><span>140px</span>
            </div>
          </div>
        </div>
      </PanelSection>

      <button
        type="button"
        onClick={resetConfig}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <RotateCcw className="w-3 h-3" /> Reset to defaults
      </button>
    </div>
  );
}
