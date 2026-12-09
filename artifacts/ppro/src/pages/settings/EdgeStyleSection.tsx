// Canvas settings section for edge width and edge colour.
import { Ruler } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { StrokeColorRow } from "@/pages/settings/StrokeColorRow";
import { useCanvasSettings } from "@/pages/settings/useCanvasSettings";

export function EdgeStyleSection() {
  const { config, updateConfig } = useCanvasSettings();

  return (
    <PanelSection title="Edge Styles" icon={<Ruler className="w-3.5 h-3.5" />}>
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Edge Width</span>
            <span className="text-xs font-mono text-foreground tabular-nums">{config.edgeWidthNormal}px</span>
          </div>
          <input
            type="range"
            aria-label="Edge width in pixels"
            min={0.5}
            max={4}
            step={0.5}
            value={config.edgeWidthNormal}
            onChange={(e) => updateConfig("edgeWidthNormal", Number(e.target.value))}
            className="w-full accent-primary h-1.5"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground/50 mt-0.5">
            <span>0.5</span><span>4</span>
          </div>
        </div>
        <StrokeColorRow
          heading="Edge Color"
          subject="edge"
          color={config.edgeColor}
          onChange={(color) => updateConfig("edgeColor", color)}
        />
      </div>
    </PanelSection>
  );
}
