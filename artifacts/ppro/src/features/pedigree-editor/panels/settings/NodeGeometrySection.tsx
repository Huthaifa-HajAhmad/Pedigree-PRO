import { Ruler } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useCanvasConfig, DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { ConfigGroup, SliderSetting, ColorSwatchSetting } from "@/features/pedigree-editor/panels/settings/geometry-controls";

export function NodeGeometrySection() {
  return (
    <PanelSection title="Node Geometry" icon={<Ruler className="w-3.5 h-3.5" />} defaultOpen={false}>
      <div className="space-y-4">
        <NodeConfigGroup />
        <EdgeConfigGroup />
      </div>
    </PanelSection>
  );
}

/** Node size, carrier dot size, and node border colour. Size changes re-run the layout when live layout is on. */
function NodeConfigGroup() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  const relayout = () => ops.runAutoLayout(false, false, false, true);

  return (
    <ConfigGroup title="Node Configuration" spacing="space-y-3.5">
      <SliderSetting
        label="Node Size"
        wrapperClass="space-y-1 border-b border-border/35 pb-4 pt-1"
        value={config.nodeSize}
        defaultValue={DEFAULT_CANVAS_CONFIG.nodeSize}
        min={28}
        max={64}
        step={2}
        onChange={(val) => {
          updateConfig({ nodeSize: val });
          if (state.liveLayout) relayout();
        }}
        onReset={() => {
          updateConfig({ nodeSize: DEFAULT_CANVAS_CONFIG.nodeSize });
          if (state.liveLayout) setTimeout(relayout, 50);
        }}
      />
      <SliderSetting
        label="Carrier Dot Size"
        wrapperClass="space-y-1 pt-1"
        value={config.carrierDotRadius}
        defaultValue={DEFAULT_CANVAS_CONFIG.carrierDotRadius}
        min={3}
        max={8}
        step={1}
        onChange={(val) => updateConfig({ carrierDotRadius: val })}
        onReset={() => updateConfig({ carrierDotRadius: DEFAULT_CANVAS_CONFIG.carrierDotRadius })}
      />
      <ColorSwatchSetting
        title="Node Border Color"
        blackLabel="Black node border color"
        value={config.nodeStrokeColor}
        onChange={(color) => updateConfig({ nodeStrokeColor: color })}
      />
    </ConfigGroup>
  );
}

/** Edge width and edge colour. */
function EdgeConfigGroup() {
  const { config, updateConfig } = useCanvasConfig();

  return (
    <ConfigGroup title="Edge Configuration" spacing="space-y-3">
      <SliderSetting
        label="Edge Width"
        wrapperClass="space-y-1 border-b border-border/35 pb-4 pt-1"
        value={config.edgeWidthNormal}
        defaultValue={DEFAULT_CANVAS_CONFIG.edgeWidthNormal}
        min={0.5}
        max={4}
        step={0.5}
        onChange={(val) => updateConfig({ edgeWidthNormal: val })}
        onReset={() => updateConfig({ edgeWidthNormal: DEFAULT_CANVAS_CONFIG.edgeWidthNormal })}
      />
      <ColorSwatchSetting
        title="Edge Color"
        blackLabel="Black edge color"
        value={config.edgeColor}
        onChange={(color) => updateConfig({ edgeColor: color })}
      />
    </ConfigGroup>
  );
}
