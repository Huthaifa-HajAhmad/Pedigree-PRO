import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { collectSubtree } from "../lib/layout-subtree";
import { buildAdjacency, buildDescendantsMap } from "../lib/layout-shared";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";

const large = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));

/** A small chain with a married-in partner, so the anchoring rule has something to decide. */
function chainWithMarriedIn(): { nodes: LayoutNode[]; edges: EdgeSubset[] } {
  const ids = ["g1", "g2", "c1", "c2", "m", "gc1"];
  const nodes = ids.map((id, i) => ({ id, x: i * 100, y: 120 })) as LayoutNode[];
  const edges: EdgeSubset[] = [
    { id: "g1-g2", type: "couple", sourceId: "g1", targetId: "g2" },
    { id: "c1-m", type: "couple", sourceId: "c1", targetId: "m" },
    { id: "g1-c1", type: "parent-child", sourceId: "g1", targetId: "c1" },
    { id: "g2-c2", type: "parent-child", sourceId: "g2", targetId: "c2" },
    { id: "c1-gc1", type: "parent-child", sourceId: "c1", targetId: "gc1" },
  ];
  return { nodes, edges };
}

describe("memoised anchored subtrees", () => {
  // The per-edit paths use the memoised descendant map. The plain traversal builds its own descendant
  // set, which counts the root itself. Both must give the same members for every person.
  const cases = {
    "married-in chain": chainWithMarriedIn(),
    "large pedigree": { nodes: large.nodes as LayoutNode[], edges: large.edges as EdgeSubset[] },
  };

  for (const [name, { nodes, edges }] of Object.entries(cases)) {
    it(`gives the same anchored subtree as a plain traversal for every person in the ${name}`, () => {
      const adj = buildAdjacency(nodes, edges);
      const descendants = buildDescendantsMap(adj);
      for (const n of nodes) {
        const plain = collectSubtree(n.id, adj, undefined, { anchorMarriedIn: true });
        const memoised = collectSubtree(n.id, adj, undefined, { anchorMarriedIn: true }, descendants);
        expect([...memoised].sort()).toEqual([...plain].sort());
      }
    });
  }
});
