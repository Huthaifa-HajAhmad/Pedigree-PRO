import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "../features/pedigree-editor/canvas/types";
import { NEW_PERSON_DEFAULTS } from "../features/pedigree-editor/utils/new-person";
import { pasteOffset, pasteClipboardOnto } from "../features/pedigree-editor/utils/clipboard-paste";

const person = (id: string, x: number, y: number): PedigreeNode =>
  ({ ...NEW_PERSON_DEFAULTS, id, type: "male", x, y });

const emptyCanvas: CanvasData = { nodes: [], edges: [], annotations: [] };

describe("pasteOffset", () => {
  it("moves the centre of the copied nodes onto the mouse position", () => {
    const nodes = [person("a", 0, 0), person("b", 100, 40)];
    expect(pasteOffset(nodes, { x: 300, y: 200 })).toEqual({ dx: 250, dy: 180 });
  });

  it("offsets by 40 units when the mouse position is unknown", () => {
    expect(pasteOffset([person("a", 0, 0)], null)).toEqual({ dx: 40, dy: 40 });
  });
});

describe("pasteClipboardOnto", () => {
  it("adds copies with new ids, re-links edges between copied nodes and drops edges to nodes not copied", () => {
    const clip = {
      nodes: [person("a", 0, 0), person("b", 100, 0)],
      edges: [
        { id: "e1", type: "couple" as const, sourceId: "a", targetId: "b" },
        { id: "e2", type: "parent-child" as const, sourceId: "a", targetId: "outside" },
      ],
      expiresAt: 0,
    };
    const { canvas, newIds } = pasteClipboardOnto(emptyCanvas, clip, 10, 5);

    expect(newIds).toHaveLength(2);
    expect(canvas.nodes.map(n => n.id)).toEqual(newIds);
    expect(canvas.nodes.map(n => [n.x, n.y])).toEqual([[10, 5], [110, 5]]);
    expect(canvas.edges).toHaveLength(1);
    expect(canvas.edges[0]).toMatchObject({ type: "couple", sourceId: newIds[0], targetId: newIds[1] });
  });
});
