import { describe, expect, it } from "vitest";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { addInterviewSiblingsBatch } from "@/features/pedigree-editor/interview-studio/interview-batch-mutations";
import { addInterviewSibling } from "@/features/pedigree-editor/utils/interview-mutations";
import { evenOutSiblingSpacing } from "@/lib/layout-engine";

const person = (id: string, type: PedigreeNode["type"], x: number, gen: number): PedigreeNode => ({
  id,
  type,
  x,
  y: GEN_GRID * (gen + 1),
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
  isPlaceholder: false,
});
const couple = (a: string, b: string): PedigreeEdge => ({
  id: `c_${a}_${b}`,
  type: "couple",
  sourceId: a,
  targetId: b,
});
const child = (parent: string, kid: string): PedigreeEdge => ({
  id: `pc_${parent}_${kid}`,
  type: "parent-child",
  sourceId: parent,
  targetId: kid,
});

/**
 * Grandparents with a married daughter (one child) and a married son (three
 * children), packed as tightly as their children allow (no free space), matching
 * the family where adding a sister to the son stretched the sibship.
 */
function seedFamily(): CanvasData {
  const G = NODE_GAP;
  const nodes = [
    person("gf", "male", 200 + G, 0),
    person("gm", "female", 200 + 2 * G, 0),
    person("sonInLaw", "male", 200, 1),
    person("dau", "female", 200 + G, 1),
    person("son", "male", 200 + 2 * G, 1),
    person("sonWife", "female", 200 + 3 * G, 1),
    person("c1", "unknown", 200 + G / 2, 2),
    person("g1", "unknown", 200 + 1.5 * G, 2),
    person("g2", "female", 200 + 2.5 * G, 2),
    person("g3", "male", 200 + 3.5 * G, 2),
  ];
  const edges = [
    couple("gf", "gm"),
    ...["dau", "son"].flatMap((k) => [child("gf", k), child("gm", k)]),
    couple("sonInLaw", "dau"),
    child("sonInLaw", "c1"),
    child("dau", "c1"),
    couple("son", "sonWife"),
    ...["g1", "g2", "g3"].flatMap((k) => [child("son", k), child("sonWife", k)]),
  ];
  return { nodes, edges, annotations: [] } as unknown as CanvasData;
}

const x = (c: CanvasData, id: string) => c.nodes.find((n) => n.id === id)!.x;
const rowGaps = (c: CanvasData, gen: number) => {
  const xs = c.nodes
    .filter((n) => n.y === GEN_GRID * (gen + 1))
    .map((n) => n.x)
    .sort((a, b) => a - b);
  return xs.slice(1).map((v, i) => v - xs[i]!);
};

describe("Sibling spacing stays compact when a sibling has a family", () => {
  it("adds a sister next to a married brother without leaving an empty slot", () => {
    const { canvas, createdId } = addInterviewSibling(seedFamily(), "son", "female");
    const G = NODE_GAP;

    // Exactly one slot past the brother's wife, and the daughter-son spacing is untouched.
    expect(x(canvas, createdId) - x(canvas, "sonWife")).toBeCloseTo(G, 0);
    expect(x(canvas, "son") - x(canvas, "dau")).toBeCloseTo(G, 0);
    // The sibship grows by exactly the two slots the new sister and the wife need.
    expect(x(canvas, createdId) - x(canvas, "dau")).toBeCloseTo(3 * G, 0);
  });

  it("keeps the brother's children evenly packed instead of splitting them", () => {
    const { canvas } = addInterviewSibling(seedFamily(), "son", "female");
    const kids = ["g1", "g2", "g3"].map((id) => x(canvas, id)).sort((a, b) => a - b);
    expect(kids[1]! - kids[0]!).toBeCloseTo(NODE_GAP, 0);
    expect(kids[2]! - kids[1]!).toBeCloseTo(NODE_GAP, 0);
  });

  it("batch-adding sisters packs them beside the brother's family too", () => {
    const { canvas, createdIds } = addInterviewSiblingsBatch(seedFamily(), "son", "female", 2);
    const sisters = createdIds.map((id) => x(canvas, id)).sort((a, b) => a - b);
    expect(sisters[0]! - x(canvas, "sonWife")).toBeCloseTo(NODE_GAP, 0);
    expect(sisters[1]! - sisters[0]!).toBeCloseTo(NODE_GAP, 0);
    for (const gap of rowGaps(canvas, 1)) expect(gap).toBeLessThanOrEqual(NODE_GAP * 1.05);
  });
});

describe("evenOutSiblingSpacing shares free space instead of copying the widest gap", () => {
  it("gives equal free space either side of a married inner sibling", () => {
    const G = NODE_GAP;
    const nodes = [
      person("f", "male", 100, 0),
      person("m", "female", 100 + G, 0),
      person("a", "female", 0, 1),
      person("b", "male", G, 1),
      person("bWife", "female", 2 * G, 1),
      person("c", "female", 4 * G, 1),
    ];
    const edges = [
      couple("f", "m"),
      couple("b", "bWife"),
      ...["a", "b", "c"].flatMap((k) => [child("f", k), child("m", k)]),
    ];

    const result = evenOutSiblingSpacing(nodes, edges);
    const pos = (id: string) => result.find((n) => n.id === id)!.x;

    expect(pos("a")).toBe(0);
    expect(pos("c")).toBe(4 * G);
    expect(pos("bWife") - pos("b")).toBeCloseTo(G, 5);
    // Free space between a | (b + wife) | c is split equally.
    expect(pos("b") - pos("a")).toBeCloseTo(pos("c") - pos("bWife"), 5);
  });

  it("leaves a family alone when a married-in partner with their own parents would be left behind", () => {
    const G = NODE_GAP;
    const nodes = [
      person("f", "male", 100, 0),
      person("m", "female", 100 + G, 0),
      person("pf", "male", 2.5 * G, 0),
      person("pm", "female", 3.5 * G, 0),
      person("a", "female", 0, 1),
      person("b", "male", G, 1),
      person("bWife", "female", 2 * G, 1),
      person("c", "female", 4 * G, 1),
    ];
    const edges = [
      couple("f", "m"),
      couple("pf", "pm"),
      couple("b", "bWife"),
      child("pf", "bWife"),
      child("pm", "bWife"),
      ...["a", "b", "c"].flatMap((k) => [child("f", k), child("m", k)]),
    ];
    const result = evenOutSiblingSpacing(nodes, edges);
    const pos = (id: string) => result.find((n) => n.id === id)!.x;
    // bWife is anchored to her own parents, so b must not be pulled away from her.
    expect(pos("b")).toBe(G);
    expect(pos("bWife")).toBe(2 * G);
  });

  it("still spaces unmarried siblings uniformly", () => {
    const nodes = [
      person("f", "male", 100, 0),
      person("m", "female", 200, 0),
      person("a", "male", 0, 1),
      person("b", "female", 50, 1),
      person("c", "male", 600, 1),
    ];
    const edges = [couple("f", "m"), ...["a", "b", "c"].flatMap((k) => [child("f", k), child("m", k)])];
    const result = evenOutSiblingSpacing(nodes, edges);
    expect(result.find((n) => n.id === "b")!.x).toBeCloseTo(300, 5);
  });
});
