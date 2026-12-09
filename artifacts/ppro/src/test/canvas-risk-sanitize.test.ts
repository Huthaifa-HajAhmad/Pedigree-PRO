import { describe, expect, it } from "vitest";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";
import { sanitizeCanvasData } from "../../../../lib/browser-backend/src/commands/canvas-sanitize";

// The risk settings are checked in two places: the browser import cleaner and the loader used by both builds.
// Both must keep the same values and drop the same bad ones, so this test runs each canvas through both.
function bothBuilds(settings: unknown) {
  const canvas = { nodes: [], edges: [], annotations: [], settings };
  return {
    browserImport: sanitizeCanvasData(canvas).settings,
    loadedCanvas: parseCanvas(JSON.stringify(canvas)).settings,
  };
}

describe("risk settings survive import and loading in both builds", () => {
  it("keeps a valid carrier frequency and penetrance", () => {
    const { browserImport, loadedCanvas } = bothBuilds({ risk: { carrierFrequency: 0.02, penetrance: 0.8 } });
    expect(browserImport?.risk).toEqual({ carrierFrequency: 0.02, penetrance: 0.8 });
    expect(loadedCanvas?.risk).toEqual({ carrierFrequency: 0.02, penetrance: 0.8 });
  });

  it("drops a value outside its range and keeps the other", () => {
    const { browserImport, loadedCanvas } = bothBuilds({ risk: { carrierFrequency: 2, penetrance: 0.5 } });
    expect(browserImport?.risk).toEqual({ penetrance: 0.5 });
    expect(loadedCanvas?.risk).toEqual({ penetrance: 0.5 });
  });

  it("drops a value of the wrong type, and zero, which is not a valid frequency or penetrance", () => {
    const { browserImport, loadedCanvas } = bothBuilds({ risk: { carrierFrequency: "1 in 50", penetrance: 0 } });
    expect(browserImport && "risk" in browserImport).toBe(false);
    expect(loadedCanvas && "risk" in loadedCanvas).toBe(false);
  });

  it("gives no risk key for a canvas that never had one, so its saved text does not change", () => {
    const { browserImport, loadedCanvas } = bothBuilds({ config: { nodeSize: 40 } });
    expect(browserImport && "risk" in browserImport).toBe(false);
    expect(loadedCanvas && "risk" in loadedCanvas).toBe(false);
  });
});

describe("risk settings sit beside the theme and layout settings", () => {
  it("keeps the other settings when the risk block is present", () => {
    const { browserImport, loadedCanvas } = bothBuilds({ config: { nodeSize: 40 }, risk: { penetrance: 0.5 } });
    expect(browserImport?.config).toEqual({ nodeSize: 40 });
    expect(loadedCanvas?.config?.nodeSize).toBe(40);
  });
});
