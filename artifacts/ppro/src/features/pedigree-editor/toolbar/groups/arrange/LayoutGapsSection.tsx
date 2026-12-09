import { DEFAULT_CANVAS_CONFIG, useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { GapSlider } from "./GapSlider";
import { ToggleSwitch } from "./ToggleSwitch";

/** Sibling gap, generation gap and the auto-fit switch. */
export function LayoutGapsSection() {
  const { config, updateConfig } = useCanvasConfig();
  return (
    <div className="p-4 border-b border-border space-y-3">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
        Gaps & Spacing
      </div>

      {/* Sibling Gap (H) */}
      <GapSlider
        label="Sibling Gap (H)"
        value={config.nodeGap}
        defaultValue={DEFAULT_CANVAS_CONFIG.nodeGap}
        min={60}
        max={150}
        step={5}
        className="space-y-1"
        onChange={(v) => updateConfig({ nodeGap: v })}
      />

      {/* Gen Gap (V) */}
      <GapSlider
        label="Gen Gap (V)"
        value={config.genGrid}
        defaultValue={DEFAULT_CANVAS_CONFIG.genGrid}
        min={80}
        max={200}
        step={10}
        className="space-y-1 pt-1"
        onChange={(v) => updateConfig({ genGrid: v })}
      />

      {/* Auto-Fit Toggle */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => updateConfig({ autoFitLayout: !config.autoFitLayout })}
          className="w-full flex items-center justify-between text-left hover:bg-transparent"
        >
          <div>
            <div className="text-xs font-semibold text-foreground">Auto-Fit Viewport</div>
            <div className="text-[11px] text-muted-foreground">Center & zoom layout in screen</div>
          </div>
          <ToggleSwitch on={!!config.autoFitLayout} />
        </button>
      </div>
    </div>
  );
}
