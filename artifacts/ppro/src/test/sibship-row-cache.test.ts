import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeSibshipGroupTrackAndMax } from "@/features/pedigree-editor/canvas/sibship-group-track";
import * as sibshipTracks from "@/features/pedigree-editor/canvas/sibship-tracks";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

vi.mock("@/features/pedigree-editor/canvas/sibship-tracks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/pedigree-editor/canvas/sibship-tracks")>();
  return { ...actual, assignSibshipTracks: vi.fn(actual.assignSibshipTracks) };
});

const base = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
function person(id: string, x: number, y: number): PedigreeNode {
  return { ...base, id, type: "female", x, y };
}
function parentChild(id: string, sourceId: string, targetId: string): PedigreeEdge {
  return { id, type: "parent-child", sourceId, targetId };
}

// Row 0 has two couples (a1+a2 and b1+b2). Their children sit on row 1 as two families.
// Row 2 has one couple (d1+d2) whose child is alone on its row.
function threeRows(): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const nodes = [
    person("a1", 100, 100), person("a2", 200, 100), person("b1", 400, 100), person("b2", 500, 100),
    person("ca", 150, 220), person("cb", 450, 220),
    person("d1", 100, 340), person("d2", 200, 340), person("cd", 150, 460),
  ];
  const edges: PedigreeEdge[] = [
    { id: "couple-a", type: "couple", sourceId: "a1", targetId: "a2" },
    { id: "couple-b", type: "couple", sourceId: "b1", targetId: "b2" },
    { id: "couple-d", type: "couple", sourceId: "d1", targetId: "d2" },
    parentChild("a1-ca", "a1", "ca"), parentChild("a2-ca", "a2", "ca"),
    parentChild("b1-cb", "b1", "cb"), parentChild("b2-cb", "b2", "cb"),
    parentChild("d1-cd", "d1", "cd"), parentChild("d2-cd", "d2", "cd"),
  ];
  return { nodes, edges };
}

function moveNode(nodes: PedigreeNode[], id: string, dx: number): PedigreeNode[] {
  return nodes.map((n) => (n.id === id ? { ...n, x: n.x + dx } : n));
}

describe("sibship row tracks across a drag", () => {
  const assign = vi.mocked(sibshipTracks.assignSibshipTracks);
  beforeEach(() => { assign.mockClear(); });

  it("reuses a row's track assignment when a person on another row moves", () => {
    const { nodes, edges } = threeRows();
    const first = computeSibshipGroupTrackAndMax(["a1", "a2"], ["ca"], edges, nodes);
    assign.mockClear();

    const second = computeSibshipGroupTrackAndMax(["a1", "a2"], ["ca"], edges, moveNode(nodes, "d1", 30));

    expect(second).toEqual(first);
    expect(assign).not.toHaveBeenCalled();
  });

  it("recomputes the row when a parent of one of its families moves", () => {
    const { nodes, edges } = threeRows();
    computeSibshipGroupTrackAndMax(["a1", "a2"], ["ca"], edges, nodes);
    assign.mockClear();

    computeSibshipGroupTrackAndMax(["a1", "a2"], ["ca"], edges, moveNode(nodes, "b1", 30));

    expect(assign).toHaveBeenCalled();
  });
});
