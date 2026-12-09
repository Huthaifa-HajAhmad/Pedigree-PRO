import { beforeEach, describe, expect, it, vi } from "vitest";
import * as ancestry from "@/features/pedigree-editor/context/ancestry";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE, type PedigreeEditorState } from "@/features/pedigree-editor/context/types";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

vi.mock("@/features/pedigree-editor/context/ancestry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/pedigree-editor/context/ancestry")>();
  return { ...actual, getAncestors: vi.fn(actual.getAncestors) };
});

const base = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, type: PedigreeNode["type"], x: number, y: number): PedigreeNode => ({ ...base, id, type, x, y });

// Cousins marry: III:1 and III:2 share grandparents I:1 and I:2, so their couple becomes consanguinity.
function cousinCanvas(): CanvasData {
  const nodes = [
    person("I:1", "male", 100, 100), person("I:2", "female", 200, 100),
    person("II:1", "male", 50, 200), person("II:2", "female", 250, 200),
    person("III:1", "male", 100, 300), person("III:2", "female", 200, 300),
  ];
  const edges: PedigreeEdge[] = [
    { id: "e1", type: "couple", sourceId: "I:1", targetId: "I:2" },
    { id: "e2", type: "parent-child", sourceId: "I:1", targetId: "II:1" },
    { id: "e3", type: "parent-child", sourceId: "I:2", targetId: "II:1" },
    { id: "e4", type: "parent-child", sourceId: "I:1", targetId: "II:2" },
    { id: "e5", type: "parent-child", sourceId: "I:2", targetId: "II:2" },
    { id: "e6", type: "parent-child", sourceId: "II:1", targetId: "III:1" },
    { id: "e7", type: "parent-child", sourceId: "II:2", targetId: "III:2" },
    { id: "e8", type: "couple", sourceId: "III:1", targetId: "III:2" },
  ];
  return { nodes, edges, annotations: [] };
}

function loaded(): PedigreeEditorState {
  return pedigreeEditorReducer(INITIAL_STATE, { type: "SET_CANVAS", canvas: cousinCanvas() });
}

function movePerson(state: PedigreeEditorState, id: string, dx: number): PedigreeEditorState {
  return pedigreeEditorReducer(state, {
    type: "UPDATE_CANVAS",
    updater: (prev) => ({ ...prev, nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x: n.x + dx } : n)) }),
  });
}

describe("reducer updates for position-only changes", () => {
  const getAncestors = vi.mocked(ancestry.getAncestors);
  beforeEach(() => { getAncestors.mockClear(); });

  it("does not look up ancestors again when only a position changes", () => {
    const state = movePerson(loaded(), "I:1", 1);
    getAncestors.mockClear();

    movePerson(state, "I:1", 2);

    expect(getAncestors).not.toHaveBeenCalled();
  });

  it("keeps the same edge array when only a position changes", () => {
    const state = loaded();
    const moved = movePerson(state, "II:1", 5);
    expect(moved.canvas.edges).toBe(state.canvas.edges);
  });

  it("still marks the cousin couple as consanguinity after a position change", () => {
    const moved = movePerson(loaded(), "III:1", 5);
    const couple = moved.canvas.edges.find((e) => e.id === "e8");
    expect(couple?.type).toBe("consanguinity");
  });

  it("looks up ancestors again when an edge is added", () => {
    const state = loaded();
    getAncestors.mockClear();
    const added = pedigreeEditorReducer(state, {
      type: "UPDATE_CANVAS",
      updater: (prev) => ({ ...prev, edges: [...prev.edges, { id: "e9", type: "parent-child", sourceId: "III:1", targetId: "III:2" }] }),
    });
    expect(getAncestors).toHaveBeenCalled();
    expect(added.canvas.edges.length).toBe(state.canvas.edges.length + 1);
  });
});
