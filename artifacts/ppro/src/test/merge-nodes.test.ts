import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { validateNodeMerge, mergeNodes } from "@/features/pedigree-editor/utils/merge-nodes";

function mkNode(id: string, type: PedigreeNode["type"], opts: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 100,
    y: 120,
    isPlaceholder: false,
    ...opts,
  };
}

describe("Same person atomic node merge (Task 8.2)", () => {
  it("rejects ancestor/descendant merges, >2 biological parents, and placeholder merges", () => {
    const lineageCanvas: CanvasData = {
      nodes: [
        mkNode("gp", "male", { x: 100, y: 0 }),
        mkNode("p", "male", { x: 100, y: 120 }),
        mkNode("c", "female", { x: 100, y: 240 }),
        mkNode("ph", "female", { x: 200, y: 0, isPlaceholder: true }),
      ],
      edges: [
        { id: "e1", type: "parent-child", sourceId: "gp", targetId: "p" },
        { id: "e2", type: "parent-child", sourceId: "p", targetId: "c" },
      ],
      annotations: [],
    };

    expect(validateNodeMerge(lineageCanvas, "gp", "c").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "c", "gp").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "ph", "gp").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "gp", "gp").valid).toBe(false);

    // Merging two nodes that together give a child 3 distinct parents
    const threeParentsCanvas: CanvasData = {
      nodes: [
        mkNode("f1", "male", { x: 100, y: 0 }),
        mkNode("m1", "female", { x: 200, y: 0 }),
        mkNode("f2", "male", { x: 300, y: 0 }),
        mkNode("m2", "female", { x: 400, y: 0 }),
        mkNode("a", "female", { x: 150, y: 120 }),
        mkNode("b", "female", { x: 350, y: 120 }),
      ],
      edges: [
        { id: "p1", type: "parent-child", sourceId: "f1", targetId: "a" },
        { id: "p2", type: "parent-child", sourceId: "m1", targetId: "a" },
        { id: "p3", type: "parent-child", sourceId: "f2", targetId: "b" },
        { id: "p4", type: "parent-child", sourceId: "m2", targetId: "b" },
      ],
      annotations: [],
    };
    expect(validateNodeMerge(threeParentsCanvas, "b", "a").valid).toBe(false);
  });

  it("rewrites edges/annotations, unions features & flags, deduplicates edges, and reverts in one UNDO", () => {
    const canvas: CanvasData = {
      nodes: [
        mkNode("gf", "male", { x: 100, y: 0 }),
        mkNode("gm", "female", { x: 200, y: 0 }),
        mkNode("dup", "male", {
          x: 400,
          y: 120,
          label: "Cousin Joe",
          age: "35",
          affected: true,
          features: [
            { id: "f1", text: "Hearing loss", hpoId: "HP:0000407" },
            { id: "f2", text: "Ataxia" },
          ],
        }),
        mkNode("target", "male", {
          x: 150,
          y: 120,
          carrier: true,
          notes: "Confirmed variant",
          features: [{ id: "f3", text: "Sensorineural hearing impairment", hpoId: "HP:0000407" }],
        }),
        mkNode("spouse", "female", { x: 500, y: 120 }),
        mkNode("child", "female", { x: 450, y: 240 }),
      ],
      edges: [
        { id: "e_gp", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "e_t1", type: "parent-child", sourceId: "gf", targetId: "target" },
        { id: "e_t2", type: "parent-child", sourceId: "gm", targetId: "target" },
        { id: "e_c1", type: "couple", sourceId: "dup", targetId: "spouse" },
        { id: "e_ch1", type: "parent-child", sourceId: "dup", targetId: "child" },
        { id: "e_ch2", type: "parent-child", sourceId: "spouse", targetId: "child" },
      ],
      annotations: [
        { id: "ann1", nodeId: "dup", text: "Index branch", color: "#000", fontSize: 12, position: "below" },
      ],
    };

    expect(validateNodeMerge(canvas, "dup", "target").valid).toBe(true);

    const state0 = { ...INITIAL_STATE, canvas };
    const state1 = pedigreeEditorReducer(state0, {
      type: "UPDATE_CANVAS",
      updater: (prev) => mergeNodes(prev, "dup", "target"),
    });

    const merged = state1.canvas;
    expect(merged.nodes.some((n) => n.id === "dup")).toBe(false);
    const survivor = merged.nodes.find((n) => n.id === "target")!;
    expect(survivor.label).toBe("Cousin Joe");
    expect(survivor.age).toBe("35");
    expect(survivor.notes).toBe("Confirmed variant");
    expect(survivor.affected).toBe(true);
    expect(survivor.carrier).toBe(true);
    expect(survivor.features).toHaveLength(2); // HP:0000407 deduplicated + Ataxia
    expect(merged.annotations[0]?.nodeId).toBe("target");
    expect(merged.edges.some((e) => e.sourceId === "target" && e.targetId === "child")).toBe(true);
    expect(merged.edges.some((e) => e.sourceId === "dup" || e.targetId === "dup")).toBe(false);

    // Zero overlaps after resolveAndRecenter
    const row120 = merged.nodes.filter((n) => Math.abs(n.y - 120) < 10).sort((a, b) => a.x - b.x);
    for (let i = 1; i < row120.length; i++) {
      expect(row120[i]!.x - row120[i - 1]!.x).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
    }

    // Single UNDO reverts completely
    const reverted = pedigreeEditorReducer(state1, { type: "UNDO" });
    expect(reverted.canvas).toEqual(canvas);
  });
});
