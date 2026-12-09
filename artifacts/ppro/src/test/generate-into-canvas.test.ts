import { describe, expect, it, vi } from "vitest";
import { generateIntoCanvas } from "@/features/pedigree-editor/toolbar/groups/wizard/generate-into-canvas";
import type { PedigreeWizardConfig } from "@/features/pedigree-editor/toolbar/groups/wizard/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/canvas/config";

const config: PedigreeWizardConfig = {
  generations: 2,
  includePaternal: false,
  paternalUncles: 0,
  paternalAunts: 0,
  includeMaternal: false,
  maternalUncles: 0,
  maternalAunts: 0,
  probandSex: "male",
  probandAffected: true,
  brothers: 0,
  sisters: 0,
  hasPartner: false,
  partnerSex: "female",
  sons: 0,
  daughters: 0,
  affectedFather: false,
  affectedMother: false,
  affectedPaternalGF: false,
  affectedPaternalGM: false,
  affectedMaternalGF: false,
  affectedMaternalGM: false,
  affectedBrothersCount: 0,
  affectedSistersCount: 0,
  affectedPaternalUnclesCount: 0,
  affectedPaternalAuntsCount: 0,
  affectedMaternalUnclesCount: 0,
  affectedMaternalAuntsCount: 0,
  affectedSonsCount: 0,
  affectedDaughtersCount: 0,
};

function setup() {
  return {
    updateCanvas: vi.fn(),
    openConfirm: vi.fn(),
    onClose: vi.fn(),
  };
}

describe("generateIntoCanvas", () => {
  it("asks before a replace on a non-empty canvas, and writes only after the user confirms", () => {
    const { updateCanvas, openConfirm, onClose } = setup();
    generateIntoCanvas({
      config, mode: "replace", canvasHasNodes: true, canvasConfig: DEFAULT_CANVAS_CONFIG,
      updateCanvas, openConfirm, onClose,
    });

    expect(openConfirm).toHaveBeenCalledTimes(1);
    expect(openConfirm.mock.calls[0]?.[0]).toBe("Clear Canvas & Build");
    expect(updateCanvas).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    const confirm = openConfirm.mock.calls[0]?.[2] as () => void;
    confirm();
    expect(updateCanvas).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("writes straight to an empty canvas, with ids from the current time", () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);
    const { updateCanvas, openConfirm, onClose } = setup();
    generateIntoCanvas({
      config, mode: "replace", canvasHasNodes: false, canvasConfig: DEFAULT_CANVAS_CONFIG,
      updateCanvas, openConfirm, onClose,
    });

    expect(openConfirm).not.toHaveBeenCalled();
    expect(updateCanvas).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    const updater = updateCanvas.mock.calls[0]?.[0] as (prev: unknown) => { nodes: Array<{ id: string }> };
    const result = updater({ nodes: [], edges: [], annotations: [] });
    expect(result.nodes.length).toBeGreaterThan(0);
    expect(result.nodes.every((n) => n.id.startsWith("w1700000000000_"))).toBe(true);
    vi.restoreAllMocks();
  });
});
