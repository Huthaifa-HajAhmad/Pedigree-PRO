import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CanvasData, PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { pasteClipboardOnto, pasteOffset, type NodeClipboardData } from "@/features/pedigree-editor/utils/clipboard-paste";

// Golden test: pins where pasted people land and which links and notes come with them. Time and random ids are fixed.

const node = (id: string, x: number, y: number): PedigreeNode =>
  ({ id, type: "male", x, y, affected: false, carrier: false, label: "", age: "" }) as PedigreeNode;

const CLIP: NodeClipboardData = {
  nodes: [node("a", 100, 100), node("b", 220, 100), node("c", 340, 220)],
  edges: [
    { id: "e1", type: "couple", sourceId: "a", targetId: "b" },
    { id: "e2", type: "parent-child", sourceId: "b", targetId: "c" },
    { id: "e3", type: "parent-child", sourceId: "a", targetId: "outside" },
  ] as PedigreeEdge[],
  annotations: [
    { id: "t1", nodeId: "a", text: "free", x: 5, y: 7 },
    { id: "t2", nodeId: "b", text: "no offset" },
    { id: "t3", nodeId: "outside", text: "dropped" },
  ] as PedigreeAnnotation[],
  expiresAt: 0,
};

const TARGET: CanvasData = { nodes: [node("z", 0, 0)], edges: [], annotations: [{ id: "old", nodeId: "z", text: "kept" }] as PedigreeAnnotation[] };

describe("clipboard paste: golden placement", () => {
  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(2_000_000);
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });
  afterEach(() => vi.restoreAllMocks());

  it("pins the offset for each mouse position", () => {
    const offsets = {
      "no mouse position": pasteOffset(CLIP.nodes, null),
      "mouse on the centre": pasteOffset(CLIP.nodes, { x: 220, y: 140 }),
      "mouse far away": pasteOffset(CLIP.nodes, { x: 900, y: -50 }),
    };
    expect(JSON.stringify(offsets, null, 1)).toMatchFileSnapshot("./fixtures/paste-offset-golden.json");
  });

  it("pins the pasted canvas", () => {
    const pasted = pasteClipboardOnto(TARGET, CLIP, 30, -20);
    expect(JSON.stringify(pasted, null, 1)).toMatchFileSnapshot("./fixtures/clipboard-paste-golden.json");
  });
});
