import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import multiloopFixture from "./fixtures/consanguineous-multiloop-4gen.json";
import { toDomainEdge } from "@/features/pedigree-editor/utils/helpers";
import { computeAutoLayout } from "../lib/auto-layout";
import { minimizeCrossings } from "../lib/crossing-minimization";
import {
  computeSubtreeBBox,
  detectRowCollisions,
  resolveAllCollisions,
  recenterParents,
  recenterAllFamilies,
  recenterAllChildren,
  evenOutSiblingSpacing,
  buildAdjacency,
  buildNodeMap,
  findInsertPosition,
  getRowTolerance,
  swapCouplePartners,
  buildGenerations,
  collectSubtree,
  resolveAndRecenter,
  computeNewChildX,
} from "../lib/layout-engine";
import {
  evaluateLayoutQuality,
  evaluateCostAwareInversion,
  type EdgeSubset,
  type LayoutNode,
} from "../lib/layout-shared";
import { computeFamilyChildYOffset } from "@/features/pedigree-editor/canvas/SibshipGroup";
import { computeSibshipGroupTrack } from "@/features/pedigree-editor/canvas/canvasUtils";
import { PedigreeNode, PedigreeEdge, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";

// Base node default
const baseNode = {
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
};

describe("layout-engine", () => {
  describe("computeSubtreeBBox", () => {
    it("computes bbox for a 1-node tree", () => {
      const nodes: PedigreeNode[] = [{ id: "n1", x: 100, y: 100, type: "male", ...baseNode }];
      const edges: PedigreeEdge[] = [];
      const adj = buildAdjacency(nodes, edges);
      const nodeMap = buildNodeMap(nodes);
      const bbox = computeSubtreeBBox("n1", nodeMap, adj);

      expect(bbox.left).toBe(100 - 22); // NODE_SIZE is 44, so half is 22
      expect(bbox.right).toBe(100 + 22);
      expect(bbox.top).toBe(100 - 22);
      expect(bbox.bottom).toBe(100 + 22);
    });

    it("computes bbox for a 2-parent 1-child tree", () => {
      const nodes: PedigreeNode[] = [
        { id: "f1", x: 100, y: 100, type: "male", ...baseNode },
        { id: "m1", x: 196.8, y: 100, type: "female", ...baseNode }, // 100 + 96.8 (NODE_GAP)
        { id: "c1", x: 148.4, y: 220, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
      ];
      const adj = buildAdjacency(nodes, edges);
      const nodeMap = buildNodeMap(nodes);

      const bbox = computeSubtreeBBox("f1", nodeMap, adj);

      expect(bbox.left).toBe(100 - 22); // father's left
      expect(bbox.right).toBe(196.8 + 22); // mother's right
      expect(bbox.top).toBe(100 - 22); // parents' top
      expect(bbox.bottom).toBe(220 + 22); // child's bottom
    });
  });

  describe("detectRowCollisions", () => {
    it("detects overlap between two nodes", () => {
      const n1 = { id: "n1", x: 100, y: 122, type: "male" as const, ...baseNode };
      const n2 = { id: "n2", x: 150, y: 122, type: "female" as const, ...baseNode }; // overlapping with n1

      const collisions = detectRowCollisions([n1, n2], 122, 96.8); // 96.8 is NODE_GAP
      expect(collisions).toHaveLength(1);
      expect(collisions[0]!.overlap).toBeCloseTo(96.8 - 50);
    });

    it("does not detect overlap when spaced sufficiently", () => {
      const n1 = { id: "n1", x: 100, y: 122, type: "male" as const, ...baseNode };
      const n2 = { id: "n2", x: 300, y: 122, type: "female" as const, ...baseNode };

      const collisions = detectRowCollisions([n1, n2], 122, 96.8);
      expect(collisions).toHaveLength(0);
    });
  });

  describe("resolveAllCollisions", () => {
    it("resolves overlap between adjacent families", () => {
      const nodes: PedigreeNode[] = [
        // Fam 1
        { id: "f1", x: 120, y: 100, type: "male", ...baseNode },
        { id: "m1", x: 216.8, y: 100, type: "female", ...baseNode },
        { id: "c1", x: 168.4, y: 220, type: "male", ...baseNode },
        // Fam 2 overlapping Fam 1
        { id: "f2", x: 170, y: 100, type: "male", ...baseNode },
        { id: "m2", x: 266.8, y: 100, type: "female", ...baseNode },
        { id: "c2", x: 218.4, y: 220, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
        { id: "e4", sourceId: "f2", targetId: "m2", type: "couple" },
        { id: "e5", sourceId: "f2", targetId: "c2", type: "parent-child" },
        { id: "e6", sourceId: "m2", targetId: "c2", type: "parent-child" },
      ];

      const resolved = resolveAllCollisions(nodes, edges);

      // Fam 2 should be pushed right relative to Fam 1, keeping internal distances
      const newF1 = resolved.find((n) => n.id === "f1")!;
      const newM1 = resolved.find((n) => n.id === "m1")!;
      const newF2 = resolved.find((n) => n.id === "f2")!;

      expect(newM1.x - newF1.x).toBeCloseTo(96.8); // Internal spacing kept
      expect(newF2.x - newM1.x).toBeGreaterThanOrEqual(96.8 - 0.1); // Space between families
    });
  });

  describe("recenterParents", () => {
    it("centers parents over children", () => {
      const nodes: PedigreeNode[] = [
        { id: "f1", x: 100, y: 100, type: "male", ...baseNode },
        { id: "m1", x: 196.8, y: 100, type: "female", ...baseNode },
        { id: "c1", x: 300, y: 220, type: "male", ...baseNode }, // child is far to the right
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
      ];

      const resolved = recenterParents(nodes, edges, ["f1", "m1"], ["c1"]);
      const newF1 = resolved.find((n) => n.id === "f1")!;
      const newM1 = resolved.find((n) => n.id === "m1")!;

      const parentCenter = (newF1.x + newM1.x) / 2;
      expect(parentCenter).toBeCloseTo(300);
    });

    it("does not inflate spaces when pushing blockers", () => {
      const nodes: PedigreeNode[] = [
        // Family 1 (needs to center at 200, so parents target 150 & 250)
        { id: "f1", x: 100, y: 100, type: "male", ...baseNode },
        { id: "m1", x: 200, y: 100, type: "female", ...baseNode },
        { id: "c1_1", x: 150, y: 220, type: "male", ...baseNode },
        { id: "c1_2", x: 250, y: 220, type: "male", ...baseNode },

        // Family 2 (blocker on parent row at 300, child at 350)
        { id: "f2", x: 300, y: 100, type: "male", ...baseNode },
        { id: "m2", x: 400, y: 100, type: "female", ...baseNode },
        { id: "c2_1", x: 350, y: 220, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1_1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1_1", type: "parent-child" },
        { id: "e4", sourceId: "f1", targetId: "c1_2", type: "parent-child" },
        { id: "e5", sourceId: "m1", targetId: "c1_2", type: "parent-child" },

        { id: "e6", sourceId: "f2", targetId: "m2", type: "couple" },
        { id: "e7", sourceId: "f2", targetId: "c2_1", type: "parent-child" },
        { id: "e8", sourceId: "m2", targetId: "c2_1", type: "parent-child" },
      ];

      // Recentering parents of Family 1 (target 150, 250) should push f2 (originally 300)
      // because target 250 overlaps with f2 at 300 (gap 50 < 96.8)
      const result = recenterParents(nodes, edges, ["f1", "m1"], ["c1_1", "c1_2"]);
      const newF2 = result.find((n) => n.id === "f2")!;
      const newM2 = result.find((n) => n.id === "m2")!;
      const newC2_1 = result.find((n) => n.id === "c2_1")!;

      // We expect Family 2 to be pushed by EXACTLY the amount needed to maintain NODE_GAP (96.8)
      // from Family 1's right parent (target 248.4).
      // So newF2 should be at 248.4 + 96.8 = 345.2
      // And because f2 shifted by 45.2 (from 300 to 345.2), m2 and c2_1 must also shift by exactly 45.2.
      expect(newF2.x).toBeCloseTo(345.2, 1);
      expect(newM2.x).toBeCloseTo(445.2, 1);
      expect(newC2_1.x).toBeCloseTo(395.2, 1);
    });

    it("anchors parents of origin and does not shift them when both have parents", () => {
      const nodes: PedigreeNode[] = [
        // Grandparents 1
        { id: "gf1", x: 100, y: 100, type: "male", ...baseNode },
        { id: "gm1", x: 196.8, y: 100, type: "female", ...baseNode },
        // Grandparents 2
        { id: "gf2", x: 400, y: 100, type: "male", ...baseNode },
        { id: "gm2", x: 496.8, y: 100, type: "female", ...baseNode },
        // Parents (who are children of grandparents)
        { id: "f1", x: 148.4, y: 220, type: "male", ...baseNode },
        { id: "m1", x: 448.4, y: 220, type: "female", ...baseNode },
        // Child
        { id: "c1", x: 350, y: 340, type: "male", ...baseNode }, // child centers at 350, but parents are anchored at 148.4 & 448.4
      ];
      const edges: PedigreeEdge[] = [
        { id: "eg1", sourceId: "gf1", targetId: "gm1", type: "couple" },
        { id: "eg1_c", sourceId: "gf1", targetId: "f1", type: "parent-child" },
        { id: "eg1_m", sourceId: "gm1", targetId: "f1", type: "parent-child" },

        { id: "eg2", sourceId: "gf2", targetId: "gm2", type: "couple" },
        { id: "eg2_c", sourceId: "gf2", targetId: "m1", type: "parent-child" },
        { id: "eg2_m", sourceId: "gm2", targetId: "m1", type: "parent-child" },

        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
      ];

      const result = recenterParents(nodes, edges, ["f1", "m1"], ["c1"], new Set(["gf1", "gm1", "gf2", "gm2"]));
      const newF1 = result.find((n) => n.id === "f1")!;
      const newM1 = result.find((n) => n.id === "m1")!;

      // Both f1 and m1 should remain at their parent-anchored X positions
      expect(newF1.x).toBeCloseTo(148.4, 1);
      expect(newM1.x).toBeCloseTo(448.4, 1);
    });

    it("anchors the parent and aligns the spouse when only one has parents", () => {
      const nodes: PedigreeNode[] = [
        // Grandparents
        { id: "gf", x: 100, y: 100, type: "male", ...baseNode },
        { id: "gm", x: 196.8, y: 100, type: "female", ...baseNode },
        // Parents (f1 is child of gm, m1 is a spouse)
        { id: "f1", x: 148.4, y: 220, type: "male", ...baseNode },
        { id: "m1", x: 300.0, y: 220, type: "female", ...baseNode }, // spouse is misaligned
        // Child
        { id: "c1", x: 250, y: 340, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "eg", sourceId: "gf", targetId: "gm", type: "couple" },
        { id: "eg_c", sourceId: "gf", targetId: "f1", type: "parent-child" },
        { id: "eg_m", sourceId: "gm", targetId: "f1", type: "parent-child" },

        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
      ];

      const result = recenterParents(nodes, edges, ["f1", "m1"], ["c1"]);
      const newF1 = result.find((n) => n.id === "f1")!;
      const newM1 = result.find((n) => n.id === "m1")!;

      // f1 should be anchored at 148.4, and spouse m1 should be placed exactly NODE_GAP (96.8) away at 245.2
      expect(newF1.x).toBeCloseTo(148.4, 1);
      expect(newM1.x).toBeCloseTo(245.2, 1);
    });
  });

  describe("recenterAllFamilies", () => {
    it("shifts child subtree when parent row collision shifts parents", () => {
      const nodes: PedigreeNode[] = [
        // Couple 1
        { id: "f1", x: 150, y: 100, type: "male", ...baseNode },
        { id: "m1", x: 246.8, y: 100, type: "female", ...baseNode },
        { id: "c1", x: 198.4, y: 220, type: "male", ...baseNode },
        // Couple 2 colliding with Couple 1
        { id: "f2", x: 280, y: 100, type: "male", ...baseNode },
        { id: "m2", x: 376.8, y: 100, type: "female", ...baseNode },
        { id: "c2", x: 328.4, y: 220, type: "female", ...baseNode },
        // Gen III proband child from consanguineous union
        { id: "proband", x: 263.4, y: 340, type: "unknown", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e2", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e3", sourceId: "m1", targetId: "c1", type: "parent-child" },
        { id: "e4", sourceId: "f2", targetId: "m2", type: "couple" },
        { id: "e5", sourceId: "f2", targetId: "c2", type: "parent-child" },
        { id: "e6", sourceId: "m2", targetId: "c2", type: "parent-child" },
        { id: "e7", sourceId: "c1", targetId: "c2", type: "consanguinity" },
        { id: "e8", sourceId: "c1", targetId: "proband", type: "parent-child" },
        { id: "e9", sourceId: "c2", targetId: "proband", type: "parent-child" },
      ];

      const resolved = recenterAllFamilies(nodes, edges);
      const newF1 = resolved.find((n) => n.id === "f1")!;
      const newM1 = resolved.find((n) => n.id === "m1")!;
      const newC1 = resolved.find((n) => n.id === "c1")!;
      const newF2 = resolved.find((n) => n.id === "f2")!;
      const newM2 = resolved.find((n) => n.id === "m2")!;
      const newC2 = resolved.find((n) => n.id === "c2")!;
      const newProband = resolved.find((n) => n.id === "proband")!;

      expect(newC1.x).toBeCloseTo((newF1.x + newM1.x) / 2, 1);
      expect(newC2.x).toBeCloseTo((newF2.x + newM2.x) / 2, 1);
      expect(newProband.x).toBeCloseTo((newC1.x + newC2.x) / 2, 1);
    });
  });

  describe("evenOutSiblingSpacing", () => {
    it("evenly spaces three siblings when the third one is shifted far to the right", () => {
      const nodes: PedigreeNode[] = [
        { id: "father", x: 150, y: 100, type: "male", ...baseNode },
        { id: "mother", x: 240, y: 100, type: "female", ...baseNode },
        // Siblings
        { id: "sib1", x: 100, y: 220, type: "male", ...baseNode },
        { id: "sib2", x: 210, y: 220, type: "female", ...baseNode },
        { id: "sib3", x: 500, y: 220, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "father", targetId: "mother", type: "couple" },
        { id: "e2", sourceId: "father", targetId: "sib1", type: "parent-child" },
        { id: "e3", sourceId: "mother", targetId: "sib1", type: "parent-child" },
        { id: "e4", sourceId: "father", targetId: "sib2", type: "parent-child" },
        { id: "e5", sourceId: "mother", targetId: "sib2", type: "parent-child" },
        { id: "e6", sourceId: "father", targetId: "sib3", type: "parent-child" },
        { id: "e7", sourceId: "mother", targetId: "sib3", type: "parent-child" },
      ];

      const result = evenOutSiblingSpacing(nodes, edges);

      const newSib1 = result.find((n) => n.id === "sib1")!;
      const newSib2 = result.find((n) => n.id === "sib2")!;
      const newSib3 = result.find((n) => n.id === "sib3")!;

      expect(newSib1.x).toBe(100);
      expect(newSib3.x).toBe(500);
      expect(newSib2.x).toBeCloseTo(300);
    });

    it("shifts inner sibling and its couple partner as a rigid unit, sharing only the free space", () => {
      const nodes: PedigreeNode[] = [
        { id: "father", x: 150, y: 100, type: "male", ...baseNode },
        { id: "mother", x: 240, y: 100, type: "female", ...baseNode },
        // Siblings
        { id: "sib1", x: 100, y: 220, type: "male", ...baseNode },
        { id: "sib2", x: 210, y: 220, type: "female", ...baseNode },
        { id: "sib3", x: 500, y: 220, type: "male", ...baseNode },
        { id: "partner2", x: 300, y: 220, type: "male", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "father", targetId: "mother", type: "couple" },
        { id: "e2", sourceId: "father", targetId: "sib1", type: "parent-child" },
        { id: "e3", sourceId: "mother", targetId: "sib1", type: "parent-child" },
        { id: "e4", sourceId: "father", targetId: "sib2", type: "parent-child" },
        { id: "e5", sourceId: "mother", targetId: "sib2", type: "parent-child" },
        { id: "e6", sourceId: "father", targetId: "sib3", type: "parent-child" },
        { id: "e7", sourceId: "mother", targetId: "sib3", type: "parent-child" },
        { id: "e8", sourceId: "sib2", targetId: "partner2", type: "couple" },
      ];

      const result = evenOutSiblingSpacing(nodes, edges);

      const newSib2 = result.find((n) => n.id === "sib2")!;
      const newPartner = result.find((n) => n.id === "partner2")!;
      // Span 400 minus the required 96.8 (sib1|sib2) and 90 + 96.8 (partner2|sib3)
      // leaves 116.4 of free space, split equally: 155 either side of the couple.
      // (Uniform centre spacing put sib2 at 300 and left partner2 crowded at 110.)
      expect(newSib2.x).toBeCloseTo(255, 5);
      expect(newPartner.x).toBeCloseTo(345, 5);
      expect(newSib2.x - 100).toBeCloseTo(500 - newPartner.x, 5);
    });
  });

  describe("computeAutoLayout sibling ordering", () => {
    it("places siblings in correct order adjacent to couple partners", () => {
      const nodes: PedigreeNode[] = [
        { id: "father", x: 700, y: 120, type: "male", ...baseNode },
        { id: "mother", x: 796.8, y: 120, type: "female", ...baseNode },
        // Children (II:5, II:6, II:7, new1, new2, new3)
        { id: "II:5", x: 700, y: 240, type: "female", ...baseNode },
        { id: "II:6", x: 700, y: 240, type: "male", ...baseNode },
        { id: "II:7", x: 700, y: 240, type: "female", ...baseNode },
        { id: "new1", x: 700, y: 240, type: "female", ...baseNode },
        { id: "new2", x: 700, y: 240, type: "male", ...baseNode },
        { id: "new3", x: 700, y: 240, type: "female", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        { id: "e_c", sourceId: "father", targetId: "mother", type: "couple" },
        // Rebuilt parent-child edges in the specified final order: II:5 -> II:6 -> II:7 -> new1 -> new2 -> new3
        { id: "e1", sourceId: "father", targetId: "II:5", type: "parent-child" },
        { id: "e2", sourceId: "father", targetId: "II:6", type: "parent-child" },
        { id: "e3", sourceId: "father", targetId: "II:7", type: "parent-child" },
        { id: "e4", sourceId: "father", targetId: "new1", type: "parent-child" },
        { id: "e5", sourceId: "father", targetId: "new2", type: "parent-child" },
        { id: "e6", sourceId: "father", targetId: "new3", type: "parent-child" },
        // Couple relationship for II:6 and II:7
        { id: "e_couple_ii", sourceId: "II:6", targetId: "II:7", type: "couple" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false) as PedigreeNode[];

      const x5 = result.find((n) => n.id === "II:5")!.x;
      const x6 = result.find((n) => n.id === "II:6")!.x;
      const x7 = result.find((n) => n.id === "II:7")!.x;
      const xNew1 = result.find((n) => n.id === "new1")!.x;
      const xNew2 = result.find((n) => n.id === "new2")!.x;
      const xNew3 = result.find((n) => n.id === "new3")!.x;

      // Ensure they are strictly ordered from left to right:
      // II:5 < II:6 < II:7 < new1 < new2 < new3
      expect(x5).toBeLessThan(x6);
      expect(x6).toBeLessThan(x7);
      expect(x7).toBeLessThan(xNew1);
      expect(xNew1).toBeLessThan(xNew2);
      expect(xNew2).toBeLessThan(xNew3);
    });

    it("preserves correct order when current node is married with children and parents are auto-created", () => {
      const nodes: PedigreeNode[] = [
        // Parents (auto-created)
        { id: "father", x: 700, y: 120, type: "male", ...baseNode },
        { id: "mother", x: 796.8, y: 120, type: "female", ...baseNode },
        // Wife (source node)
        { id: "wife", x: 745.0, y: 240, type: "female", ...baseNode },
        // Husband
        { id: "husband", x: 648.2, y: 240, type: "male", ...baseNode },
        // Child of couple
        { id: "child", x: 696.6, y: 360, type: "male", ...baseNode },
        // New siblings added
        { id: "new1", x: 745.0, y: 240, type: "female", ...baseNode },
        { id: "new2", x: 745.0, y: 240, type: "male", ...baseNode },
        { id: "new3", x: 745.0, y: 240, type: "female", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        // Parent couple
        { id: "e_c_parents", sourceId: "father", targetId: "mother", type: "couple" },
        // Couple relationship
        { id: "e_couple", sourceId: "husband", targetId: "wife", type: "couple" },
        // Child parent-child edges
        { id: "e_pc_child_h", sourceId: "husband", targetId: "child", type: "parent-child" },
        { id: "e_pc_child_w", sourceId: "wife", targetId: "child", type: "parent-child" },
        // Sibling parent-child edges (order: wife -> new1 -> new2 -> new3)
        { id: "e_pc_w", sourceId: "father", targetId: "wife", type: "parent-child" },
        { id: "e_pc_n1", sourceId: "father", targetId: "new1", type: "parent-child" },
        { id: "e_pc_n2", sourceId: "father", targetId: "new2", type: "parent-child" },
        { id: "e_pc_n3", sourceId: "father", targetId: "new3", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false) as PedigreeNode[];

      const xWife = result.find((n) => n.id === "wife")!.x;
      const xHusband = result.find((n) => n.id === "husband")!.x;
      const xNew1 = result.find((n) => n.id === "new1")!.x;
      const xNew2 = result.find((n) => n.id === "new2")!.x;
      const xNew3 = result.find((n) => n.id === "new3")!.x;

      console.log("TEST RESULT POSITIONS:", {
        husband: xHusband,
        wife: xWife,
        new1: xNew1,
        new2: xNew2,
        new3: xNew3,
      });

      // Wife should be placed immediately to the right of her husband (male-left, female-right couple)
      // Since order is wife -> new1 -> new2 -> new3:
      // The couple (husband, wife) should be on the left, followed by new1, new2, new3
      expect(xHusband).toBeLessThan(xWife);
      expect(xWife).toBeLessThan(xNew1);
      expect(xNew1).toBeLessThan(xNew2);
      expect(xNew2).toBeLessThan(xNew3);
    });

    it("reproduces user consanguineous couple and children layout with siblings", () => {
      const nodes: PedigreeNode[] = [
        // Gen I
        { id: "I:1", x: 200, y: 0, type: "male", ...baseNode },
        { id: "I:2", x: 296.8, y: 0, type: "female", ...baseNode },
        { id: "I:3", x: 700, y: 0, type: "male", ...baseNode },
        { id: "I:4", x: 796.8, y: 0, type: "female", ...baseNode },

        // Gen II
        { id: "II:1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "II:2", x: 196.8, y: 120, type: "female", ...baseNode },
        { id: "II:3", x: 293.6, y: 120, type: "male", ...baseNode },
        { id: "II:4", x: 390.4, y: 120, type: "female", ...baseNode },
        { id: "II:6", x: 487.2, y: 120, type: "male", ...baseNode },

        { id: "II:7", x: 584, y: 120, type: "female", ...baseNode },
        { id: "II:5", x: 584, y: 120, type: "female", ...baseNode },
        { id: "II:8", x: 584, y: 120, type: "male", ...baseNode },
        { id: "II:9", x: 584, y: 120, type: "female", ...baseNode },

        // Gen III
        { id: "III:1", x: 100, y: 240, type: "male", ...baseNode },
        { id: "III:2", x: 196.8, y: 240, type: "male", ...baseNode },
        { id: "III:3", x: 293.6, y: 240, type: "male", ...baseNode },

        { id: "III:4", x: 390.4, y: 240, type: "male", ...baseNode },
        { id: "III:5", x: 487.2, y: 240, type: "female", ...baseNode },

        { id: "III:6", x: 584, y: 240, type: "male", ...baseNode },
        { id: "III:7", x: 680.8, y: 240, type: "female", ...baseNode },
        { id: "III:8", x: 777.6, y: 240, type: "female", ...baseNode },
        { id: "III:9", x: 874.4, y: 240, type: "male", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        // Gen I couples
        { id: "e_c_i1_i2", sourceId: "I:1", targetId: "I:2", type: "couple" },
        { id: "e_c_i3_i4", sourceId: "I:3", targetId: "I:4", type: "couple" },

        // Gen II children of I:1/I:2
        { id: "e_pc_ii1_f", sourceId: "I:1", targetId: "II:1", type: "parent-child" },
        { id: "e_pc_ii1_m", sourceId: "I:2", targetId: "II:1", type: "parent-child" },
        { id: "e_pc_ii3_f", sourceId: "I:1", targetId: "II:3", type: "parent-child" },
        { id: "e_pc_ii3_m", sourceId: "I:2", targetId: "II:3", type: "parent-child" },
        { id: "e_pc_ii6_f", sourceId: "I:1", targetId: "II:6", type: "parent-child" },
        { id: "e_pc_ii6_m", sourceId: "I:2", targetId: "II:6", type: "parent-child" },

        // Gen II children of I:3/I:4 (order: II:7 (wife) -> II:5 (new1) -> II:8 (new2) -> II:9 (new3))
        { id: "e_pc_ii7_f", sourceId: "I:3", targetId: "II:7", type: "parent-child" },
        { id: "e_pc_ii7_m", sourceId: "I:4", targetId: "II:7", type: "parent-child" },
        { id: "e_pc_ii5_f", sourceId: "I:3", targetId: "II:5", type: "parent-child" },
        { id: "e_pc_ii5_m", sourceId: "I:4", targetId: "II:5", type: "parent-child" },
        { id: "e_pc_ii8_f", sourceId: "I:3", targetId: "II:8", type: "parent-child" },
        { id: "e_pc_ii8_m", sourceId: "I:4", targetId: "II:8", type: "parent-child" },
        { id: "e_pc_ii9_f", sourceId: "I:3", targetId: "II:9", type: "parent-child" },
        { id: "e_pc_ii9_m", sourceId: "I:4", targetId: "II:9", type: "parent-child" },

        // Gen II couples
        { id: "e_c_ii1_ii2", sourceId: "II:1", targetId: "II:2", type: "couple" },
        { id: "e_c_ii3_ii4", sourceId: "II:3", targetId: "II:4", type: "couple" },
        { id: "e_c_ii6_ii7", sourceId: "II:6", targetId: "II:7", type: "couple" },

        // Gen III children of II:1/II:2
        { id: "e_pc_iii1_f", sourceId: "II:1", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_iii1_m", sourceId: "II:2", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_iii2_f", sourceId: "II:1", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_iii2_m", sourceId: "II:2", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_iii3_f", sourceId: "II:1", targetId: "III:3", type: "parent-child" },
        { id: "e_pc_iii3_m", sourceId: "II:2", targetId: "III:3", type: "parent-child" },

        // Gen III children of II:3/II:4
        { id: "e_pc_iii4_f", sourceId: "II:3", targetId: "III:4", type: "parent-child" },
        { id: "e_pc_iii4_m", sourceId: "II:4", targetId: "III:4", type: "parent-child" },
        { id: "e_pc_iii5_f", sourceId: "II:3", targetId: "III:5", type: "parent-child" },
        { id: "e_pc_iii5_m", sourceId: "II:4", targetId: "III:5", type: "parent-child" },

        // Gen III children of II:6/II:7
        { id: "e_pc_iii6_f", sourceId: "II:6", targetId: "III:6", type: "parent-child" },
        { id: "e_pc_iii6_m", sourceId: "II:7", targetId: "III:6", type: "parent-child" },
        { id: "e_pc_iii7_f", sourceId: "II:6", targetId: "III:7", type: "parent-child" },
        { id: "e_pc_iii7_m", sourceId: "II:7", targetId: "III:7", type: "parent-child" },
        { id: "e_pc_iii8_f", sourceId: "II:6", targetId: "III:8", type: "parent-child" },
        { id: "e_pc_iii8_m", sourceId: "II:7", targetId: "III:8", type: "parent-child" },
        { id: "e_pc_iii9_f", sourceId: "II:6", targetId: "III:9", type: "parent-child" },
        { id: "e_pc_iii9_m", sourceId: "II:7", targetId: "III:9", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false) as PedigreeNode[];

      const x5 = result.find((n) => n.id === "II:5")!.x;
      const x6 = result.find((n) => n.id === "II:6")!.x;
      const x7 = result.find((n) => n.id === "II:7")!.x;
      const x8 = result.find((n) => n.id === "II:8")!.x;
      const x9 = result.find((n) => n.id === "II:9")!.x;

      console.log("CONSANGUINEOUS TEST RESULT POSITIONS:", {
        II5: x5,
        II6: x6,
        II7: x7,
        II8: x8,
        II9: x9,
      });

      // Sibling order of I:3/I:4 children is II:7 (wife) -> II:5 (sibling 1) -> II:8 -> II:9.
      // II:6 is the husband of II:7, and is a male-on-left couple partner.
      // So II:6 must be immediately to the left of II:7.
      // Thus the horizontal order should be: II:6 < II:7 < II:5 < II:8 < II:9.
      expect(x6).toBeLessThan(x7);
      expect(x7).toBeLessThan(x5);
      expect(x5).toBeLessThan(x8);
      expect(x8).toBeLessThan(x9);
    });

    it("reproduces user child add collision with maternal uncle/aunt", () => {
      const nodes: PedigreeNode[] = [
        // Gen I parents
        { id: "I:3", x: 700, y: 0, type: "male", ...baseNode },
        { id: "I:4", x: 796.8, y: 0, type: "female", ...baseNode },

        // Gen II siblings
        { id: "II:6", x: 400, y: 120, type: "female", ...baseNode },
        { id: "II:5", x: 300, y: 120, type: "male", ...baseNode }, // spouse of II:6
        { id: "II:7", x: 500, y: 120, type: "female", ...baseNode },
        { id: "II:8", x: 600, y: 120, type: "male", ...baseNode },
        { id: "II:10", x: 700, y: 120, type: "female", ...baseNode },
        { id: "II:9", x: 600, y: 120, type: "male", ...baseNode }, // spouse of II:10

        // Gen III children
        // Children of II:5/II:6
        { id: "III:6", x: 200, y: 240, type: "male", ...baseNode },
        { id: "III:7", x: 300, y: 240, type: "female", ...baseNode },
        { id: "III:8", x: 400, y: 240, type: "female", ...baseNode },
        { id: "III:9", x: 500, y: 240, type: "male", ...baseNode },
        // Child of II:9/II:10
        { id: "III:10", x: 600, y: 240, type: "unknown", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        // Gen I couple
        { id: "e_c_i3_i4", sourceId: "I:3", targetId: "I:4", type: "couple" },

        // Gen II siblings parent-child edges (order: II:6 -> II:7 -> II:8 -> II:10)
        { id: "e_pc_ii6_f", sourceId: "I:3", targetId: "II:6", type: "parent-child" },
        { id: "e_pc_ii6_m", sourceId: "I:4", targetId: "II:6", type: "parent-child" },
        { id: "e_pc_ii7_f", sourceId: "I:3", targetId: "II:7", type: "parent-child" },
        { id: "e_pc_ii7_m", sourceId: "I:4", targetId: "II:7", type: "parent-child" },
        { id: "e_pc_ii8_f", sourceId: "I:3", targetId: "II:8", type: "parent-child" },
        { id: "e_pc_ii8_m", sourceId: "I:4", targetId: "II:8", type: "parent-child" },
        { id: "e_pc_ii10_f", sourceId: "I:3", targetId: "II:10", type: "parent-child" },
        { id: "e_pc_ii10_m", sourceId: "I:4", targetId: "II:10", type: "parent-child" },

        // Couples in Gen II
        { id: "e_c_ii5_ii6", sourceId: "II:5", targetId: "II:6", type: "couple" },
        { id: "e_c_ii9_ii10", sourceId: "II:9", targetId: "II:10", type: "couple" },

        // Gen III parent-child edges
        // Children of II:5/II:6
        { id: "e_pc_iii6_f", sourceId: "II:5", targetId: "III:6", type: "parent-child" },
        { id: "e_pc_iii6_m", sourceId: "II:6", targetId: "III:6", type: "parent-child" },
        { id: "e_pc_iii7_f", sourceId: "II:5", targetId: "III:7", type: "parent-child" },
        { id: "e_pc_iii7_m", sourceId: "II:6", targetId: "III:7", type: "parent-child" },
        { id: "e_pc_iii8_f", sourceId: "II:5", targetId: "III:8", type: "parent-child" },
        { id: "e_pc_iii8_m", sourceId: "II:6", targetId: "III:8", type: "parent-child" },
        { id: "e_pc_iii9_f", sourceId: "II:5", targetId: "III:9", type: "parent-child" },
        { id: "e_pc_iii9_m", sourceId: "II:6", targetId: "III:9", type: "parent-child" },
        // Child of II:9/II:10
        { id: "e_pc_iii10_f", sourceId: "II:9", targetId: "III:10", type: "parent-child" },
        { id: "e_pc_iii10_m", sourceId: "II:10", targetId: "III:10", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false) as PedigreeNode[];
      const x5 = result.find((n) => n.id === "II:5")!.x;
      const x6 = result.find((n) => n.id === "II:6")!.x;
      const x7 = result.find((n) => n.id === "II:7")!.x;
      const x8 = result.find((n) => n.id === "II:8")!.x;
      const x9 = result.find((n) => n.id === "II:9")!.x;
      const x10 = result.find((n) => n.id === "II:10")!.x;

      console.log("COLLISION TEST RESULT POSITIONS:", {
        II5: x5,
        II6: x6,
        II7: x7,
        II8: x8,
        II9: x9,
        II10: x10,
      });

      expect(Math.abs(x8 - x9)).toBeGreaterThanOrEqual(96.8 - 0.05);
    });

    it("correctly aligns generations when adding siblings to ancestor (requires upward propagation)", () => {
      const nodeDefaults = { ...baseNode, x: 100, y: 100 };
      const nodes: PedigreeNode[] = [
        // Auto-created grandparents of I:4 (roots)
        { id: "gp_father", ...nodeDefaults, type: "male" },
        { id: "gp_mother", ...nodeDefaults, type: "female" },

        // Ancestors of the original tree
        { id: "I:1", ...nodeDefaults, type: "male" },
        { id: "I:2", ...nodeDefaults, type: "female" },
        { id: "I:3", ...nodeDefaults, type: "male" },
        { id: "I:4", ...nodeDefaults, type: "female" },

        // Couple in Gen II connecting the two branches
        { id: "II:5", ...nodeDefaults, type: "male" },
        { id: "II:6", ...nodeDefaults, type: "female" },
      ];

      const edges: PedigreeEdge[] = [
        // gp_father/gp_mother couple and their child I:4
        { id: "e_c_gp", sourceId: "gp_father", targetId: "gp_mother", type: "couple" },
        { id: "e_pc_i4_f", sourceId: "gp_father", targetId: "I:4", type: "parent-child" },
        { id: "e_pc_i4_m", sourceId: "gp_mother", targetId: "I:4", type: "parent-child" },

        // Original couples and children
        { id: "e_c_i1_i2", sourceId: "I:1", targetId: "I:2", type: "couple" },
        { id: "e_c_i3_i4", sourceId: "I:3", targetId: "I:4", type: "couple" },

        { id: "e_pc_ii5_f", sourceId: "I:1", targetId: "II:5", type: "parent-child" },
        { id: "e_pc_ii5_m", sourceId: "I:2", targetId: "II:5", type: "parent-child" },
        { id: "e_pc_ii6_f", sourceId: "I:3", targetId: "II:6", type: "parent-child" },
        { id: "e_pc_ii6_m", sourceId: "I:4", targetId: "II:6", type: "parent-child" },

        { id: "e_c_ii5_ii6", sourceId: "II:5", targetId: "II:6", type: "couple" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false) as PedigreeNode[];

      const yGp = result.find((n) => n.id === "gp_father")!.y;
      const yI1 = result.find((n) => n.id === "I:1")!.y;
      const yI2 = result.find((n) => n.id === "I:2")!.y;
      const yI3 = result.find((n) => n.id === "I:3")!.y;
      const yI4 = result.find((n) => n.id === "I:4")!.y;
      const yII5 = result.find((n) => n.id === "II:5")!.y;
      const yII6 = result.find((n) => n.id === "II:6")!.y;

      // gp_father/gp_mother should be in Gen 0 (top row)
      // I:1, I:2, I:3, I:4 should be in Gen 1 (middle row)
      // II:5, II:6 should be in Gen 2 (bottom row)
      expect(yGp).toBeLessThan(yI4);
      expect(yI1).toEqual(yI2);
      expect(yI2).toEqual(yI3);
      expect(yI3).toEqual(yI4);
      expect(yI4).toBeLessThan(yII6);
      expect(yII5).toEqual(yII6);

      // Verify that the cross-branch couple is positioned correctly (since both have parents, they center under them)
      const xII5 = result.find((n) => n.id === "II:5")!.x;
      const xII6 = result.find((n) => n.id === "II:6")!.x;
      expect(Math.abs(xII5 - xII6)).toBeCloseTo(193.6, 1);
    });

    it("verifies sibling track separation for interleaved sibling groups", () => {
      const nodes: PedigreeNode[] = [
        { id: "II:3", x: 200, y: 120, type: "female", ...baseNode },
        { id: "II:4", x: 296.8, y: 120, type: "male", ...baseNode },
        { id: "II:5", x: 420, y: 120, type: "male", ...baseNode },
        { id: "II:6", x: 516.8, y: 120, type: "female", ...baseNode },

        { id: "III:1", x: 60, y: 240, type: "female", ...baseNode },
        { id: "III:2", x: 130, y: 240, type: "male", ...baseNode },
        { id: "III:3", x: 300, y: 240, type: "female", ...baseNode },
        { id: "III:4", x: 350, y: 240, type: "male", ...baseNode },
        { id: "III:5", x: 400, y: 240, type: "male", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        { id: "e_c_1", sourceId: "II:3", targetId: "II:4", type: "couple" },
        { id: "e_pc_1_f", sourceId: "II:3", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_1_m", sourceId: "II:4", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_2_f", sourceId: "II:3", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_2_m", sourceId: "II:4", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_3_f", sourceId: "II:3", targetId: "III:4", type: "parent-child" },
        { id: "e_pc_3_m", sourceId: "II:4", targetId: "III:4", type: "parent-child" },

        { id: "e_c_2", sourceId: "II:5", targetId: "II:6", type: "couple" },
        { id: "e_pc_4_f", sourceId: "II:5", targetId: "III:3", type: "parent-child" },
        { id: "e_pc_4_m", sourceId: "II:6", targetId: "III:3", type: "parent-child" },
        { id: "e_pc_5_f", sourceId: "II:5", targetId: "III:5", type: "parent-child" },
        { id: "e_pc_5_m", sourceId: "II:6", targetId: "III:5", type: "parent-child" },
      ];

      const trackA = computeSibshipGroupTrack(["II:3", "II:4"], ["III:1", "III:2", "III:4"], edges, nodes);
      const trackB = computeSibshipGroupTrack(["II:5", "II:6"], ["III:3", "III:5"], edges, nodes);

      expect(trackA).not.toEqual(trackB);
    });

    it("verifies subtree-aware founder group spacing is compact for simple trees", () => {
      const nodes: PedigreeNode[] = [
        { id: "I:1", x: 200, y: 120, type: "male", ...baseNode },
        { id: "I:2", x: 296.8, y: 120, type: "female", ...baseNode },
        { id: "I:3", x: 420, y: 120, type: "male", ...baseNode },
        { id: "I:4", x: 516.8, y: 120, type: "female", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        { id: "e_c_1", sourceId: "I:1", targetId: "I:2", type: "couple" },
        { id: "e_c_2", sourceId: "I:3", targetId: "I:4", type: "couple" },
      ];

      const result = computeAutoLayout(nodes as any, edges as any, false);
      const x1 = result.find((n) => n.id === "I:1")!.x;
      const x3 = result.find((n) => n.id === "I:3")!.x;

      const diff = Math.abs(x3 - x1);
      expect(diff).toBeLessThan(350);
    });

    it("verifies sibling bar Y coordinate stacking under parent clamping", () => {
      const nodes: PedigreeNode[] = [
        // Parents Row at y=120
        { id: "II:3", x: 200, y: 120, type: "female", ...baseNode },
        { id: "II:4", x: 296.8, y: 120, type: "male", ...baseNode },
        { id: "II:5", x: 420, y: 120, type: "male", ...baseNode },
        { id: "II:6", x: 516.8, y: 120, type: "female", ...baseNode },

        // Children Row at y=180 (moved closer to force clamping)
        { id: "III:1", x: 60, y: 180, type: "female", ...baseNode },
        { id: "III:2", x: 130, y: 180, type: "male", ...baseNode },
        { id: "III:3", x: 300, y: 180, type: "female", ...baseNode },
        { id: "III:4", x: 350, y: 180, type: "male", ...baseNode },
        { id: "III:5", x: 400, y: 180, type: "male", ...baseNode },
      ];

      const edges: PedigreeEdge[] = [
        { id: "e_c_1", sourceId: "II:3", targetId: "II:4", type: "couple" },
        { id: "e_pc_1_f", sourceId: "II:3", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_1_m", sourceId: "II:4", targetId: "III:1", type: "parent-child" },
        { id: "e_pc_2_f", sourceId: "II:3", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_2_m", sourceId: "II:4", targetId: "III:2", type: "parent-child" },
        { id: "e_pc_3_f", sourceId: "II:3", targetId: "III:4", type: "parent-child" },
        { id: "e_pc_3_m", sourceId: "II:4", targetId: "III:4", type: "parent-child" },

        { id: "e_c_2", sourceId: "II:5", targetId: "II:6", type: "couple" },
        { id: "e_pc_4_f", sourceId: "II:5", targetId: "III:3", type: "parent-child" },
        { id: "e_pc_4_m", sourceId: "II:6", targetId: "III:3", type: "parent-child" },
        { id: "e_pc_5_f", sourceId: "II:5", targetId: "III:5", type: "parent-child" },
        { id: "e_pc_5_m", sourceId: "II:6", targetId: "III:5", type: "parent-child" },
      ];

      const offsetsA = computeFamilyChildYOffset(
        ["II:3", "II:4"],
        ["III:1", "III:2", "III:4"],
        nodes,
        [],
        44,
        false,
        undefined,
        undefined,
        edges,
      );
      const offsetsB = computeFamilyChildYOffset(
        ["II:5", "II:6"],
        ["III:3", "III:5"],
        nodes,
        [],
        44,
        false,
        undefined,
        undefined,
        edges,
      );

      // Extract the computed delta offset for children
      const deltaA = offsetsA.get("III:1") ?? 0;
      const deltaB = offsetsB.get("III:3") ?? 0;

      // Under clamping, Family A (sibTrack = 0) and Family B (sibTrack = 1) must be separated by 12px.
      // So deltaA (the lower sibling bar pushing children down) and deltaB must differ by exactly 12px.
      expect(Math.abs(deltaA - deltaB)).toBeCloseTo(12, 1);
    });
  });

  describe("remediation regression tests", () => {
    it("T1: asserts edge-to-edge gap between adjacent founder groups is correct", () => {
      // 4 founder couples each having 3 children
      const nodes: any[] = [];
      const edges: any[] = [];

      for (let g = 0; g < 4; g++) {
        const fId = `f_${g}`;
        const mId = `m_${g}`;
        nodes.push(
          { id: fId, x: 0, y: 0, type: "male", ...baseNode },
          { id: mId, x: 0, y: 0, type: "female", ...baseNode },
        );
        edges.push({ id: `e_c_${g}`, sourceId: fId, targetId: mId, type: "couple" });

        for (let c = 0; c < 3; c++) {
          const cId = `c_${g}_${c}`;
          nodes.push({ id: cId, x: 0, y: 0, type: "male", ...baseNode });
          edges.push(
            { id: `e_pc_${g}_${c}_f`, sourceId: fId, targetId: cId, type: "parent-child" },
            { id: `e_pc_${g}_${c}_m`, sourceId: mId, targetId: cId, type: "parent-child" },
          );
        }
      }

      const result = computeAutoLayout(nodes, edges, false);

      // Sort top-row nodes by X
      const topRow = result.filter((n) => n.id.startsWith("f_") || n.id.startsWith("m_")).sort((a, b) => a.x - b.x);

      for (let i = 1; i < topRow.length; i++) {
        const leftNode = topRow[i - 1]!;
        const rightNode = topRow[i]!;
        const gap = rightNode.x - leftNode.x;

        const isCouple = edges.some(
          (e) =>
            e.type === "couple" &&
            ((e.sourceId === leftNode.id && e.targetId === rightNode.id) ||
              (e.sourceId === rightNode.id && e.targetId === leftNode.id)),
        );
        if (!isCouple) {
          expect(gap).toBeGreaterThanOrEqual(96.8 - 0.05);
        }
      }
    });

    it("T3: recenterParents grandchild rigid check", () => {
      // 4-generation chain: A -> B -> C -> D
      const nodes: PedigreeNode[] = [
        { id: "A", x: 100, y: 100, type: "male", ...baseNode },
        { id: "B", x: 200, y: 220, type: "female", ...baseNode },
        { id: "C", x: 300, y: 340, type: "male", ...baseNode },
        { id: "D", x: 400, y: 460, type: "female", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "A", targetId: "B", type: "parent-child" },
        { id: "e2", sourceId: "B", targetId: "C", type: "parent-child" },
        { id: "e3", sourceId: "C", targetId: "D", type: "parent-child" },
      ];

      const dxCD = nodes[3]!.x - nodes[2]!.x;

      const result = recenterParents(nodes, edges, ["B"], ["C"]);

      const newB = result.find((n) => n.id === "B")!;
      const newC = result.find((n) => n.id === "C")!;
      const newD = result.find((n) => n.id === "D")!;

      expect(newC.x - newB.x).toBeCloseTo(0, 1);
      expect(newD.x - newC.x).toBeCloseTo(dxCD, 1);
    });

    it("T4: founder married to node at gen 3 does not get pulled to deep generations", () => {
      const nodes: any[] = [
        { id: "husband", x: 0, y: 0, type: "male", ...baseNode },
        { id: "wife", x: 0, y: 0, type: "female", ...baseNode },
        { id: "h_p1", x: 0, y: 0, type: "male", ...baseNode },
        { id: "h_gp1", x: 0, y: 0, type: "male", ...baseNode },
        { id: "h_ggp1", x: 0, y: 0, type: "male", ...baseNode },
        { id: "prior_child", x: 0, y: 0, type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_h_ggp_gp", sourceId: "h_ggp1", targetId: "h_gp1", type: "parent-child" },
        { id: "e_h_gp_p", sourceId: "h_gp1", targetId: "h_p1", type: "parent-child" },
        { id: "e_h_p_h", sourceId: "h_p1", targetId: "husband", type: "parent-child" },
        { id: "e_couple", sourceId: "husband", targetId: "wife", type: "couple" },
        { id: "e_wife_child", sourceId: "wife", targetId: "prior_child", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes, edges, false);

      const newHusband = result.find((n) => n.id === "husband")!;
      const newWife = result.find((n) => n.id === "wife")!;
      const newPriorChild = result.find((n) => n.id === "prior_child")!;

      expect(newHusband.y).toBeCloseTo(120 + 3 * 120, 1);
      expect(newWife.y).toBeCloseTo(120 + 3 * 120, 1);
      expect(newPriorChild.y).toBeCloseTo(120 + 4 * 120, 1);
    });

    it("T9: derives center from canvasWidth param", () => {
      const nodes: any[] = [{ id: "n1", x: 0, y: 0, type: "male", ...baseNode }];
      const edges: any[] = [];
      const result = computeAutoLayout(nodes, edges, false, undefined, 1200);
      expect(result[0]!.x).toBeCloseTo(600, 1);
    });

    it("T12: asserts compaction remap with gens {0, 2} yields 3 gens {0, 1, 2}, not 2", () => {
      const testNodes: any[] = [
        { id: "parent", x: 0, y: 0, type: "male", ...baseNode },
        { id: "child", x: 0, y: 0, type: "male", ...baseNode },
        { id: "spouse", x: 0, y: 0, type: "female", ...baseNode },
        { id: "s_p", x: 0, y: 0, type: "male", ...baseNode },
        { id: "s_gp", x: 0, y: 0, type: "male", ...baseNode },
      ];
      const testEdges: any[] = [
        { id: "e_pc", sourceId: "parent", targetId: "child", type: "parent-child" },
        { id: "e_c", sourceId: "child", targetId: "spouse", type: "couple" },
        { id: "e_s_gp_p", sourceId: "s_gp", targetId: "s_p", type: "parent-child" },
        { id: "e_s_p_s", sourceId: "s_p", targetId: "spouse", type: "parent-child" },
      ];

      const result = computeAutoLayout(testNodes, testEdges, false);
      const newParent = result.find((n) => n.id === "parent")!;
      const newChild = result.find((n) => n.id === "child")!;

      expect(newParent.y).toBeCloseTo(240, 1);
      expect(newChild.y).toBeCloseTo(360, 1);
    });

    it("F0a (N1): resolveAllCollisions couple cohesion for married-in spouse with parents", () => {
      // Founder A (no parents) married to B (B has parents G1,G2), child E.
      // Force A rightward via collision. B and E must move with A.
      const nodes: any[] = [
        { id: "A", x: 100, y: 120, type: "male", ...baseNode },
        { id: "B", x: 196.8, y: 120, type: "female", ...baseNode },
        { id: "G1", x: 100, y: 0, type: "male", ...baseNode },
        { id: "G2", x: 196.8, y: 0, type: "female", ...baseNode },
        { id: "E", x: 148.4, y: 240, type: "male", ...baseNode },
        // Blocker forcing A right
        { id: "Blocker", x: 90, y: 120, type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_c_ab", sourceId: "A", targetId: "B", type: "couple" },
        { id: "e_pc_g1b", sourceId: "G1", targetId: "B", type: "parent-child" },
        { id: "e_pc_g2b", sourceId: "G2", targetId: "B", type: "parent-child" },
        { id: "e_pc_ae", sourceId: "A", targetId: "E", type: "parent-child" },
        { id: "e_pc_be", sourceId: "B", targetId: "E", type: "parent-child" },
      ];

      const resolved = resolveAllCollisions(nodes, edges);
      const newA = resolved.find((n) => n.id === "A")!;
      const newB = resolved.find((n) => n.id === "B")!;
      const newE = resolved.find((n) => n.id === "E")!;

      // Couple cohesion: A and B distance should remain exactly NODE_GAP
      expect(newB.x - newA.x).toBeCloseTo(96.8, 1);
      // Centering: E should remain centered between A and B
      expect(newE.x).toBeCloseTo((newA.x + newB.x) / 2, 1);
    });

    it("F0b (N1): recenterAllChildren couple cohesion for married-in founder spouse", () => {
      // Child A married to B (B has no parents), child E.
      // recenterAllChildren shifts child A under P1/P2, and B (founder spouse) must move with A.
      const nodes: any[] = [
        { id: "P1", x: 300, y: 0, type: "male", ...baseNode },
        { id: "P2", x: 396.8, y: 0, type: "female", ...baseNode },
        { id: "A", x: 100, y: 120, type: "male", ...baseNode }, // child of P1/P2
        { id: "B", x: 196.8, y: 120, type: "female", ...baseNode }, // founder spouse (no parents)
        { id: "E", x: 148.4, y: 240, type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_pc_p1a", sourceId: "P1", targetId: "A", type: "parent-child" },
        { id: "e_pc_p2a", sourceId: "P2", targetId: "A", type: "parent-child" },
        { id: "e_c_ab", sourceId: "A", targetId: "B", type: "couple" },
        { id: "e_pc_ae", sourceId: "A", targetId: "E", type: "parent-child" },
        { id: "e_pc_be", sourceId: "B", targetId: "E", type: "parent-child" },
      ];

      const resolved = recenterAllChildren(nodes, edges);
      const newA = resolved.find((n) => n.id === "A")!;
      const newB = resolved.find((n) => n.id === "B")!;
      const newE = resolved.find((n) => n.id === "E")!;

      // Couple cohesion: A and B distance should remain exactly NODE_GAP
      expect(newB.x - newA.x).toBeCloseTo(96.8, 1);
      expect(newE.x).toBeCloseTo((newA.x + newB.x) / 2, 1);
    });

    it("F0c (N3/N4): T5 left-push shifts whole group subtree and prevents cross-row collisions", () => {
      // Sibling group 1: P1, P2 (married-in with parents).
      // Sibling group 2: P3.
      // Sibling group 1 is placed, then sibling group 2 left-shifts it.
      // Verify no cross-row overlaps are introduced.
      const nodes: any[] = [
        // Gen 0 parents
        { id: "GP1", x: 100, y: 0, type: "male", ...baseNode },
        { id: "GP2", x: 196.8, y: 0, type: "female", ...baseNode },
        // Gen 1 sib group 1
        { id: "P1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "P2", type: "female", ...baseNode }, // married-in, has parents GP1, GP2
        { id: "P1_child", type: "male", ...baseNode },
        // Gen 1 sib group 2
        { id: "P3", type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_c_p1p2", sourceId: "P1", targetId: "P2", type: "couple" },
        { id: "e_pc_gp1_p2", sourceId: "GP1", targetId: "P2", type: "parent-child" },
        { id: "e_pc_gp2_p2", sourceId: "GP2", targetId: "P2", type: "parent-child" },
        { id: "e_pc_p1_c", sourceId: "P1", targetId: "P1_child", type: "parent-child" },
        { id: "e_pc_p2_c", sourceId: "P2", targetId: "P1_child", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes, edges, false);
      const newP1 = result.find((n) => n.id === "P1")!;
      const newP2 = result.find((n) => n.id === "P2")!;

      // Couple cohesion should be preserved (P1 and P2 not split by shift)
      expect(Math.abs(newP2.x - newP1.x)).toBeCloseTo(96.8, 1);
    });

    it("F0d (T7): resolveAllCollisions resolves 60-node synthetic tree overlaps with zero collisions", () => {
      const nodes: any[] = [];
      const edges: any[] = [];

      // Create 30 couples placed close together on Y=120, but spouses within each couple spaced by NODE_GAP
      for (let i = 0; i < 30; i++) {
        nodes.push(
          { id: `f_${i}`, x: 100 + i * 150, y: 120, type: "male", ...baseNode },
          { id: `m_${i}`, x: 100 + i * 150 + 96.8, y: 120, type: "female", ...baseNode },
        );
        edges.push({ id: `e_couple_${i}`, sourceId: `f_${i}`, targetId: `m_${i}`, type: "couple" });
      }

      const resolved = resolveAllCollisions(nodes, edges);

      // Check that all row collisions are resolved (no overlaps < NODE_GAP)
      const collisions = detectRowCollisions(resolved, 120);
      expect(collisions).toHaveLength(0);
    });

    it("F0e (T8): recenterAllFamilies terminates and converges without infinite loop on conflicting tension", () => {
      // Construct a conflicting tension layout where parents recenter left but children recenter right.
      // Verify recenterAllFamilies terminates within limit.
      const nodes: any[] = [
        { id: "f1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "m1", x: 196.8, y: 120, type: "female", ...baseNode },
        { id: "c1", x: 120, y: 240, type: "male", ...baseNode },
        { id: "c2", x: 300, y: 240, type: "female", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_c_1", sourceId: "f1", targetId: "m1", type: "couple" },
        { id: "e_pc_1", sourceId: "f1", targetId: "c1", type: "parent-child" },
        { id: "e_pc_2", sourceId: "m1", targetId: "c1", type: "parent-child" },
        { id: "e_pc_3", sourceId: "f1", targetId: "c2", type: "parent-child" },
        { id: "e_pc_4", sourceId: "m1", targetId: "c2", type: "parent-child" },
      ];

      const start = Date.now();
      const resolved = recenterAllFamilies(nodes, edges);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(100); // Must not hang/loop infinitely
      const collisions = detectRowCollisions(resolved, 120);
      expect(collisions).toHaveLength(0);
    });

    it("F0f (T13): row tolerance treats pinned nodes 40px apart as 2 distinct rows", () => {
      // Two pinned nodes 40px apart vertically.
      const n1 = { id: "n1", x: 100, y: 100, type: "male" as const, pinned: true, ...baseNode };
      const n2 = { id: "n2", x: 120, y: 140, type: "female" as const, pinned: true, ...baseNode };

      const collisions = detectRowCollisions([n1, n2], 100, 96.8, 20); // pass tolerance = 20
      expect(collisions).toHaveLength(0); // Different rows, so no collision
    });

    it("F0g (T6): groups and orders multiple spouses correctly", () => {
      // Male with 3 spouses (one inverted).
      const nodes: any[] = [
        { id: "husband", type: "male", ...baseNode },
        { id: "wife1", type: "female", ...baseNode },
        { id: "wife2", type: "female", ...baseNode },
        { id: "wife3", type: "female", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "husband", targetId: "wife1", type: "couple" },
        { id: "e2", sourceId: "husband", targetId: "wife2", type: "couple" },
        { id: "e3", sourceId: "husband", targetId: "wife3", type: "couple", inverted: true },
      ];

      const result = computeAutoLayout(nodes, edges, false);
      const hX = result.find((n) => n.id === "husband")!.x;
      const w1X = result.find((n) => n.id === "wife1")!.x;
      const w2X = result.find((n) => n.id === "wife2")!.x;
      const w3X = result.find((n) => n.id === "wife3")!.x;

      // Grouped contiguously: adjacent spacings should be coupleSpacing (96.8) or hSpacing (109)
      const xs = [hX, w1X, w2X, w3X].sort((a, b) => a - b);
      const gaps = [xs[1] - xs[0], xs[2] - xs[1], xs[3] - xs[2]];
      gaps.sort((a, b) => a - b);
      expect(gaps[0]).toBeCloseTo(96.8, 1);
      expect(gaps[1]).toBeCloseTo(110, 1);
      expect(gaps[2]).toBeCloseTo(110, 1);
    });

    it("F0h (T2): getSubtreeWidth Connected Component Traversal for remarriages and wide siblings", () => {
      // 10 siblings should span at least (10-1)*hSpacing = 9 * 110 = 990px.
      const nodes: any[] = [
        { id: "F", type: "male", ...baseNode },
        { id: "M", type: "female", ...baseNode },
      ];
      const edges: any[] = [{ id: "e_c", sourceId: "F", targetId: "M", type: "couple" }];
      for (let i = 0; i < 10; i++) {
        nodes.push({ id: `c_${i}`, type: "male", ...baseNode });
        edges.push(
          { id: `e_pc_f_${i}`, sourceId: "F", targetId: `c_${i}`, type: "parent-child" },
          { id: `e_pc_m_${i}`, sourceId: "M", targetId: `c_${i}`, type: "parent-child" },
        );
      }

      const result = computeAutoLayout(nodes, edges, false);
      const childXs = result
        .filter((n) => n.id.startsWith("c_"))
        .map((n) => n.x)
        .sort((a, b) => a - b);
      const span = childXs[childXs.length - 1] - childXs[0];
      expect(span).toBeGreaterThanOrEqual(990); // 9 * 110 = 990
    });

    it("N6: asserts computeAutoLayout successfully processes large-pedigree.json without overlaps or out-of-bound errors", () => {
      const fixturePath = path.resolve(__dirname, "fixtures/large-pedigree.json");
      const { nodes, edges } = JSON.parse(fs.readFileSync(fixturePath, "utf8"));

      const result = computeAutoLayout(nodes, edges, false);

      // Verify node count is preserved
      expect(result).toHaveLength(55);

      // Verify no overlaps exist on any row
      const distinctYs = Array.from(new Set(result.map((n) => n.y)));
      for (const y of distinctYs) {
        const collisions = detectRowCollisions(result as any, y);
        if (collisions.length > 0) {
          console.log(
            `COLLISIONS N6 at y=${y}:`,
            collisions.map((c) => ({
              left: c.leftNode.id,
              right: c.rightNode.id,
              overlap: c.overlap,
              leftX: c.leftNode.x,
              rightX: c.rightNode.x,
            })),
          );
        }
        expect(collisions).toHaveLength(0);
      }

      // Verify min X coordinate is >= GEN_GRID (120)
      const minX = Math.min(...result.map((n) => n.x));
      expect(minX).toBeGreaterThanOrEqual(120 - 0.05);
    });

    it("B1: findInsertPosition terminates safely without infinite loop on unresolvable collisions", () => {
      const nodes: any[] = [
        { id: "n1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "n2", x: 196.8, y: 120, type: "female", ...baseNode },
        { id: "n3", x: 293.6, y: 120, type: "male", ...baseNode },
      ];
      const edges: any[] = [];
      const resultX = findInsertPosition(nodes, edges, 150, 120);
      expect(resultX).toBeDefined();
      expect(typeof resultX).toBe("number");
    });

    it("B2: initial minX shift in computeAutoLayout excludes pinned nodes from threshold and does not shift them", () => {
      const nodes: any[] = [
        { id: "p1", x: 50, y: 0, type: "male", pinned: true, ...baseNode },
        { id: "c1", x: 60, y: 120, type: "female", ...baseNode },
        { id: "c2", x: 156.8, y: 120, type: "male", ...baseNode },
      ];
      const edges: any[] = [{ id: "e_c", sourceId: "c1", targetId: "c2", type: "couple" }];
      const result = computeAutoLayout(nodes, edges, true);
      const newP1 = result.find((n) => n.id === "p1")!;
      const newC1 = result.find((n) => n.id === "c1")!;
      const newC2 = result.find((n) => n.id === "c2")!;

      // Pinned node remains exactly at x=50
      expect(newP1.x).toBe(50);
      // Unpinned nodes are shifted to at least genGrid (120)
      expect(newC1.x).toBeGreaterThanOrEqual(120);
      expect(newC2.x).toBeGreaterThanOrEqual(120);
    });

    it("B3: founder group placement reserves subtree width to prevent descendant overlaps", () => {
      const nodes: any[] = [
        { id: "F1", type: "male", ...baseNode },
        { id: "M1", type: "female", ...baseNode },
        { id: "C1_1", type: "male", ...baseNode },
        { id: "C1_2", type: "male", ...baseNode },
        { id: "C1_3", type: "male", ...baseNode },
        { id: "F2", type: "male", ...baseNode },
        { id: "M2", type: "female", ...baseNode },
        { id: "C2_1", type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e_c1", sourceId: "F1", targetId: "M1", type: "couple" },
        { id: "e_pc1_1", sourceId: "F1", targetId: "C1_1", type: "parent-child" },
        { id: "e_pc1_2", sourceId: "F1", targetId: "C1_2", type: "parent-child" },
        { id: "e_pc1_3", sourceId: "F1", targetId: "C1_3", type: "parent-child" },
        { id: "e_c2", sourceId: "F2", targetId: "M2", type: "couple" },
        { id: "e_pc2_1", sourceId: "F2", targetId: "C2_1", type: "parent-child" },
      ];
      const result = computeAutoLayout(nodes, edges, false);

      const f1 = result.find((n) => n.id === "F1")!;
      const m1 = result.find((n) => n.id === "M1")!;
      const f2 = result.find((n) => n.id === "F2")!;
      const m2 = result.find((n) => n.id === "M2")!;

      const center1 = (f1.x + m1.x) / 2;
      const center2 = (f2.x + m2.x) / 2;
      expect(Math.abs(center2 - center1)).toBeGreaterThanOrEqual(1.5 * NODE_GAP);
    });

    it("B4: getRowTolerance delta floor of 20px prevents jitter from collapsing row tolerance", () => {
      const nodes: any[] = [
        { id: "n1", x: 100, y: 100, type: "male", ...baseNode },
        { id: "n2", x: 200, y: 100.5, type: "female", ...baseNode },
        { id: "n3", x: 300, y: 140, type: "male", ...baseNode },
      ];
      const tol = getRowTolerance(nodes);
      expect(tol).toBeGreaterThanOrEqual(15);
      expect(tol).toBeLessThan(30);
    });

    it("B5: recenterAllFamilies terminates and converges cleanly on period-3 limit cycle conflict", () => {
      const nodes: any[] = [
        { id: "n0", x: 200, y: 0, type: "male", ...baseNode },
        { id: "n1", x: 300, y: 120, type: "male", ...baseNode },
        { id: "n2", x: 250, y: 240, type: "male", ...baseNode },
        { id: "n3", x: 350, y: 360, type: "male", ...baseNode },
        { id: "n4", x: 280, y: 480, type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "n0", targetId: "n1", type: "parent-child" },
        { id: "e2", sourceId: "n1", targetId: "n2", type: "parent-child" },
        { id: "e3", sourceId: "n2", targetId: "n3", type: "parent-child" },
        { id: "e4", sourceId: "n3", targetId: "n4", type: "parent-child" },
      ];
      const start = Date.now();
      const result = recenterAllFamilies(nodes, edges);
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(100);
      expect(result).toHaveLength(5);
    });

    it("B6: swapCouplePartners sorts remarriage spouses so the remarried node is in the middle", () => {
      const nodes: any[] = [
        { id: "husband", x: 100, y: 120, type: "male", ...baseNode },
        { id: "wife1", x: 200, y: 120, type: "female", ...baseNode },
        { id: "wife2", x: 300, y: 120, type: "female", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "husband", targetId: "wife1", type: "couple" },
        { id: "e2", sourceId: "husband", targetId: "wife2", type: "couple" },
      ];
      const result = swapCouplePartners(nodes, edges);
      const newH = result.find((n) => n.id === "husband")!;
      const newW1 = result.find((n) => n.id === "wife1")!;
      const newW2 = result.find((n) => n.id === "wife2")!;

      expect(newH.x).toBe(200);
      expect(newW1.x).toBe(100);
      expect(newW2.x).toBe(300);
    });

    it("B8 (F0i): collectSubtree default glues consanguineous couple (both have parents) on collision shift", () => {
      const nodes: any[] = [
        { id: "A", x: 100, y: 0, type: "male", ...baseNode },
        { id: "B", x: 196.8, y: 0, type: "female", ...baseNode },
        { id: "D", x: 500, y: 0, type: "male", ...baseNode },
        { id: "E", x: 596.8, y: 0, type: "female", ...baseNode },
        { id: "C1", x: 250, y: 120, type: "male", ...baseNode },
        { id: "C2", x: 540, y: 120, type: "female", ...baseNode },
        { id: "F", x: 395, y: 240, type: "unknown", ...baseNode },
        { id: "Blk", x: 240, y: 120, type: "male", ...baseNode },
      ];
      const edges: any[] = [
        { id: "c_ab", sourceId: "A", targetId: "B", type: "couple" },
        { id: "pc_a_c1", sourceId: "A", targetId: "C1", type: "parent-child" },
        { id: "pc_b_c1", sourceId: "B", targetId: "C1", type: "parent-child" },
        { id: "c_de", sourceId: "D", targetId: "E", type: "couple" },
        { id: "pc_d_c2", sourceId: "D", targetId: "C2", type: "parent-child" },
        { id: "pc_e_c2", sourceId: "E", targetId: "C2", type: "parent-child" },
        { id: "c_cons", sourceId: "C1", targetId: "C2", type: "consanguinity" },
        { id: "pc_c1_f", sourceId: "C1", targetId: "F", type: "parent-child" },
        { id: "pc_c2_f", sourceId: "C2", targetId: "F", type: "parent-child" },
      ];
      const resolved = resolveAllCollisions(nodes, edges);
      const nC1 = resolved.find((n) => n.id === "C1")!;
      const nC2 = resolved.find((n) => n.id === "C2")!;
      const nF = resolved.find((n) => n.id === "F")!;

      // Couple glue: they must shift together, so their initial gap of 290 is preserved
      expect(nC2.x - nC1.x).toBeCloseTo(290, 1);
      expect(nF.x).toBeGreaterThan(Math.min(nC1.x, nC2.x));
      expect(nF.x).toBeLessThan(Math.max(nC1.x, nC2.x));
    });

    it("B9 (T1.6): computeAutoLayout places MZ and DZ twins at their correct spacing gaps", () => {
      // 1 father, 1 mother, 2 MZ twins, 2 DZ twins
      const nodes: any[] = [
        { id: "father", x: 100, y: 0, type: "male" },
        { id: "mother", x: 200, y: 0, type: "female" },
        { id: "mz1", x: 0, y: 120, type: "male" },
        { id: "mz2", x: 0, y: 120, type: "female" },
        { id: "dz1", x: 0, y: 120, type: "male" },
        { id: "dz2", x: 0, y: 120, type: "female" },
      ];
      const edges: any[] = [
        { id: "c1", sourceId: "father", targetId: "mother", type: "couple" },
        // MZ twin group 1 (mono)
        { id: "pc1", sourceId: "father", targetId: "mz1", type: "parent-child", twinGroup: "tg1", twinType: "m" },
        { id: "pc2", sourceId: "mother", targetId: "mz1", type: "parent-child", twinGroup: "tg1", twinType: "m" },
        { id: "pc3", sourceId: "father", targetId: "mz2", type: "parent-child", twinGroup: "tg1", twinType: "m" },
        { id: "pc4", sourceId: "mother", targetId: "mz2", type: "parent-child", twinGroup: "tg1", twinType: "m" },
        // DZ twin group 2 (dizygotic)
        { id: "pc5", sourceId: "father", targetId: "dz1", type: "parent-child", twinGroup: "tg2", twinType: "d" },
        { id: "pc6", sourceId: "mother", targetId: "dz1", type: "parent-child", twinGroup: "tg2", twinType: "d" },
        { id: "pc7", sourceId: "father", targetId: "dz2", type: "parent-child", twinGroup: "tg2", twinType: "d" },
        { id: "pc8", sourceId: "mother", targetId: "dz2", type: "parent-child", twinGroup: "tg2", twinType: "d" },
      ];

      const result = computeAutoLayout(nodes, edges, false) as PedigreeNode[];
      const r_mz1 = result.find((n) => n.id === "mz1")!;
      const r_mz2 = result.find((n) => n.id === "mz2")!;
      const r_dz1 = result.find((n) => n.id === "dz1")!;
      const r_dz2 = result.find((n) => n.id === "dz2")!;

      // Verify twins are adjacent and spaced correctly
      const mzGap = Math.abs(r_mz1.x - r_mz2.x);
      const dzGap = Math.abs(r_dz1.x - r_dz2.x);

      expect(mzGap).toBeCloseTo(NODE_SIZE * 0.55, 1);
      expect(dzGap).toBeCloseTo(NODE_SIZE * 0.8, 1);
    });
  });

  describe("buildGenerations cycle resolution", () => {
    it("clamps generations to a maximum of 3 when a cycle is detected", () => {
      const nodes: any[] = [{ id: "A" }, { id: "B" }];
      const edges: any[] = [
        { id: "e1", sourceId: "A", targetId: "B", type: "parent-child" },
        { id: "e2", sourceId: "B", targetId: "A", type: "parent-child" }, // Cycle
      ];

      const genMap = buildGenerations(nodes, edges);

      // The maximum generation index should be clamped to at most 3
      for (const gen of genMap.values()) {
        expect(gen).toBeLessThanOrEqual(3);
      }
    });
  });

  describe("swapCouplePartners same-sex & unknown couples support", () => {
    it("swaps same-sex partners to maintain correct left-right order", () => {
      const nodes: any[] = [
        { id: "A", type: "male", x: 100, y: 120 },
        { id: "B", type: "male", x: 50, y: 120 }, // out of order relative to e1 source/target
      ];
      const edges: any[] = [{ id: "e1", sourceId: "A", targetId: "B", type: "couple", inverted: false }];

      const swapped = swapCouplePartners(nodes, edges);
      const resA = swapped.find((n) => n.id === "A")!;
      const resB = swapped.find((n) => n.id === "B")!;

      // A (source) should end up on the left of B (target) since inverted: false
      expect(resA.x).toBeLessThan(resB.x);
    });

    it("swaps unknown gender partners to maintain correct left-right order", () => {
      const nodes: any[] = [
        { id: "A", type: "unknown", x: 100, y: 120 },
        { id: "B", type: "unknown", x: 50, y: 120 },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "A", targetId: "B", type: "couple", inverted: true }, // inverted: true
      ];

      const swapped = swapCouplePartners(nodes, edges);
      const resA = swapped.find((n) => n.id === "A")!;
      const resB = swapped.find((n) => n.id === "B")!;

      // B (target) should end up on the left of A (source) since inverted: true
      expect(resB.x).toBeLessThan(resA.x);
    });
  });

  describe("resolveAndRecenter couple inversion with excluded nodes", () => {
    const couple = (pinned: boolean): LayoutNode[] => [
      { id: "A", type: "male", x: 100, y: 120, pinned },
      { id: "B", type: "female", x: 100 + NODE_GAP, y: 120 },
    ];
    const invertedEdge: EdgeSubset[] = [{ id: "e1", sourceId: "A", targetId: "B", type: "couple", inverted: true }];

    it("still swaps an unpinned couple that the caller keeps still (toggle couple inversion)", () => {
      // Toggling inversion passes both partners as excluded so the couple does not drift,
      // and relies on the partner swap to flip them.
      const result = resolveAndRecenter(couple(false), invertedEdge, new Set(["A", "B"]));
      const a = result.find((n) => n.id === "A")!;
      const b = result.find((n) => n.id === "B")!;
      expect(b.x).toBeLessThan(a.x);
    });

    it("does not swap a couple when one partner is pinned", () => {
      const result = resolveAndRecenter(couple(true), invertedEdge, new Set(["A"]));
      expect(result.find((n) => n.id === "A")!.x).toBe(100);
    });
  });

  describe("layout quality assertions", () => {
    it("asserts that computeAutoLayout produces zero collisions on a standard structure", () => {
      const nodes: any[] = [
        { id: "father", type: "male", ...baseNode },
        { id: "mother", type: "female", ...baseNode },
        { id: "child1", type: "male", ...baseNode },
        { id: "child2", type: "female", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "father", targetId: "mother", type: "couple" },
        { id: "e2", sourceId: "father", targetId: "child1", type: "parent-child" },
        { id: "e3", sourceId: "mother", targetId: "child1", type: "parent-child" },
        { id: "e4", sourceId: "father", targetId: "child2", type: "parent-child" },
        { id: "e5", sourceId: "mother", targetId: "child2", type: "parent-child" },
      ];

      const result = computeAutoLayout(nodes, edges, false);
      const quality = evaluateLayoutQuality(result, edges);
      expect(quality.collisionCount).toBe(0);
      expect(quality.centeringDeviation).toBeCloseTo(55, 1);
    });
  });

  describe("double-pinned conflicts & couple tearing", () => {
    it("does not throw PinnedBlockConflictError when two pinned blocks collide, but degrades gracefully", () => {
      const nodes: any[] = [
        { id: "A", x: 100, y: 120, pinned: true, ...baseNode },
        { id: "B", x: 120, y: 120, pinned: true, ...baseNode },
      ];
      const edges: any[] = [];

      let result: any[] = [];
      expect(() => {
        result = resolveAllCollisions(nodes, edges, new Set(), 96.8, 120, new Map());
      }).not.toThrow();
      expect(result.find((n) => n.id === "A")!.x).toBe(100);
      expect(result.find((n) => n.id === "B")!.x).toBe(120);
    });

    it("prevents couple tearing by keeping spouses glued recursively to pinned nodes", () => {
      const nodes: any[] = [
        { id: "A", x: 100, y: 120, pinned: true, ...baseNode },
        { id: "B", x: 196.8, y: 120, ...baseNode }, // spouse of A (not pinned but glued)
        { id: "C", x: 180, y: 120, ...baseNode }, // collides with B
      ];
      const edges: any[] = [{ id: "e1", sourceId: "A", targetId: "B", type: "couple" }];

      const result = resolveAllCollisions(nodes, edges, new Set(), 96.8, 120, new Map());
      const resA = result.find((n) => n.id === "A")!;
      const resB = result.find((n) => n.id === "B")!;
      const resC = result.find((n) => n.id === "C")!;

      // A & B should remain at their original positions
      expect(resA.x).toBe(100);
      expect(resB.x).toBe(196.8);
      // C should be pushed to the right of B since A and B are glued and pinned
      expect(resC.x).toBeCloseTo(293.6, 1);
    });

    it("collectSubtree with anchorMarriedIn includes spouses and descendants", () => {
      const nodes: any[] = [
        { id: "A" },
        { id: "B" }, // spouse of A
        { id: "C" }, // child of A/B
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "A", targetId: "B", type: "couple" },
        { id: "e2", sourceId: "A", targetId: "C", type: "parent-child" },
        { id: "e3", sourceId: "B", targetId: "C", type: "parent-child" },
      ];
      const adj = buildAdjacency(nodes, edges);
      const subtree = collectSubtree("A", adj, undefined, { anchorMarriedIn: true });

      expect(subtree.has("A")).toBe(true);
      expect(subtree.has("B")).toBe(true);
      expect(subtree.has("C")).toBe(true);
    });

    it("minimizes crossings by adjacent-swapping sibling groups to resolve [A1,A2,B2,B1] crossing", () => {
      const nodes: any[] = [
        // Family B (left side parents, but initial children placed on the right)
        { id: "B_father", x: 100, y: 0, type: "male", pinned: true, ...baseNode },
        { id: "B_mother", x: 200, y: 0, type: "female", pinned: true, ...baseNode },
        // Family A (right side parents, but initial children placed on the left)
        { id: "A_father", x: 300, y: 0, type: "male", pinned: true, ...baseNode },
        { id: "A_mother", x: 400, y: 0, type: "female", pinned: true, ...baseNode },

        // Children of A (family A: parents at 350 center, initially at 100, 200)
        { id: "A1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "A2", x: 200, y: 120, type: "female", ...baseNode },
        // Children of B (family B: parents at 150 center, initially at 300, 400)
        { id: "B1", x: 300, y: 120, type: "male", ...baseNode },
        { id: "B2", x: 400, y: 120, type: "female", ...baseNode },
      ];

      const edges: any[] = [
        { id: "eB", sourceId: "B_father", targetId: "B_mother", type: "couple" },
        { id: "eB_c1", sourceId: "B_father", targetId: "B1", type: "parent-child" },
        { id: "eB_c2", sourceId: "B_mother", targetId: "B1", type: "parent-child" },
        { id: "eB_c3", sourceId: "B_father", targetId: "B2", type: "parent-child" },
        { id: "eB_c4", sourceId: "B_mother", targetId: "B2", type: "parent-child" },

        { id: "eA", sourceId: "A_father", targetId: "A_mother", type: "couple" },
        { id: "eA_c1", sourceId: "A_father", targetId: "A1", type: "parent-child" },
        { id: "eA_c2", sourceId: "A_mother", targetId: "A1", type: "parent-child" },
        { id: "eA_c3", sourceId: "A_father", targetId: "A2", type: "parent-child" },
        { id: "eA_c4", sourceId: "A_mother", targetId: "A2", type: "parent-child" },
      ];

      const genOf = new Map<string, number>([
        ["B_father", 0],
        ["B_mother", 0],
        ["A_father", 0],
        ["A_mother", 0],
        ["A1", 1],
        ["A2", 1],
        ["B1", 1],
        ["B2", 1],
      ]);

      const minimized = minimizeCrossings(nodes, edges, genOf);
      const resB1 = minimized.find((n) => n.id === "B1")!;
      const resA1 = minimized.find((n) => n.id === "A1")!;

      // Cluster B [B1, B2] should be swapped to the left of Cluster A [A1, A2] to resolve crossings
      expect(resB1.x).toBeLessThan(resA1.x);
    });

    it("verifies swapCouplePartners remarriage middle sorting does not conflict with minimizeCrossings", () => {
      const nodes: any[] = [
        { id: "husband", x: 100, y: 120, type: "male", ...baseNode },
        { id: "wife1", x: 200, y: 120, type: "female", ...baseNode },
        { id: "wife2", x: 300, y: 120, type: "female", ...baseNode },
      ];
      const edges: any[] = [
        { id: "e1", sourceId: "husband", targetId: "wife1", type: "couple" },
        { id: "e2", sourceId: "husband", targetId: "wife2", type: "couple" },
      ];

      const genOf = new Map<string, number>([
        ["husband", 1],
        ["wife1", 1],
        ["wife2", 1],
      ]);

      const swapped = swapCouplePartners(nodes, edges);
      const resH = swapped.find((n) => n.id === "husband")!;
      expect(resH.x).toBe(200);

      const minimized = minimizeCrossings(swapped, edges, genOf);
      const finalH = minimized.find((n) => n.id === "husband")!;
      expect(finalH.x).toBe(200);
    });

    it("evaluates cost-aware inversion correctly based on parents' X coordinates", () => {
      const nodes: any[] = [
        { id: "father", type: "male", x: 150, y: 120, ...baseNode },
        { id: "mother", type: "female", x: 250, y: 120, ...baseNode },
        // father's parents on the right (avg X = 300)
        { id: "f_gpf", x: 300, y: 0, ...baseNode },
        // mother's parents on the left (avg X = 100)
        { id: "m_gpf", x: 100, y: 0, ...baseNode },
      ];
      const parentsOf = new Map<string, string[]>([
        ["father", ["f_gpf"]],
        ["mother", ["m_gpf"]],
      ]);
      const childrenOf = new Map<string, string[]>();
      const nodeMap = new Map<string, any>(nodes.map((n) => [n.id, n]));

      // Since father's parents are on the right (300) and mother's parents are on the left (100),
      // we want the father (male) on the right and the mother (female) on the left to avoid crossings.
      // So evaluateCostAwareInversion should return true (inverted).
      const inverted = evaluateCostAwareInversion("father", "mother", nodeMap, parentsOf, childrenOf);
      expect(inverted).toBe(true);

      // If father's parents were on the left and mother's parents on the right, it should be normal (false)
      nodeMap.get("f_gpf").x = 100;
      nodeMap.get("m_gpf").x = 300;
      const normal = evaluateCostAwareInversion("father", "mother", nodeMap, parentsOf, childrenOf);
      expect(normal).toBe(false);
    });
    it("degrades gracefully and does not throw PinnedBlockConflictError during pinned node conflicts", () => {
      const nodes: PedigreeNode[] = [
        { id: "n1", x: 100, y: 120, type: "male", pinned: true, ...baseNode },
        { id: "n2", x: 120, y: 120, type: "female", pinned: true, ...baseNode },
      ];
      const edges: PedigreeEdge[] = [];

      // With a nodeGap of 96.8, n1 (100) and n2 (120) are in collision but both are pinned.
      // resolveAllCollisions would throw PinnedBlockConflictError if uncaught.
      // It should now catch it and degrade gracefully by returning the nodes array.
      let result: any[] = [];
      expect(() => {
        result = resolveAllCollisions(nodes, edges, new Set(["n1", "n2"]));
      }).not.toThrow();

      expect(result).toHaveLength(2);
      expect(result.find((n) => n.id === "n1")!.x).toBe(100);
      expect(result.find((n) => n.id === "n2")!.x).toBe(120);
    });

    it("sanitizes NaN and Infinite coordinates prior to snapping", () => {
      const nodes: PedigreeNode[] = [
        { id: "n1", x: NaN, y: 120, type: "male", ...baseNode },
        { id: "n2", x: 100, y: Infinity, type: "female", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [];

      const result = resolveAllCollisions(nodes, edges);
      expect(result).toHaveLength(2);
      expect(isFinite(result[0]!.x)).toBe(true);
      expect(isFinite(result[0]!.y)).toBe(true);
      expect(isFinite(result[1]!.x)).toBe(true);
      expect(isFinite(result[1]!.y)).toBe(true);
    });

    it("breaks dependency cycles in buildGenerations without crashing or defaulting to arbitrary clamp", () => {
      const nodes: PedigreeNode[] = [
        { id: "n1", x: 100, y: 120, type: "male", ...baseNode },
        { id: "n2", x: 200, y: 120, type: "female", ...baseNode },
        { id: "n3", x: 300, y: 120, type: "female", ...baseNode },
      ];

      // Cycle: n1 -> n2 -> n3 -> n1
      const edges: PedigreeEdge[] = [
        { id: "e1", sourceId: "n1", targetId: "n2", type: "parent-child" },
        { id: "e2", sourceId: "n2", targetId: "n3", type: "parent-child" },
        { id: "e3", sourceId: "n3", targetId: "n1", type: "parent-child" },
      ];

      let genMap: Map<string, number> = new Map();
      expect(() => {
        genMap = buildGenerations(nodes, edges);
      }).not.toThrow();

      expect(genMap.size).toBe(3);
      expect(genMap.get("n1")).toBeDefined();
      expect(genMap.get("n2")).toBeDefined();
      expect(genMap.get("n3")).toBeDefined();
    });

    it("does not detach married-in founders or collapse couples when recentering a multi-generation pedigree", () => {
      // Exact 6-generation topology from adding child VI:1 + partner V:2 to V:1:
      // I:1+I:2 -> II:1, I:3+I:4 -> II:2, II:1+II:2 -> III:2,
      // III:1+III:2 -> IV:1, IV:1+IV:2 -> V:1, V:1+V:2 -> VI:1.
      const nodes: PedigreeNode[] = [
        { id: "I1", x: 361.2, y: 120, type: "male", ...baseNode },
        { id: "I2", x: 458, y: 120, type: "female", ...baseNode },
        { id: "I3", x: 554.8, y: 120, type: "male", ...baseNode },
        { id: "I4", x: 651.6, y: 120, type: "female", ...baseNode },
        { id: "II1", x: 506.4, y: 240, type: "male", ...baseNode },
        { id: "II2", x: 603.2, y: 240, type: "female", ...baseNode },
        { id: "III1", x: 458, y: 360, type: "male", ...baseNode },
        { id: "III2", x: 554.8, y: 360, type: "female", ...baseNode },
        { id: "IV1", x: 458, y: 480, type: "male", ...baseNode },
        { id: "IV2", x: 554.8, y: 480, type: "female", ...baseNode },
        { id: "V1", x: 458, y: 600, type: "male", ...baseNode },
        { id: "V2", x: 554.8, y: 600, type: "female", ...baseNode },
        { id: "VI1", x: 506.4, y: 720, type: "unknown", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "c1", sourceId: "I1", targetId: "I2", type: "couple" },
        { id: "c2", sourceId: "I3", targetId: "I4", type: "couple" },
        { id: "p1", sourceId: "I1", targetId: "II1", type: "parent-child" },
        { id: "p2", sourceId: "I2", targetId: "II1", type: "parent-child" },
        { id: "p3", sourceId: "I3", targetId: "II2", type: "parent-child" },
        { id: "p4", sourceId: "I4", targetId: "II2", type: "parent-child" },
        { id: "c3", sourceId: "II1", targetId: "II2", type: "couple" },
        { id: "p5", sourceId: "II1", targetId: "III2", type: "parent-child" },
        { id: "p6", sourceId: "II2", targetId: "III2", type: "parent-child" },
        { id: "c4", sourceId: "III1", targetId: "III2", type: "couple" },
        { id: "p7", sourceId: "III1", targetId: "IV1", type: "parent-child" },
        { id: "p8", sourceId: "III2", targetId: "IV1", type: "parent-child" },
        { id: "c5", sourceId: "IV1", targetId: "IV2", type: "couple" },
        { id: "p9", sourceId: "IV1", targetId: "V1", type: "parent-child" },
        { id: "p10", sourceId: "IV2", targetId: "V1", type: "parent-child" },
        { id: "c6", sourceId: "V1", targetId: "V2", type: "couple" },
        { id: "p11", sourceId: "V1", targetId: "VI1", type: "parent-child" },
        { id: "p12", sourceId: "V2", targetId: "VI1", type: "parent-child" },
      ];

      const result = resolveAndRecenter(nodes, edges);
      const byId = new Map(result.map((n) => [n.id, n]));

      // Married-in founders must remain rigidly spaced from their spouses without collapsing or stretching
      expect(Math.abs(byId.get("III2")!.x - byId.get("III1")!.x)).toBeCloseTo(NODE_GAP, 1);
      expect(Math.abs(byId.get("IV2")!.x - byId.get("IV1")!.x)).toBeCloseTo(NODE_GAP, 1);
      expect(Math.abs(byId.get("V2")!.x - byId.get("V1")!.x)).toBeCloseTo(NODE_GAP, 1);
      expect(byId.get("V1")!.x).toBeLessThan(byId.get("V2")!.x);
    });

    it("separates two couple partners starting at the exact same x coordinate in resolveAllCollisions", () => {
      const nodes: PedigreeNode[] = [
        { id: "p1", x: 300, y: 240, type: "male", ...baseNode },
        { id: "p2", x: 300, y: 240, type: "female", ...baseNode },
        { id: "c1", x: 300, y: 360, type: "unknown", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "e_c", sourceId: "p1", targetId: "p2", type: "couple" },
        { id: "e_pc1", sourceId: "p1", targetId: "c1", type: "parent-child" },
        { id: "e_pc2", sourceId: "p2", targetId: "c1", type: "parent-child" },
      ];

      const result = resolveAllCollisions(nodes, edges);
      const p1 = result.find((n) => n.id === "p1")!;
      const p2 = result.find((n) => n.id === "p2")!;

      expect(Math.abs(p2.x - p1.x)).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
    });

    it("keeps existing remarriage family aligned and shifts outer partner when adding a child to the other marriage", () => {
      // Exact 7-generation remarriage topology:
      // I:1+I:2 -> II:2, II:4; II:1+II:2 -> III:1; II:3+II:4 -> III:2;
      // III:1 == III:2 -> IV:2 (remarried to IV:1 on left and IV:3 on right);
      // IV:1+IV:2 -> V:1; V:1+V:2 -> VI:1; VI:1+VI:2 -> VII:1.
      // Adding child V:3 to (IV:2, IV:3) should place V:3 right of V:2 and move IV:3 right
      // so both drop lines (IV:1-IV:2 -> V:1 and IV:2-IV:3 -> V:3) stay straight.
      const baseNodes: PedigreeNode[] = [
        { id: "I1", x: 500, y: 0, type: "male", ...baseNode },
        { id: "I2", x: 800, y: 0, type: "female", ...baseNode },
        { id: "II1", x: 380, y: 120, type: "male", ...baseNode },
        { id: "II2", x: 476.8, y: 120, type: "female", ...baseNode },
        { id: "II3", x: 750, y: 120, type: "male", ...baseNode },
        { id: "II4", x: 846.8, y: 120, type: "female", ...baseNode },
        { id: "III1", x: 428.4, y: 240, type: "male", ...baseNode },
        { id: "III2", x: 798.4, y: 240, type: "female", ...baseNode },
        { id: "IV1", x: 448.6, y: 360, type: "male", ...baseNode },
        { id: "IV2", x: 613.4, y: 360, type: "female", ...baseNode },
        { id: "IV3", x: 758.4, y: 360, type: "male", ...baseNode },
        { id: "V1", x: 531, y: 480, type: "male", ...baseNode },
        { id: "V2", x: 627.8, y: 480, type: "female", ...baseNode },
        { id: "VI1", x: 579.4, y: 600, type: "male", ...baseNode },
        { id: "VI2", x: 676.2, y: 600, type: "female", ...baseNode },
        { id: "VII1", x: 627.8, y: 720, type: "unknown", ...baseNode },
      ];
      const baseEdges: PedigreeEdge[] = [
        { id: "c_i", sourceId: "I1", targetId: "I2", type: "couple" },
        { id: "p_ii2_1", sourceId: "I1", targetId: "II2", type: "parent-child" },
        { id: "p_ii2_2", sourceId: "I2", targetId: "II2", type: "parent-child" },
        { id: "p_ii4_1", sourceId: "I1", targetId: "II4", type: "parent-child" },
        { id: "p_ii4_2", sourceId: "I2", targetId: "II4", type: "parent-child" },
        { id: "c_ii12", sourceId: "II1", targetId: "II2", type: "couple" },
        { id: "c_ii34", sourceId: "II3", targetId: "II4", type: "couple" },
        { id: "p_iii1_1", sourceId: "II1", targetId: "III1", type: "parent-child" },
        { id: "p_iii1_2", sourceId: "II2", targetId: "III1", type: "parent-child" },
        { id: "p_iii2_1", sourceId: "II3", targetId: "III2", type: "parent-child" },
        { id: "p_iii2_2", sourceId: "II4", targetId: "III2", type: "parent-child" },
        { id: "c_iii", sourceId: "III1", targetId: "III2", type: "consanguinity" },
        { id: "p_iv2_1", sourceId: "III1", targetId: "IV2", type: "parent-child" },
        { id: "p_iv2_2", sourceId: "III2", targetId: "IV2", type: "parent-child" },
        { id: "c_iv12", sourceId: "IV1", targetId: "IV2", type: "couple" },
        { id: "c_iv23", sourceId: "IV2", targetId: "IV3", type: "couple" },
        { id: "p_v1_1", sourceId: "IV1", targetId: "V1", type: "parent-child" },
        { id: "p_v1_2", sourceId: "IV2", targetId: "V1", type: "parent-child" },
        { id: "c_v12", sourceId: "V1", targetId: "V2", type: "couple" },
        { id: "p_vi1_1", sourceId: "V1", targetId: "VI1", type: "parent-child" },
        { id: "p_vi1_2", sourceId: "V2", targetId: "VI1", type: "parent-child" },
        { id: "c_vi12", sourceId: "VI1", targetId: "VI2", type: "couple" },
        { id: "p_vii1_1", sourceId: "VI1", targetId: "VII1", type: "parent-child" },
        { id: "p_vii1_2", sourceId: "VI2", targetId: "VII1", type: "parent-child" },
      ];

      // Add V:3 as child of (IV:2, IV:3) using computeNewChildX (same path as addContextNode)
      const iv2Before = baseNodes.find((n) => n.id === "IV2")!;
      const iv3Before = baseNodes.find((n) => n.id === "IV3")!;
      const childX = computeNewChildX(baseNodes, baseEdges, iv2Before, iv3Before, 480, NODE_GAP, 120);
      expect(childX).toBeCloseTo(627.8 + NODE_GAP, 1);

      const v3: PedigreeNode = { id: "V3", x: childX, y: 480, type: "unknown", ...baseNode };
      const allNodes = [...baseNodes, v3];
      const allEdges: PedigreeEdge[] = [
        ...baseEdges,
        { id: "p_v3_1", sourceId: "IV2", targetId: "V3", type: "parent-child" },
        { id: "p_v3_2", sourceId: "IV3", targetId: "V3", type: "parent-child" },
      ];
      const genIndexOf = buildGenerations(allNodes, allEdges);
      const afterCollisions = resolveAllCollisions(allNodes, allEdges, undefined, NODE_GAP, 120, genIndexOf);
      const result = recenterAllFamilies(afterCollisions, allEdges, undefined, NODE_GAP, 120, genIndexOf);
      const byId = new Map(result.map((n) => [n.id, n]));

      const iv1 = byId.get("IV1")!;
      const iv2 = byId.get("IV2")!;
      const iv3 = byId.get("IV3")!;
      const v1 = byId.get("V1")!;
      const v2 = byId.get("V2")!;
      const resV3 = byId.get("V3")!;

      // Remarried parent IV:2 stays between IV:1 and IV:3
      expect(iv1.x).toBeLessThan(iv2.x);
      expect(iv2.x).toBeLessThan(iv3.x);

      // Existing family (IV:1-IV:2 -> V:1) keeps straight vertical drop link and V:1/V:2 don't shift
      expect((iv1.x + iv2.x) / 2).toBeCloseTo(v1.x, 1);
      expect(v1.x).toBeCloseTo(531, 1);
      expect(v2.x).toBeCloseTo(627.8, 1);

      // New family (IV:2-IV:3 -> V:3) moves IV:3 right so drop link to V:3 is straight too
      expect((iv2.x + iv3.x) / 2).toBeCloseTo(resV3.x, 1);
      expect(resV3.x - v2.x).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
    });

    it("deduplicates partner edges in computeNewChildX and preserves double-remarried parents in recenterParents", () => {
      const p1: PedigreeNode = { id: "p1", x: 300, y: 120, type: "male", ...baseNode };
      const p2: PedigreeNode = { id: "p2", x: 396.8, y: 120, type: "female", ...baseNode };
      const blocker: PedigreeNode = { id: "b", x: 348.4, y: 240, type: "unknown", ...baseNode };
      // Duplicate couple edges between the same pair must NOT falsely trigger remarriage shifting
      const dupEdges: PedigreeEdge[] = [
        { id: "e1", sourceId: "p1", targetId: "p2", type: "couple" },
        { id: "e2", sourceId: "p2", targetId: "p1", type: "couple" },
      ];
      expect(computeNewChildX([p1, p2, blocker], dupEdges, p1, p2, 240, NODE_GAP, 120)).toBeCloseTo(348.4, 1);

      // Double remarriage: both p1 and p2 have another partner; recenterParents keeps both in place
      const nodes: PedigreeNode[] = [
        { id: "s0", x: 200, y: 120, type: "female", ...baseNode },
        { id: "p1", x: 300, y: 120, type: "male", ...baseNode },
        { id: "p2", x: 440, y: 120, type: "female", ...baseNode },
        { id: "s3", x: 540, y: 120, type: "male", ...baseNode },
        { id: "c", x: 500, y: 240, type: "unknown", ...baseNode },
      ];
      const edges: PedigreeEdge[] = [
        { id: "c0", sourceId: "s0", targetId: "p1", type: "couple" },
        { id: "c1", sourceId: "p1", targetId: "p2", type: "couple" },
        { id: "c2", sourceId: "p2", targetId: "s3", type: "couple" },
        { id: "pc1", sourceId: "p1", targetId: "c", type: "parent-child" },
        { id: "pc2", sourceId: "p2", targetId: "c", type: "parent-child" },
      ];
      const res = recenterParents(nodes, edges, ["p1", "p2"], ["c"]);
      expect(res.find((n) => n.id === "p1")!.x).toBeCloseTo(300, 1);
      expect(res.find((n) => n.id === "p2")!.x).toBeCloseTo(440, 1);
    });
  });

  describe("multi-loop 4+ gen consanguineous fixture", () => {
    it("lays out same-row uncle-niece couple without row overlaps or oscillation blow-up", () => {
      const fixtureNodes = multiloopFixture.nodes as PedigreeNode[];
      const fixtureEdges = (
        multiloopFixture.edges as Array<{ id: string; type: string; sourceId: string; targetId: string }>
      ).map((e) => toDomainEdge(e as Parameters<typeof toDomainEdge>[0]));

      const laidOut = computeAutoLayout(fixtureNodes, fixtureEdges, false);
      const genOf = buildGenerations(laidOut, fixtureEdges);
      const resolved = resolveAndRecenter(laidOut, fixtureEdges, undefined, genOf);
      const byId = new Map(resolved.map((n) => [n.id, n]));

      expect(resolved).toHaveLength(fixtureNodes.length);

      // Uncle-niece couple (G1_U + G2_N) shares the same horizontal row and rigid couple gap
      const uncle = byId.get("G1_U")!;
      const niece = byId.get("G2_N")!;
      expect(uncle.y).toBe(niece.y);
      expect(Math.abs(uncle.x - niece.x)).toBeGreaterThanOrEqual(NODE_GAP - 0.5);

      // Zero row collisions across all generation rows
      const rows = new Map<number, PedigreeNode[]>();
      for (const n of resolved) {
        const g = genOf.get(n.id) ?? 0;
        if (!rows.has(g)) rows.set(g, []);
        rows.get(g)!.push(n);
      }
      for (const rowNodes of rows.values()) {
        expect(detectRowCollisions(rowNodes, rowNodes[0]!.y, NODE_GAP)).toHaveLength(0);
      }
    });
  });
});
