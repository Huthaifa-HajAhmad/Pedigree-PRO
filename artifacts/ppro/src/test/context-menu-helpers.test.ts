import { describe, it, expect } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { buildMenuFacts, nodeRelationFacts } from "@/features/pedigree-editor/overlay/context-menu/node-facts";
import { twinSiblingIds } from "@/features/pedigree-editor/overlay/context-menu/twin-siblings";

const node = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, type: "unknown", label: id, ...extra }) as unknown as PedigreeNode;
const edge = (id: string, sourceId: string, targetId: string, type: string, extra: Record<string, unknown> = {}) =>
  ({ id, sourceId, targetId, type, ...extra }) as unknown as PedigreeEdge;
const parentOf = (parent: string, child: string) => edge(`${parent}-${child}`, parent, child, "parent-child");

describe("twinSiblingIds", () => {
  it("returns the context node first, then the selected siblings in selection order", () => {
    const edges = [parentOf("p", "a"), parentOf("p", "b"), parentOf("p", "c"), parentOf("q", "d")];
    expect(twinSiblingIds("a", new Set(["c", "a", "d", "b"]), edges)).toEqual(["a", "c", "b"]);
  });

  it("is null when the context node has no parents", () => {
    expect(twinSiblingIds("a", new Set(["a", "b"]), [parentOf("p", "b")])).toBeNull();
  });

  it("is null when no other selected node shares a parent", () => {
    const edges = [parentOf("p", "a"), parentOf("q", "b")];
    expect(twinSiblingIds("a", new Set(["a", "b"]), edges)).toBeNull();
  });
});

describe("nodeRelationFacts", () => {
  it("finds partners, parents and children from the edges touching the node", () => {
    const nodes = [node("m"), node("f"), node("c")];
    const edges = [edge("ec", "m", "f", "couple"), parentOf("m", "c"), parentOf("f", "c")];
    const facts = nodeRelationFacts("m", edges, nodes);
    expect(facts.hasPartner).toBe(true);
    expect(facts.partnerEdges.map((e) => e.id)).toEqual(["ec"]);
    expect(facts.hasParents).toBe(false);
    expect(facts.hasChildren).toBe(true);
  });

  it("names another proband, but never the node itself", () => {
    const nodes = [node("a", { proband: true }), node("b", { proband: true })];
    expect(nodeRelationFacts("a", [], nodes).otherProband?.id).toBe("b");
    expect(nodeRelationFacts("b", [], nodes).otherProband?.id).toBe("a");
    expect(nodeRelationFacts("a", [], [node("a", { proband: true })]).otherProband).toBeUndefined();
  });
});

describe("buildMenuFacts", () => {
  it("writes the link summary with a plural partner count", () => {
    const ctx = node("m");
    const relation = nodeRelationFacts("m", [edge("e1", "m", "f1", "couple"), edge("e2", "m", "f2", "couple"), parentOf("g", "m"), parentOf("m", "c")], [ctx]);
    expect(buildMenuFacts(ctx, undefined, relation).contextSummary).toBe("2 partners · has parents · has children");
  });

  it("uses a singular partner count and no summary when the node has no links", () => {
    const ctx = node("m");
    expect(buildMenuFacts(ctx, undefined, nodeRelationFacts("m", [], [ctx])).contextSummary).toBe("");
    const one = nodeRelationFacts("m", [edge("e1", "m", "f1", "couple")], [ctx]);
    expect(buildMenuFacts(ctx, undefined, one).contextSummary).toBe("1 partner");
  });

  it("is multi-select only when the node and at least one other node are selected", () => {
    const ctx = node("a");
    const relation = nodeRelationFacts("a", [], [ctx]);
    expect(buildMenuFacts(ctx, new Set(["a", "b"]), relation).isMultiSelect).toBe(true);
    expect(buildMenuFacts(ctx, new Set(["a"]), relation).isMultiSelect).toBe(false);
    expect(buildMenuFacts(ctx, new Set(["b", "c"]), relation).isMultiSelect).toBe(false);
  });

  it("marks SAB and pregnancy nodes as endpoints", () => {
    const relation = nodeRelationFacts("x", [], []);
    expect(buildMenuFacts(node("x", { type: "sab" }), undefined, relation).isEndpoint).toBe(true);
    expect(buildMenuFacts(node("x", { type: "pregnancy" }), undefined, relation).isEndpoint).toBe(true);
    expect(buildMenuFacts(node("x", { type: "female" }), undefined, relation).isEndpoint).toBe(false);
  });
});
