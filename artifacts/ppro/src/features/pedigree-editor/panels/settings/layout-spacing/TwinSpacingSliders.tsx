import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { SpacingSlider } from "./SpacingSlider";

/** Gap between the two members of a monozygotic (identical) twin pair. */
export function TwinMonoSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Monozygotic Twin Gap"
      value={config.twinGapMono ?? 22}
      unit="px"
      min={10}
      max={80}
      step={2}
      showReset={config.twinGapMono !== undefined && config.twinGapMono !== 22}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ twinGapMono: undefined });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ twinGapMono: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}

/** Gap between the two members of a dizygotic (fraternal) twin pair. */
export function TwinDizygoticSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Dizygotic Twin Gap"
      value={config.twinGapDizygotic ?? 32}
      unit="px"
      min={15}
      max={100}
      step={2}
      showReset={config.twinGapDizygotic !== undefined && config.twinGapDizygotic !== 32}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ twinGapDizygotic: undefined });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ twinGapDizygotic: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}

/** Space left between a couple's two partners. */
export function CoupleSpacingSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Couple Spacing"
      value={config.coupleSpacing ?? 96.8}
      unit="px"
      min={50}
      max={200}
      step={2}
      showReset={config.coupleSpacing !== undefined && config.coupleSpacing !== 96.8}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ coupleSpacing: undefined });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ coupleSpacing: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}

/** Horizontal space between unrelated nodes in a row. */
export function HorizontalSpacingSlider() {
  const { state, ops } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  return (
    <SpacingSlider
      label="Horizontal Node Spacing"
      value={config.hSpacing ?? 110}
      unit="px"
      min={60}
      max={220}
      step={2}
      showReset={config.hSpacing !== undefined && config.hSpacing !== 110}
      resetTitle="Reset to default"
      onReset={() => {
        updateConfig({ hSpacing: undefined });
        if (state.liveLayout) {
          setTimeout(() => ops.runAutoLayout(false, false, false, true), 50);
        }
      }}
      onChange={(val) => {
        updateConfig({ hSpacing: val });
        if (state.liveLayout) {
          ops.runAutoLayout(false, false, false, true);
        }
      }}
    />
  );
}
