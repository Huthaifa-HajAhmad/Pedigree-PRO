import { expect, it } from "vitest";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";

it("restores a saved layout configuration without overriding missing defaults", () => {
  const config = parseCanvas(JSON.stringify({ nodes: [], settings: { config: {
    twinGapMono: 20, twinGapDizygotic: 30, coupleSpacing: 112, genGrid: 150,
    autoFitLayout: false, documentBounds: { maxX: 1800, maxY: 1600, minX: 50 },
    annFontSize: "large", gridStyle: "unknown",
  } } })).settings?.config;

  expect(config).toStrictEqual({
    twinGapMono: 20, twinGapDizygotic: 30, coupleSpacing: 112, genGrid: 150,
    autoFitLayout: false, documentBounds: { maxX: 1800, maxY: 1600 },
  });
});
