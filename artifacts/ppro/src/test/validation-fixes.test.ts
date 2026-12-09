import { describe, it, expect } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { ValidationIssue } from "@/lib/validate-types";
import { fixUpdaterFor } from "@/features/pedigree-editor/panels/validation/validation-fixes";

const canvas = {
  nodes: [
    { id: "a", type: "male" },
    { id: "b", type: "female" },
    { id: "c", type: "female" },
  ],
  edges: [
    { id: "e1", type: "parent-child", sourceId: "a", targetId: "b" },
    { id: "e2", type: "couple", sourceId: "a", targetId: "c" },
    { id: "e3", type: "couple", sourceId: "a", targetId: "c" },
  ],
  annotations: [{ id: "n1", nodeId: "a" }],
} as unknown as CanvasData;

function issue(partial: Partial<ValidationIssue> & Pick<ValidationIssue, "type">): ValidationIssue {
  return { severity: "error", message: "", nodeIds: [], edgeIds: [], ...partial } as ValidationIssue;
}

describe("fixUpdaterFor", () => {
  it("returns null for an issue type that has no one-click fix", () => {
    expect(fixUpdaterFor(issue({ type: "unknown_type" as ValidationIssue["type"] }))).toBeNull();
  });

  it("removes only the duplicate edge that is listed first", () => {
    const updater = fixUpdaterFor(issue({ type: "duplicate_edge", edgeIds: ["e3"] }));
    const result = updater!(canvas);
    expect(result.edges.map((e) => e.id)).toEqual(["e1", "e2"]);
  });

  it("flips the sex of the partner in a same-sex couple", () => {
    const updater = fixUpdaterFor(issue({ type: "same_sex_couple", nodeIds: ["a", "b"] }));
    const result = updater!(canvas);
    expect(result.nodes.find((n) => n.id === "b")?.type).toBe("male");
    expect(result.nodes.find((n) => n.id === "a")?.type).toBe("male");
  });

  it("sets the first listed node to male for an invalid parent sex", () => {
    const updater = fixUpdaterFor(issue({ type: "invalid_parent_type", nodeIds: ["b"] }));
    const result = updater!(canvas);
    expect(result.nodes.find((n) => n.id === "b")?.type).toBe("male");
  });

  it("removes only the parent-child edges between the nodes of a cycle", () => {
    const updater = fixUpdaterFor(issue({ type: "cycle", nodeIds: ["a", "b"] }));
    const result = updater!(canvas);
    expect(result.edges.map((e) => e.id)).toEqual(["e2", "e3"]);
  });

  it("deletes an isolated node together with its edges and annotations", () => {
    const updater = fixUpdaterFor(issue({ type: "isolated_node", nodeIds: ["c"] }));
    const result = updater!(canvas);
    expect(result.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(result.edges.map((e) => e.id)).toEqual(["e1"]);
    expect(result.annotations).toHaveLength(1);
  });
});
