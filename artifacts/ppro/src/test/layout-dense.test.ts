import { describe, it, expect } from "vitest";
import { buildGenerations } from "../lib/layout-generations";
import { resolveAllCollisions, resolveAndRecenter } from "../lib/layout-engine";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";

describe("dense pedigree layout", () => {
  it.each([200, 500])("keeps repeated edits bounded for %i people", (count) => {
    let seed = 20261203;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const nodes: LayoutNode[] = [];
    const edges: EdgeSubset[] = [];
    let parents: [LayoutNode, LayoutNode][] = [];
    const breadth = count / 5;
    for (let g = 0; g < 5; g++) {
      const people: LayoutNode[] = Array.from({ length: breadth }, (_, i) => ({ id: `p${nodes.length + i}`, x: 160 + i * 100, y: 120 + g * 120 }));
      nodes.push(...people);
      for (let i = 0; i < people.length && parents.length; i++) {
        for (const p of parents[Math.floor(i / 2)]!) edges.push({ id: `${p.id}-${people[i]!.id}`, sourceId: p.id, targetId: people[i]!.id, type: "parent-child" });
      }
      const order = Array.from({ length: breadth / 2 }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      parents = order.map((family, i): [LayoutNode, LayoutNode] => [people[2 * family]!, people[2 * order[(i + 1) % order.length]! + 1]!]);
      for (const [a, b] of parents) edges.push({ id: `${a.id}-${b.id}`, sourceId: a.id, targetId: b.id, type: "couple" });
    }
    const result = resolveAllCollisions(nodes, edges, undefined, undefined, undefined, buildGenerations(nodes, edges));
    expect(Math.max(...result.map(node => node.x))).toBeLessThan(1_000_000);
    const edited = resolveAndRecenter(nodes, edges, undefined, buildGenerations(nodes, edges));
    const width = (list: LayoutNode[]) => Math.max(...list.map(node => node.x)) - Math.min(...list.map(node => node.x));
    const generations = buildGenerations(nodes, edges);
    const firstWidth = width(edited);
    expect(firstWidth).toBeLessThan(1_000_000);
    let repeated = edited;
    for (let i = 0; i < 4; i++) {
      repeated = resolveAndRecenter(repeated, edges, undefined, buildGenerations(nodes, edges));
      expect(width(repeated)).toBeLessThanOrEqual(firstWidth + 0.1);
      for (const row of Map.groupBy(repeated, node => generations.get(node.id)).values()) {
        row.sort((a, b) => a.x - b.x);
        for (let j = 1; j < row.length; j++) expect(row[j]!.x - row[j - 1]!.x).toBeGreaterThanOrEqual(96.75);
      }
    }
  }, 30000);
});
