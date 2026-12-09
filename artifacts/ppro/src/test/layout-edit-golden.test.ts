import { describe, expect, it } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/canvas/config";
import { resolveEditLayoutConfig } from "@/features/pedigree-editor/utils/layout-edit";

// Golden test: pins the spacing and bounds used after an edit, with the canvas's own settings and the app defaults.

const canvasWith = (config?: Record<string, unknown>): CanvasData =>
  ({ nodes: [], edges: [], annotations: [], settings: config ? { config } : undefined }) as CanvasData;

const CASES: Record<string, CanvasData> = {
  "no saved settings": canvasWith(),
  "saved settings without config": { nodes: [], edges: [], annotations: [], settings: {} } as CanvasData,
  "saved spacing overrides": canvasWith({ nodeGap: 150, genGrid: 130, twinGapMono: 60, twinGapDizygotic: 90, coupleSpacing: 75 }),
  "font sizes above 12 widen spacing": canvasWith({ annFontSize: 20, genotypeFontSize: 16 }),
  "font size only in defaults": canvasWith({ nodeGap: 100 }),
  "saved document bounds": canvasWith({ documentBounds: { maxX: 2000, maxY: 1500 } }),
  "null saved values fall back": canvasWith({ nodeGap: null, annFontSize: null }),
};

describe("resolveEditLayoutConfig: golden spacing", () => {
  it("pins the resolved layout config for each canvas", () => {
    const resolved = Object.fromEntries(Object.entries(CASES).map(([name, canvas]) => [
      name,
      resolveEditLayoutConfig(canvas, { ...DEFAULT_CANVAS_CONFIG, documentBounds: { maxX: 900, maxY: 700 } }),
    ]));
    expect(JSON.stringify(resolved, null, 1)).toMatchFileSnapshot("./fixtures/layout-edit-golden.json");
  });
});
