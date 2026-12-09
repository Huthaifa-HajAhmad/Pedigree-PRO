import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "../features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "../features/pedigree-editor/canvas/config";
import { NEW_PERSON_DEFAULTS } from "../features/pedigree-editor/utils/new-person";
import { addRelativeNode } from "../features/pedigree-editor/utils/relative-placement";
import { addSiblingsToFamily } from "../features/pedigree-editor/utils/sibling-placement";
import { partnerInsertion } from "../features/pedigree-editor/utils/partner-slot";

describe("partnerInsertion", () => {
  it("puts a male partner one gap to the right of him", () => {
    expect(partnerInsertion(canvasOf([person("m", "male", 50, 0)]), person("m", "male", 50, 0), 100)).toEqual({ insertX: 150, gap: 100 });
  });

  it("starts a female partner at her own x position", () => {
    expect(partnerInsertion(canvasOf([person("f", "female", 50, 0)]), person("f", "female", 50, 0), 100)).toEqual({ insertX: 50, gap: 100 });
  });
});

const person = (id: string, type: PedigreeNode["type"], x: number, y: number, extra: Partial<PedigreeNode> = {}): PedigreeNode =>
  ({ ...NEW_PERSON_DEFAULTS, id, type, x, y, ...extra });

const canvasOf = (nodes: PedigreeNode[], edges: CanvasData["edges"] = []): CanvasData => ({ nodes, edges, annotations: [] });

describe("addRelativeNode: partner", () => {
  it("places a new partner to the right of a male and links them as a couple", () => {
    const p = canvasOf([person("m", "male", 0, 120)]);
    const result = addRelativeNode(p, "partner", "m", "new1", 1000, DEFAULT_CANVAS_CONFIG);

    if (!("nodes" in result)) throw new Error("expected a placed partner");
    const partner = result.nodes.find(n => n.id === "new1");
    expect(partner?.type).toBe("female");
    expect(partner!.x).toBeGreaterThan(0);
    expect(result.edges).toContainEqual(expect.objectContaining({ type: "couple", sourceId: "m", targetId: "new1" }));
  });

  it("refuses to push past a pinned person on the side where the partner goes", () => {
    const p = canvasOf([person("m", "male", 0, 120), person("pin", "female", 60, 120, { pinned: true })]);
    const result = addRelativeNode(p, "partner", "m", "new1", 1000, DEFAULT_CANVAS_CONFIG);

    expect(result).toMatchObject({ ok: false, reason: "pinned_conflict", nodeIds: ["pin"] });
  });
});

describe("addSiblingsToFamily", () => {
  it("places a new sibling between two existing children, in the order given", () => {
    const nodes = [
      person("f", "male", 100, 0),
      person("m", "female", 300, 0),
      person("c1", "male", 100, 120),
      person("c2", "female", 300, 120),
    ];
    const edges = [
      { id: "couple", type: "couple" as const, sourceId: "f", targetId: "m" },
      { id: "a", type: "parent-child" as const, sourceId: "f", targetId: "c1" },
      { id: "b", type: "parent-child" as const, sourceId: "m", targetId: "c1" },
      { id: "c", type: "parent-child" as const, sourceId: "f", targetId: "c2" },
      { id: "d", type: "parent-child" as const, sourceId: "m", targetId: "c2" },
    ];
    const siblings = [
      { id: "c1", type: "male" as const, dob: "", isSource: true },
      { id: "s1", type: "female" as const, dob: "" },
    ];
    const result = addSiblingsToFamily(canvasOf(nodes, edges), "c1", siblings, DEFAULT_CANVAS_CONFIG);

    if (!("nodes" in result)) throw new Error("expected siblings to be placed");
    const x = (id: string) => result.nodes.find(n => n.id === id)!.x;
    expect(x("s1")).toBeGreaterThan(x("c1"));
    expect(x("s1")).toBeLessThan(x("c2"));
  });
});
