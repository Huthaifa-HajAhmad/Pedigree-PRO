import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { ToggleRow } from "../ToggleRow";
import { SpacingSlider } from "./SpacingSlider";

/** Radius of the arch drawn where two edges cross. Changing it does not refresh the layout. */
export function BridgeArcSlider() {
  const { updateConfig, config } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Bridge Arc Radius"
      value={config.edgeArcRadius ?? 6}
      unit="px"
      min={2}
      max={15}
      step={1}
      showReset={config.edgeArcRadius !== undefined && config.edgeArcRadius !== 6}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ edgeArcRadius: undefined });
      }}
      onChange={(val) => {
        updateConfig({ edgeArcRadius: val });
      }}
    />
  );
}

/** Turns the arched crossover bridges on or off. */
export function ShowBridgesToggle() {
  const { config, updateConfig } = useCanvasConfig();
  return (
    <ToggleRow
      label="Show Crossover Bridges"
      description="Enable arched bridges at edge crossing points"
      checked={config.showEdgeBridges !== false}
      onChange={() => {
        updateConfig({ showEdgeBridges: config.showEdgeBridges === false ? undefined : false });
      }}
    />
  );
}

/** How many passes the crossing minimiser makes. */
export function CrossingSweepsSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Minimization Sweeps"
      value={config.crossingMinimizationSweeps ?? 15}
      unit=""
      min={5}
      max={40}
      step={1}
      showReset={config.crossingMinimizationSweeps !== undefined && config.crossingMinimizationSweeps !== 15}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ crossingMinimizationSweeps: undefined });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ crossingMinimizationSweeps: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}
