import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { alignNodes, distributeNodes } from "@/features/pedigree-editor/utils/alignment-math";

function person(id: string, x: number, y: number): PedigreeNode {
  return { id, x, y, type: "male", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
}

const unrelated = (nodes: PedigreeNode[]): CanvasData => ({ nodes, edges: [], annotations: [] });

describe("alignment math", () => {
  it("moves unrelated people to the average of their positions on the chosen axis", () => {
    const canvas = unrelated([person("a", 0, 100), person("b", 300, 160)]);
    const aligned = alignNodes(canvas, new Set(["a", "b"]), "y");
    expect(aligned.nodes.map((n) => n.y)).toEqual([130, 130]);
    expect(aligned.nodes.map((n) => n.x)).toEqual([0, 300]);
  });

  it("spaces three unrelated people evenly, keeping the outer two in place", () => {
    const canvas = unrelated([person("a", 0, 0), person("b", 200, 0), person("c", 500, 0)]);
    const spaced = distributeNodes(canvas, new Set(["a", "b", "c"]), "x");
    expect(spaced.nodes.map((n) => n.x)).toEqual([0, 250, 500]);
  });

  it("keeps two people where they are when there is nothing in between to space", () => {
    const canvas = unrelated([person("a", 0, 0), person("b", 500, 0)]);
    expect(distributeNodes(canvas, new Set(["a", "b"]), "x").nodes.map((n) => n.x)).toEqual([0, 500]);
  });
});
