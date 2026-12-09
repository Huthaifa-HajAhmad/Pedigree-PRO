import { describe, it, expect, beforeEach } from "vitest";
import { globalLayoutCache, clearLayoutCache, setCacheEntry, getCacheEntry } from "../lib/layout-cache";
import { computeAutoLayout } from "../lib/auto-layout";
import { PedigreeNode, PedigreeEdge } from "../features/pedigree-editor/canvas/types";
import fs from "fs";
import path from "path";

const largeFixture = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));

/** Moves every unpinned person by a fixed, different offset. Pinned people stay where they are. */
function jitterUnpinned<T extends { id: string; x: number; y: number; pinned?: boolean }>(nodes: T[]): T[] {
  return nodes.map((n, i) => n.pinned ? n : { ...n, x: n.x + ((i * 37) % 211) - 100, y: n.y + ((i * 53) % 97) - 40 });
}

describe("layout-caching utilities and config integration", () => {
  const baseNode = {
    x: 0,
    y: 0,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    gender: "male",
  } as any;

  beforeEach(() => {
    clearLayoutCache();
  });

  describe("globalLayoutCache API", () => {
    it("should clear the cache on clearLayoutCache", () => {
      setCacheEntry("node-1", { x: 100, y: 200, hash: "abc" });
      expect(globalLayoutCache.size).toBe(1);
      clearLayoutCache();
      expect(globalLayoutCache.size).toBe(0);
    });

    it("should evict only the oldest entry when size limit of 1000 is reached (LRU)", () => {
      for (let i = 0; i < 1000; i++) {
        setCacheEntry(`node-${i}`, { x: i, y: i, hash: `hash-${i}` });
      }
      expect(globalLayoutCache.size).toBe(1000);
      
      // Access node-0 to update its recency
      getCacheEntry("node-0");

      setCacheEntry("node-overflow", { x: 9999, y: 9999, hash: "overflow" });
      
      // Size should remain at 1000
      expect(globalLayoutCache.size).toBe(1000);
      
      // node-1 (oldest non-accessed) should be evicted
      expect(globalLayoutCache.has("node-1")).toBe(false);
      
      // node-0 (accessed) should still be in the cache
      expect(globalLayoutCache.has("node-0")).toBe(true);
      expect(globalLayoutCache.get("node-overflow")?.x).toBe(9999);
    });
  });

  describe("computeAutoLayout cache integration", () => {
    it("moves a descendant to its new generation after adding an ancestor", () => {
      const parent = { id: "parent", type: "female" as const, x: 0, y: 0 };
      const child = { id: "child", type: "male" as const, x: 0, y: 0 };
      const grandparent = { id: "grandparent", type: "female" as const, x: 0, y: 0 };
      const parentEdge = { id: "p-c", type: "parent-child" as const, sourceId: parent.id, targetId: child.id };
      const grandparentEdge = { id: "g-p", type: "parent-child" as const, sourceId: grandparent.id, targetId: parent.id };

      const initial = computeAutoLayout([parent, child], [parentEdge], false);
      const arranged = computeAutoLayout([grandparent, ...initial], [grandparentEdge, parentEdge], false);

      expect(arranged.map((node) => node.y)).toEqual([120, 240, 360]);
    });

    it("should seed positions from cache when enableCache is true", () => {
      const nodes: PedigreeNode[] = [
        { ...baseNode, id: "A", type: "male" },
      ];
      const edges: PedigreeEdge[] = [];

      // Run auto-layout, which populates cache
      computeAutoLayout(nodes, edges, false, { enableCache: true });
      const cached = globalLayoutCache.get("A");
      expect(cached).toBeDefined();

      // Manually change cached coordinate
      setCacheEntry("A", { x: 555, y: cached!.y, hash: cached!.hash });

      // Run layout again with cache enabled
      const secondRun = computeAutoLayout(nodes, edges, false, { enableCache: true });
      expect(secondRun[0]!.x).toBe(555);
    });

    it("arranges the same people the same way when only unpinned input positions change", () => {
      const nodes = largeFixture.nodes as PedigreeNode[];
      const edges = largeFixture.edges as PedigreeEdge[];
      for (const respectPinned of [false, true]) {
        const original = computeAutoLayout(nodes, edges, respectPinned, { enableCache: false });
        const moved = computeAutoLayout(jitterUnpinned(nodes), edges, respectPinned, { enableCache: false });
        expect(moved.map(n => [n.id, n.x, n.y])).toEqual(original.map(n => [n.id, n.x, n.y]));
      }
    });

    it("reuses cached positions when only unpinned input positions differ", () => {
      const nodes: PedigreeNode[] = [
        { ...baseNode, id: "A", type: "male", x: 120, y: 120 },
        { ...baseNode, id: "B", type: "female", x: 400, y: 120 },
      ];
      const edges: PedigreeEdge[] = [{ id: "ab", type: "couple", sourceId: "A", targetId: "B" }] as PedigreeEdge[];

      computeAutoLayout(nodes, edges, false);
      const cachedA = globalLayoutCache.get("A")!;
      setCacheEntry("A", { x: 555, y: cachedA.y, hash: cachedA.hash });

      const second = computeAutoLayout(jitterUnpinned(nodes), edges, false);
      expect(second.find(n => n.id === "A")!.x).toBe(555);
    });

    it("should NOT seed or update cache when enableCache is false", () => {
      const nodes: PedigreeNode[] = [
        { ...baseNode, id: "A", type: "male" },
      ];
      const edges: PedigreeEdge[] = [];

      // Run layout with cache disabled
      computeAutoLayout(nodes, edges, false, { enableCache: false });
      expect(globalLayoutCache.size).toBe(0);
    });
  });
});
