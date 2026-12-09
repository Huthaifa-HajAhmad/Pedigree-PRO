import { describe, it, expect } from "vitest";
import type { PedigreeEdge } from "../features/pedigree-editor/canvas/types";
import { markTwinEdges, unmarkTwinEdges } from "../features/pedigree-editor/utils/twin-edges";

const childEdge = (id: string, parent: string, child: string, extra: Partial<PedigreeEdge> = {}): PedigreeEdge =>
  ({ id, type: "parent-child", sourceId: parent, targetId: child, ...extra });

describe("markTwinEdges", () => {
  it("puts the chosen children into one twin group with the twin type", () => {
    const edges = [childEdge("a", "p", "c1"), childEdge("b", "p", "c2"), childEdge("c", "p", "c3")];
    const out = markTwinEdges(edges, ["c1", "c2"], "g1", "m");
    expect(out.find(e => e.id === "a")).toMatchObject({ twinGroup: "g1", twinType: "m" });
    expect(out.find(e => e.id === "b")).toMatchObject({ twinGroup: "g1", twinType: "m" });
    expect(out.find(e => e.id === "c")).not.toHaveProperty("twinGroup");
  });

  it("clears an old group that would be left with a single child", () => {
    const edges = [
      childEdge("a", "p", "c1", { twinGroup: "old", twinType: "d" }),
      childEdge("b", "p", "c2", { twinGroup: "old", twinType: "d" }),
    ];
    const out = markTwinEdges(edges, ["c1"], "new", "m");
    expect(out.find(e => e.id === "a")).toMatchObject({ twinGroup: "new" });
    expect(out.find(e => e.id === "b")).not.toHaveProperty("twinGroup");
  });
});

describe("unmarkTwinEdges", () => {
  it("removes the twin mark from a pair and clears the group when one child is left", () => {
    const edges = [
      childEdge("a", "p", "c1", { twinGroup: "g", twinType: "m" }),
      childEdge("b", "p", "c2", { twinGroup: "g", twinType: "m" }),
    ];
    const out = unmarkTwinEdges(edges, ["c1"]);
    expect(out.every(e => !("twinGroup" in e))).toBe(true);
  });

  it("keeps a group that still has two children", () => {
    const edges = [
      childEdge("a", "p", "c1", { twinGroup: "g", twinType: "m" }),
      childEdge("b", "p", "c2", { twinGroup: "g", twinType: "m" }),
      childEdge("c", "p", "c3", { twinGroup: "g", twinType: "m" }),
    ];
    const out = unmarkTwinEdges(edges, ["c1"]);
    expect(out.find(e => e.id === "a")).not.toHaveProperty("twinGroup");
    expect(out.find(e => e.id === "b")).toMatchObject({ twinGroup: "g" });
    expect(out.find(e => e.id === "c")).toMatchObject({ twinGroup: "g" });
  });
});
