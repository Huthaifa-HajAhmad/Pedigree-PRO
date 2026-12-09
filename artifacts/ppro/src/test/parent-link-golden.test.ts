import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/canvas/config";
import { linkParentChild } from "@/features/pedigree-editor/utils/parent-link";

// Golden test: pins how a child is linked to a parent, with and without an existing partner. Time and random ids are
// fixed so the output is exact.

const node = (id: string, type: "male" | "female", x: number, y: number, extra: Partial<PedigreeNode> = {}): PedigreeNode =>
  ({ id, type, x, y, affected: false, carrier: false, label: "", age: "", ...extra }) as PedigreeNode;
const link = (type: string, sourceId: string, targetId: string): PedigreeEdge =>
  ({ id: `${sourceId}-${targetId}`, type, sourceId, targetId }) as PedigreeEdge;

const PARENT_WITH_PARTNER: CanvasData = {
  nodes: [node("dad", "male", 120, 120), node("mum", "female", 240, 120), node("kid", "male", 180, 240)],
  edges: [link("couple", "dad", "mum")], annotations: [],
};
const PARENT_ALONE: CanvasData = {
  nodes: [node("dad", "male", 120, 120), node("sib", "female", 240, 120), node("kid", "male", 180, 240)],
  edges: [], annotations: [],
};
const PINNED_NEXT_DOOR: CanvasData = {
  nodes: [node("dad", "male", 120, 120), node("blocker", "female", 200, 120, { pinned: true }), node("kid", "male", 180, 240)],
  edges: [], annotations: [],
};

const CASES: Record<string, CanvasData> = {
  "unknown parent": PARENT_WITH_PARTNER,
  "parent with a partner": PARENT_WITH_PARTNER,
  "parent without a partner gets a new partner": PARENT_ALONE,
  "pinned person blocks the new partner": PINNED_NEXT_DOOR,
};

describe("linkParentChild: golden links", () => {
  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    vi.spyOn(Math, "random").mockReturnValue(0.123456);
  });
  afterEach(() => vi.restoreAllMocks());

  it("pins the canvas returned for each parent and child pairing", () => {
    const results: Record<string, unknown> = {};
    for (const [name, canvas] of Object.entries(CASES)) {
      const parentId = name === "unknown parent" ? "missing" : canvas.nodes[0]!.id;
      results[name] = linkParentChild(canvas, parentId, "kid", DEFAULT_CANVAS_CONFIG);
    }
    expect(JSON.stringify(results, null, 1)).toMatchFileSnapshot("./fixtures/parent-link-golden.json");
  });
});
