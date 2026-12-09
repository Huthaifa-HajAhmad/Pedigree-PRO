// Canvas settings section for node size and node border colour.
import { Ruler } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { StrokeColorRow } from "@/pages/settings/StrokeColorRow";
import { useCanvasSettings } from "@/pages/settings/useCanvasSettings";

export function NodeGeometrySection() {
  const { config, updateConfig } = useCanvasSettings();

  return (
    <PanelSection title="Node Geometry" icon={<Ruler className="w-3.5 h-3.5" />}>
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Node Size</span>
            <span className="text-xs font-mono text-foreground tabular-nums">{config.nodeSize}px</span>
          </div>
          <input
            type="range"
            aria-label="Node size in pixels"
            min={28}
            max={64}
            step={2}
            value={config.nodeSize}
            onChange={(e) => updateConfig("nodeSize", Number(e.target.value))}
            className="w-full accent-primary h-1.5"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground/50 mt-0.5">
            <span>28</span><span>64</span>
          </div>
        </div>
        <StrokeColorRow
          heading="Node Border Color"
          subject="node border"
          color={config.nodeStrokeColor}
          onChange={(color) => updateConfig("nodeStrokeColor", color)}
        />
      </div>
    </PanelSection>
  );
}
