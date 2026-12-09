import { describe, it, expect } from "vitest";
import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { analyzeRelationship, areSiblingNodes } from "@/features/pedigree-editor/panels/properties/bulk-selection/relationship-analysis";

const edge = (id: string, sourceId: string, targetId: string, type: string) =>
  ({ id, sourceId, targetId, type }) as unknown as PedigreeEdge;
const parentOf = (parent: string, child: string) => edge(`${parent}-${child}`, parent, child, "parent-child");
const node = (id: string) => ({ id });

describe("analyzeRelationship", () => {
  it("blocks a parent and child pair", () => {
    const facts = analyzeRelationship(node("p"), node("c"), [parentOf("p", "c")]);
    expect(facts.isDirectParentChild).toBe(true);
    expect(facts.isBlocked).toBe(true);
  });

  it("blocks siblings that share a parent", () => {
    const edges = [parentOf("m", "a"), parentOf("m", "b")];
    const facts = analyzeRelationship(node("a"), node("b"), edges);
    expect(facts.isSibling).toBe(true);
    expect(facts.isBlocked).toBe(true);
    expect(facts.isGeneticRelative).toBe(false);
  });

  it("flags cousins, who share a grandparent but not a parent, as genetically related", () => {
    const edges = [parentOf("g", "m1"), parentOf("g", "m2"), parentOf("m1", "a"), parentOf("m2", "b")];
    const facts = analyzeRelationship(node("a"), node("b"), edges);
    expect(facts.isSibling).toBe(false);
    expect(facts.isGeneticRelative).toBe(true);
    expect(facts.isBlocked).toBe(false);
  });

  it("reports unrelated people with no parents, and no partner edge", () => {
    const facts = analyzeRelationship(node("x"), node("y"), []);
    expect(facts.hasNoParents).toBe(true);
    expect(facts.hasRelEdge).toBe(false);
    expect(facts.isBlocked).toBe(false);
  });

  it("finds an existing partner edge in either direction", () => {
    const edges = [edge("e", "y", "x", "divorced")];
    expect(analyzeRelationship(node("x"), node("y"), edges).hasRelEdge).toBe(true);
  });
});

describe("areSiblingNodes", () => {
  it("is true for nodes that share exactly the same parents", () => {
    const edges = [parentOf("m", "a"), parentOf("f", "a"), parentOf("m", "b"), parentOf("f", "b")];
    expect(areSiblingNodes([node("a"), node("b")], edges)).toBe(true);
  });

  it("is false when the parent sets differ", () => {
    const edges = [parentOf("m", "a"), parentOf("m", "b"), parentOf("f", "b")];
    expect(areSiblingNodes([node("a"), node("b")], edges)).toBe(false);
  });

  it("is false when the nodes have no parents, and when fewer than two are given", () => {
    expect(areSiblingNodes([node("a"), node("b")], [])).toBe(false);
    expect(areSiblingNodes([node("a")], [parentOf("m", "a")])).toBe(false);
  });
});
