import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

/** A label-size slider from 6px to 18px, with its current value shown above. */
export function FontSizeSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground font-semibold uppercase tracking-wider">{label}</span>
        <span className="font-mono text-primary font-bold">{value}px</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[10px] text-muted-foreground">6px</span>
        <input
          type="range"
          min={6}
          max={18}
          step={1}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="flex-1 cursor-pointer border-none outline-none focus-visible:ring-1 focus-visible:ring-primary"
        />
        <span className="text-[10px] text-muted-foreground">18px</span>
      </div>
    </div>
  );
}

/** Size and colour of the generation labels, shown when they are on. */
export function AutoLabelOptions() {
  const { config, updateConfig } = useCanvasConfig();
  return (
    <div className="pl-6 pt-1.5 pb-2 border-l-2 border-primary/20 space-y-4 mt-1 ml-1.5 animate-in slide-in-from-left-2 duration-200">
      <FontSizeSlider
        label="Label Size"
        value={config.autoLabelFontSize ?? 12}
        onChange={(size) => updateConfig({ autoLabelFontSize: size })}
      />

      {/* Separator / Divider */}
      <div className="border-t border-border/40 my-2" />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block">Label Color</span>
          {config.autoLabelColor && (
            <button
              type="button"
              onClick={() => updateConfig({ autoLabelColor: "" })}
              className="text-[9px] text-primary hover:text-primary-foreground hover:bg-primary/20 px-1 rounded transition-colors"
            >
              Reset Default
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <label
            className="relative w-5 h-5 rounded overflow-hidden flex-shrink-0 border border-border/85 cursor-pointer shadow-xs transition-transform hover:scale-110"
            style={{ background: config.autoLabelColor || "#6B7280" }}
          >
            <input
              type="color"
              value={config.autoLabelColor || "#6B7280"}
              onChange={(e) => updateConfig({ autoLabelColor: e.target.value })}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>
          <span className="text-[8px] font-mono text-muted-foreground/80 truncate uppercase">
            {config.autoLabelColor ? config.autoLabelColor.toUpperCase() : "DEFAULT (GRAY)"}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Size of the age text under each person, shown when ages are on. */
export function AgeLabelOptions() {
  const { config, updateConfig } = useCanvasConfig();
  return (
    <div className="pl-6 pt-1.5 pb-2 border-l-2 border-primary/20 space-y-4 mt-1 ml-1.5 animate-in slide-in-from-left-2 duration-200">
      <FontSizeSlider
        label="Age Font Size"
        value={config.ageFontSize ?? 10}
        onChange={(size) => updateConfig({ ageFontSize: size })}
      />
    </div>
  );
}

const RAIL_MODES = ["per-family", "global"] as const;

/** Choice between one rail per family and one rail for the whole canvas. */
export function RailModeOptions({ mode, onChange }: { mode: string; onChange: (mode: "per-family" | "global") => void }) {
  return (
    <div className="pl-6 border-l border-border/40 space-y-2 mt-1 select-none">
      <div className="space-y-1.5">
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Rail Layout Mode</span>
        <div className="grid grid-cols-2 gap-1">
          {RAIL_MODES.map((railMode) => (
            <button
              type="button"
              key={railMode}
              onClick={() => onChange(railMode)}
              className={`px-2 py-1.5 text-[10px] font-semibold rounded border transition-all ${
                mode === railMode
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card hover:bg-accent/40 text-muted-foreground"
              }`}
            >
              {railMode === "per-family" ? "Per Family" : "Global Canvas"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
