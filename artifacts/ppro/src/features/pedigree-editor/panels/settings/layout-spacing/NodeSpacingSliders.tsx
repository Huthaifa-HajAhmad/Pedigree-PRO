import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { SpacingSlider } from "./SpacingSlider";

/** Distance between neighbouring nodes in a row. */
export function NodeGapSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Node Gap"
      value={config.nodeGap ?? 96.8}
      unit="px"
      min={60}
      max={200}
      step={2}
      showReset={config.nodeGap !== 96.8}
      resetTitle="Reset to 96.8"
      onReset={() => {
        updateConfig({ nodeGap: 96.8 });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true, { nodeGap: 96.8 }), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ nodeGap: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true, { nodeGap: val });
        }
      }}
    />
  );
}

/** Vertical distance between generation rows. */
export function GenGridSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Between Gen Gap"
      value={config.genGrid ?? 120}
      unit="px"
      min={80}
      max={250}
      step={5}
      showReset={config.genGrid !== 120}
      resetTitle="Reset to 120"
      onReset={() => {
        updateConfig({ genGrid: 120 });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true, { genGrid: 120 }), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ genGrid: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true, { genGrid: val });
        }
      }}
    />
  );
}

/** How far the sibling bar hangs below its parents. */
export function SibshipDropSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Sibship Drop Height"
      value={config.sibshipDropHeight ?? 30}
      unit="px"
      min={15}
      max={60}
      step={2}
      showReset={config.sibshipDropHeight !== 30}
      resetTitle="Reset to 30"
      onReset={() => {
        updateConfig({ sibshipDropHeight: 30 });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ sibshipDropHeight: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}
