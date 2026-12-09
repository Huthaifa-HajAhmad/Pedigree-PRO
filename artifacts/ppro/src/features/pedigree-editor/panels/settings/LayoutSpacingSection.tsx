import { Ruler } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { BridgeArcSlider, CrossingSweepsSlider, ShowBridgesToggle } from "./layout-spacing/EdgeSpacingControls";
import { GenGridSlider, NodeGapSlider, SibshipDropSlider } from "./layout-spacing/NodeSpacingSliders";
import {
  CoupleSpacingSlider,
  HorizontalSpacingSlider,
  TwinDizygoticSlider,
  TwinMonoSlider,
} from "./layout-spacing/TwinSpacingSliders";

export function LayoutSpacingSection() {
  const { ops } = usePedigreeEditor();

  return (
    <PanelSection title="Layout Spacing" icon={<Ruler className="w-3.5 h-3.5" />} defaultOpen={false}>
      <div className="space-y-4">
        <NodeGapSlider />
        <GenGridSlider />
        <SibshipDropSlider />
        <TwinMonoSlider />
        <TwinDizygoticSlider />
        <CoupleSpacingSlider />
        <HorizontalSpacingSlider />
        <BridgeArcSlider />
        <ShowBridgesToggle />
        <CrossingSweepsSlider />

        {/* Apply spacing settings button */}
        <button
          type="button"
          onClick={() => ops.runAutoLayout(false)}
          className="w-full py-1.5 px-3 text-xs font-semibold rounded border border-primary bg-primary/10 text-primary hover:bg-primary/20 transition-all"
        >
          Recalculate Auto-Layout
        </button>
      </div>
    </PanelSection>
  );
}
