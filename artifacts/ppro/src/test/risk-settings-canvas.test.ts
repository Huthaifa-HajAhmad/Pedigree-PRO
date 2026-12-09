import { describe, expect, it } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { withRiskSettings } from "@/lib/risk-settings-canvas";

// The risk settings live in the canvas, so a change to them alters the saved canvas. When nothing is set, the
// `risk` key must be absent, so pedigrees that never used the settings keep the same canvas text and hash.
describe("withRiskSettings", () => {
  it("writes the values under risk and keeps the other settings", () => {
    const canvasSettings: NonNullable<CanvasData["settings"]> = { config: { nodeSize: 40 } };
    const settings = withRiskSettings(canvasSettings, { carrierFrequency: 0.02, penetrance: 0.8 });
    expect(settings).toEqual({ config: { nodeSize: 40 }, risk: { carrierFrequency: 0.02, penetrance: 0.8 } });
  });

  it("removes the risk key when both values are cleared, and keeps the other settings", () => {
    const settings = withRiskSettings({ config: { nodeSize: 40 }, risk: { penetrance: 0.5 } }, {});
    expect(settings).toEqual({ config: { nodeSize: 40 } });
    expect("risk" in (settings ?? {})).toBe(false);
  });

  it("returns nothing when no settings are left, so the canvas gets no settings key at all", () => {
    expect(withRiskSettings(undefined, {})).toBeUndefined();
    expect(withRiskSettings({ risk: { carrierFrequency: 0.1 } }, {})).toBeUndefined();
  });
});
