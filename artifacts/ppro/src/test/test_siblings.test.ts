import { renderHook } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  buildGenerations,
  resolveAllCollisions,
  swapCouplePartners,
  recenterAllFamilies,
  resolveAndRecenter,
} from "../lib/layout-engine";
import { PedigreeNode, PedigreeEdge, type CanvasData } from "@/features/pedigree-editor/canvas/types";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeEditorAction } from "@/features/pedigree-editor/context/types";
import { usePedigreeGraphOperations } from "@/features/pedigree-editor/hooks/use-pedigree-graph-operations";

const baseNode = {
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
};

const NODE_GAP = 96.8;
const GEN_GRID = 120;

describe("siblings-recenter-test", () => {
  it("verifies local layout and resolveAndRecenter for addSiblings", () => {
    // 1. Two joined extended families:
    // Family A: I:1 & I:2 -> II:5
    // Family B: I:3 & I:4 -> II:6
    // II:5 & II:6 are couples.
    // Let's place Family A on the left, Family B on the right.
    const nodes: PedigreeNode[] = [
      // Family A
      { id: "I:1", x: 120, y: 120, type: "male", ...baseNode },
      { id: "I:2", x: 216.8, y: 120, type: "female", ...baseNode },
      { id: "II:5", x: 168.4, y: 240, type: "male", ...baseNode },

      // Family B
      { id: "I:3", x: 420, y: 120, type: "male", ...baseNode },
      { id: "I:4", x: 516.8, y: 120, type: "female", ...baseNode },
      { id: "II:6", x: 468.4, y: 240, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      // Family A couple
      { id: "e_c_a", type: "couple", sourceId: "I:1", targetId: "I:2" },
      { id: "e_pc_a1", type: "parent-child", sourceId: "I:1", targetId: "II:5" },
      { id: "e_pc_a2", type: "parent-child", sourceId: "I:2", targetId: "II:5" },

      // Family B couple
      { id: "e_c_b", type: "couple", sourceId: "I:3", targetId: "I:4" },
      { id: "e_pc_b1", type: "parent-child", sourceId: "I:3", targetId: "II:6" },
      { id: "e_pc_b2", type: "parent-child", sourceId: "I:4", targetId: "II:6" },

      // Joined couple II:5 & II:6
      { id: "e_joined", type: "couple", sourceId: "II:5", targetId: "II:6" },
    ];

    // Let's simulate adding sibling to I:4 (which has no parents in nodes).
    // This requires auto-creating parents above I:4.
    const s = nodes.find((n) => n.id === "I:4")!;

    // Auto-create parents for I:4 (gp_father, gp_mother)
    const fid = "gp_father";
    const mid = "gp_mother";
    const parentY = s.y - GEN_GRID; // 0
    const fatherX = Math.max(GEN_GRID, s.x - NODE_GAP / 2 + 0.01);
    const motherX = Math.max(fatherX + NODE_GAP, s.x + NODE_GAP / 2 - 0.01);

    const createdParents: PedigreeNode[] = [
      { id: fid, type: "male", ...baseNode, x: fatherX, y: parentY },
      { id: mid, type: "female", ...baseNode, x: motherX, y: parentY },
    ];
    const coupleEdges = [{ id: `e_couple_gp`, type: "couple" as const, sourceId: fid, targetId: mid }];

    // We add new sibling 'new_sib'
    const newSibId = "new_sib";

    // finalChildIdsOrder contains the order: [I:4, new_sib]
    const finalChildIdsOrder = ["I:4", "new_sib"];
    const existingChildren = [s]; // just I:4

    // Apply our spacing logic:
    const currentX = new Map<string, number>();
    for (const child of existingChildren) {
      currentX.set(child.id, child.x);
    }

    const newNodes: PedigreeNode[] = [];
    const newSiblingEntries = [{ id: newSibId, type: "female" as const, dob: "" }];

    for (const sb of newSiblingEntries) {
      const idx = finalChildIdsOrder.indexOf(sb.id);
      let xVal = s.x;
      if (idx !== -1) {
        let leftIdx = -1;
        for (let i = idx - 1; i >= 0; i--) {
          if (currentX.has(finalChildIdsOrder[i]!)) {
            leftIdx = i;
            break;
          }
        }
        let rightIdx = -1;
        for (let i = idx + 1; i < finalChildIdsOrder.length; i++) {
          if (currentX.has(finalChildIdsOrder[i]!)) {
            rightIdx = i;
            break;
          }
        }

        if (leftIdx !== -1 && rightIdx !== -1) {
          const leftX = currentX.get(finalChildIdsOrder[leftIdx]!)!;
          const rightX = currentX.get(finalChildIdsOrder[rightIdx]!)!;
          xVal = leftX + ((idx - leftIdx) / (rightIdx - leftIdx)) * (rightX - leftX);
        } else if (leftIdx !== -1) {
          xVal = currentX.get(finalChildIdsOrder[leftIdx]!)! + (idx - leftIdx) * NODE_GAP;
        } else if (rightIdx !== -1) {
          xVal = currentX.get(finalChildIdsOrder[rightIdx]!)! - (rightIdx - idx) * NODE_GAP;
        }
      }

      newNodes.push({
        id: sb.id,
        type: sb.type,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "",
        age: "",
        x: xVal,
        y: s.y,
      });
      currentX.set(sb.id, xVal);
    }

    // Rebuild parent-child edges
    const parentChildEdges: PedigreeEdge[] = [];
    const parentIds = [fid, mid];
    let edgeIndex = 0;
    for (const pid of parentIds) {
      for (const cid of finalChildIdsOrder) {
        parentChildEdges.push({
          id: `e_pc_gp_${pid}_${cid}_${edgeIndex++}`,
          type: "parent-child",
          sourceId: pid,
          targetId: cid,
        });
      }
    }

    // Filter out old parent-child edges for the siblings (none existed for I:4 since parentIds was empty)
    const allNodes = [...nodes, ...createdParents, ...newNodes];
    const allEdges = [...edges, ...coupleEdges, ...parentChildEdges];

    console.log("BEFORE RESOLVE AND RECENTER:");
    allNodes.forEach((n) => console.log(`${n.id}: x=${n.x}, y=${n.y}`));

    const excludeIds = new Set([...newNodes.map((n) => n.id)]);

    const resolved = resolveAllCollisions(allNodes, allEdges, excludeIds);
    console.log("\nAFTER resolveAllCollisions:");
    resolved.forEach((n) => console.log(`${n.id}: x=${n.x}, y=${n.y}`));

    const swapped = swapCouplePartners(resolved, allEdges);
    console.log("\nAFTER swapCouplePartners:");
    swapped.forEach((n) => console.log(`${n.id}: x=${n.x}, y=${n.y}`));

    const final = recenterAllFamilies(swapped, allEdges, excludeIds);
    console.log("\nAFTER recenterAllFamilies:");
    final.forEach((n) => console.log(`${n.id}: x=${n.x}, y=${n.y}`));

    // Verify:
    // 1. Family A nodes (I:1, I:2, II:5) should remain stable at their x coordinates
    const i1 = final.find((n) => n.id === "I:1")!;
    const i2 = final.find((n) => n.id === "I:2")!;
    const ii5 = final.find((n) => n.id === "II:5")!;

    expect(i1.x).toBe(120);
    expect(i2.x).toBe(216.8);
    expect(ii5.x).toBe(168.4);

    // 2.gp_father and gp_mother should be centered above I:4 and new_sib
    const gpf = final.find((n) => n.id === "gp_father")!;
    const gpm = final.find((n) => n.id === "gp_mother")!;
    const i4 = final.find((n) => n.id === "I:4")!;
    const ns = final.find((n) => n.id === "new_sib")!;

    console.log(`gp_father: x=${gpf.x}, gp_mother: x=${gpm.x}`);
    console.log(`I:4: x=${i4.x}, new_sib: x=${ns.x}`);

    expect(ns.x).toBeGreaterThan(i4.x); // new_sib is younger/placed to the right
  });

  it("verifies spouse swap manual override with inverted couple edge", () => {
    // A couple: male node III:9, female node III:10.
    // They are inverted (female on left, male on right).
    const nodes: PedigreeNode[] = [
      { id: "III:9", x: 250, y: 120, type: "male", ...baseNode },
      { id: "III:10", x: 150, y: 120, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e_couple_9_10", type: "couple", sourceId: "III:9", targetId: "III:10", inverted: true },
    ];

    const final = resolveAndRecenter(nodes, edges);

    const m = final.find((n) => n.id === "III:9")!;
    const f = final.find((n) => n.id === "III:10")!;

    // Male should remain to the right of female because inverted: true
    expect(m.x).toBeGreaterThan(f.x);
  });

  it("verifies parent recentering respects inverted couple edge for parents", () => {
    // A couple with a child:
    // II:5 (female) is on the left (x: 150), II:6 (male) is on the right (x: 250).
    // They are inverted.
    // Child III:6 (male) is at x: 200.
    const nodes: PedigreeNode[] = [
      { id: "II:5", x: 150, y: 120, type: "female", ...baseNode },
      { id: "II:6", x: 250, y: 120, type: "male", ...baseNode },
      { id: "III:6", x: 200, y: 240, type: "male", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e_c_ii5_ii6", type: "couple", sourceId: "II:5", targetId: "II:6", inverted: true },
      { id: "e_pc_iii6_m", type: "parent-child", sourceId: "II:5", targetId: "III:6" },
      { id: "e_pc_iii6_f", type: "parent-child", sourceId: "II:6", targetId: "III:6" },
    ];

    const final = resolveAndRecenter(nodes, edges);

    const f = final.find((n) => n.id === "II:5")!;
    const m = final.find((n) => n.id === "II:6")!;

    // Male (II:6) should remain to the right of female (II:5) because inverted: true
    expect(m.x).toBeGreaterThan(f.x);
  });

  it("evenly spaces and centers 2 newly added siblings under a consanguineous couple", () => {
    // Reproduces adding two siblings (IV:2, IV:3) to solo child IV:1 of consanguineous III:1 & III:2
    const nodes: PedigreeNode[] = [
      { id: "I:1", x: 120, y: 120, type: "male", ...baseNode },
      { id: "I:2", x: 216.8, y: 120, type: "female", ...baseNode },
      { id: "I:3", x: 313.6, y: 120, type: "male", ...baseNode },
      { id: "I:4", x: 410.4, y: 120, type: "female", ...baseNode },
      { id: "I:5", x: 507.2, y: 120, type: "male", ...baseNode },
      { id: "I:6", x: 604.0, y: 120, type: "female", ...baseNode },
      { id: "II:3", x: 216.8, y: 240, type: "male", ...baseNode },
      { id: "II:4", x: 313.6, y: 240, type: "female", ...baseNode },
      { id: "II:5", x: 410.4, y: 240, type: "male", ...baseNode },
      { id: "II:6", x: 507.2, y: 240, type: "female", ...baseNode },
      { id: "III:1", x: 265.2, y: 360, type: "male", ...baseNode },
      { id: "III:2", x: 458.8, y: 360, type: "female", ...baseNode },
      // IV:1 starts centered under III:1 & III:2 (midpoint = 362.0)
      { id: "IV:1", x: 362.0, y: 480, type: "unknown", ...baseNode, proband: true },
      // Provisional positions placed by addSiblings right of IV:1
      { id: "IV:2", x: 362.0 + NODE_GAP, y: 480, type: "unknown", ...baseNode },
      { id: "IV:3", x: 362.0 + 2 * NODE_GAP, y: 480, type: "male", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "ec1", type: "couple", sourceId: "I:1", targetId: "I:2" },
      { id: "ec2", type: "couple", sourceId: "I:3", targetId: "I:4" },
      { id: "ec3", type: "couple", sourceId: "I:5", targetId: "I:6" },
      { id: "ep1", type: "parent-child", sourceId: "I:1", targetId: "II:3" },
      { id: "ep2", type: "parent-child", sourceId: "I:2", targetId: "II:3" },
      { id: "ep3", type: "parent-child", sourceId: "I:3", targetId: "II:4" },
      { id: "ep4", type: "parent-child", sourceId: "I:4", targetId: "II:4" },
      { id: "ep5", type: "parent-child", sourceId: "I:3", targetId: "II:5" },
      { id: "ep6", type: "parent-child", sourceId: "I:4", targetId: "II:5" },
      { id: "ep7", type: "parent-child", sourceId: "I:5", targetId: "II:6" },
      { id: "ep8", type: "parent-child", sourceId: "I:6", targetId: "II:6" },
      { id: "ec4", type: "couple", sourceId: "II:3", targetId: "II:4" },
      { id: "ec5", type: "couple", sourceId: "II:5", targetId: "II:6" },
      { id: "ep9", type: "parent-child", sourceId: "II:3", targetId: "III:1" },
      { id: "ep10", type: "parent-child", sourceId: "II:4", targetId: "III:1" },
      { id: "ep11", type: "parent-child", sourceId: "II:5", targetId: "III:2" },
      { id: "ep12", type: "parent-child", sourceId: "II:6", targetId: "III:2" },
      { id: "ec6", type: "consanguinity", sourceId: "III:1", targetId: "III:2" },
      { id: "ep13", type: "parent-child", sourceId: "III:1", targetId: "IV:1" },
      { id: "ep14", type: "parent-child", sourceId: "III:2", targetId: "IV:1" },
      { id: "ep15", type: "parent-child", sourceId: "III:1", targetId: "IV:2" },
      { id: "ep16", type: "parent-child", sourceId: "III:2", targetId: "IV:2" },
      { id: "ep17", type: "parent-child", sourceId: "III:1", targetId: "IV:3" },
      { id: "ep18", type: "parent-child", sourceId: "III:2", targetId: "IV:3" },
    ];

    const genIndexOf = buildGenerations(nodes, edges);
    const final = resolveAndRecenter(nodes, edges, undefined, genIndexOf);

    const iii1 = final.find((n) => n.id === "III:1")!;
    const iii2 = final.find((n) => n.id === "III:2")!;
    const iv1 = final.find((n) => n.id === "IV:1")!;
    const iv2 = final.find((n) => n.id === "IV:2")!;
    const iv3 = final.find((n) => n.id === "IV:3")!;

    const parentMid = (iii1.x + iii2.x) / 2;
    const gap12 = iv2.x - iv1.x;
    const gap23 = iv3.x - iv2.x;

    expect(Math.abs(gap12 - gap23)).toBeLessThan(0.5);
    expect(Math.abs(iv2.x - parentMid)).toBeLessThan(0.5);
    expect(gap12).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
  });

  it("evenly spaces siblings inserted before an existing child or between two existing siblings", () => {
    // Parents at (200, 296.8), existing children A (200) and B (296.8), inserting S1 & S2 between A and B
    const nodes: PedigreeNode[] = [
      { id: "F", x: 200, y: 120, type: "male", ...baseNode },
      { id: "M", x: 296.8, y: 120, type: "female", ...baseNode },
      { id: "A", x: 200, y: 240, type: "male", ...baseNode },
      { id: "S1", x: 232.3, y: 240, type: "female", ...baseNode },
      { id: "S2", x: 264.5, y: 240, type: "male", ...baseNode },
      { id: "B", x: 296.8, y: 240, type: "female", ...baseNode },
    ];
    const edges: PedigreeEdge[] = [
      { id: "ec", type: "couple", sourceId: "F", targetId: "M" },
      { id: "e1", type: "parent-child", sourceId: "F", targetId: "A" },
      { id: "e2", type: "parent-child", sourceId: "M", targetId: "A" },
      { id: "e3", type: "parent-child", sourceId: "F", targetId: "S1" },
      { id: "e4", type: "parent-child", sourceId: "M", targetId: "S1" },
      { id: "e5", type: "parent-child", sourceId: "F", targetId: "S2" },
      { id: "e6", type: "parent-child", sourceId: "M", targetId: "S2" },
      { id: "e7", type: "parent-child", sourceId: "F", targetId: "B" },
      { id: "e8", type: "parent-child", sourceId: "M", targetId: "B" },
    ];

    const genIndexOf = buildGenerations(nodes, edges);
    const final = resolveAndRecenter(nodes, edges, undefined, genIndexOf);

    const a = final.find((n) => n.id === "A")!;
    const s1 = final.find((n) => n.id === "S1")!;
    const s2 = final.find((n) => n.id === "S2")!;
    const b = final.find((n) => n.id === "B")!;

    expect(a.x).toBeLessThan(s1.x);
    expect(s1.x).toBeLessThan(s2.x);
    expect(s2.x).toBeLessThan(b.x);
    expect(Math.abs(s1.x - a.x - (s2.x - s1.x))).toBeLessThan(0.5);
    expect(Math.abs(b.x - s2.x - (s2.x - s1.x))).toBeLessThan(0.5);
  });

  it("handles adding 2 siblings at the left canvas boundary without overlap", () => {
    const nodes: PedigreeNode[] = [
      { id: "F", x: 120, y: 120, type: "male", ...baseNode },
      { id: "M", x: 216.8, y: 120, type: "female", ...baseNode },
      { id: "C1", x: 168.4, y: 240, type: "male", ...baseNode },
      { id: "C2", x: 168.4 + NODE_GAP, y: 240, type: "female", ...baseNode },
      { id: "C3", x: 168.4 + 2 * NODE_GAP, y: 240, type: "male", ...baseNode },
    ];
    const edges: PedigreeEdge[] = [
      { id: "ec", type: "couple", sourceId: "F", targetId: "M" },
      { id: "e1", type: "parent-child", sourceId: "F", targetId: "C1" },
      { id: "e2", type: "parent-child", sourceId: "M", targetId: "C1" },
      { id: "e3", type: "parent-child", sourceId: "F", targetId: "C2" },
      { id: "e4", type: "parent-child", sourceId: "M", targetId: "C2" },
      { id: "e5", type: "parent-child", sourceId: "F", targetId: "C3" },
      { id: "e6", type: "parent-child", sourceId: "M", targetId: "C3" },
    ];

    const genIndexOf = buildGenerations(nodes, edges);
    const final = resolveAndRecenter(nodes, edges, undefined, genIndexOf);

    const c1 = final.find((n) => n.id === "C1")!;
    const c2 = final.find((n) => n.id === "C2")!;
    const c3 = final.find((n) => n.id === "C3")!;

    expect(c1.x).toBeGreaterThanOrEqual(GEN_GRID);
    expect(c2.x - c1.x).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
    expect(c3.x - c2.x).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
    expect(Math.abs(c2.x - c1.x - (c3.x - c2.x))).toBeLessThan(0.5);
  });

  it("usePedigreeGraphOperations.addSiblings preserves twin/half-sibling edges, reassigns proband, and creates parents when absent", () => {
    const configRef = { current: { ...DEFAULT_CANVAS_CONFIG } };
    let canvas: CanvasData = {
      nodes: [
        { id: "F", x: 200, y: 120, type: "male", ...baseNode },
        { id: "M1", x: 296.8, y: 120, type: "female", ...baseNode },
        { id: "M2", x: 103.2, y: 120, type: "female", ...baseNode },
        { id: "C1", x: 248.4, y: 240, type: "male", ...baseNode, proband: true },
        { id: "C2", x: 345.2, y: 240, type: "male", ...baseNode },
        { id: "HALF", x: 151.6, y: 240, type: "female", ...baseNode },
      ],
      edges: [
        { id: "ec1", type: "couple", sourceId: "F", targetId: "M1" },
        { id: "ec2", type: "couple", sourceId: "M2", targetId: "F" },
        { id: "ep1", type: "parent-child", sourceId: "F", targetId: "C1", twinGroup: "tg1", twinType: "m" },
        { id: "ep2", type: "parent-child", sourceId: "M1", targetId: "C1", twinGroup: "tg1", twinType: "m" },
        { id: "ep3", type: "parent-child", sourceId: "F", targetId: "C2", twinGroup: "tg1", twinType: "m" },
        { id: "ep4", type: "parent-child", sourceId: "M1", targetId: "C2", twinGroup: "tg1", twinType: "m" },
        { id: "ep_h1", type: "parent-child", sourceId: "F", targetId: "HALF" },
        { id: "ep_h2", type: "parent-child", sourceId: "M2", targetId: "HALF" },
      ],
      annotations: [],
    };

    const dispatch = (action: PedigreeEditorAction) => {
      if (action.type === "UPDATE_CANVAS") {
        canvas = action.updater(canvas);
      }
    };

    const { result } = renderHook(() => usePedigreeGraphOperations(configRef, dispatch));

    // Add a new proband sister to C1
    result.current.addSiblings("C1", [
      { id: "C1", type: "male", dob: "", isSource: true },
      { id: "S_NEW", type: "female", dob: "", proband: true, affected: true },
    ]);

    // 1. Existing twin edges and half-sibling edges remain intact
    const c1FatherEdge = canvas.edges.find(
      (e) => e.type === "parent-child" && e.sourceId === "F" && e.targetId === "C1",
    );
    expect(c1FatherEdge && c1FatherEdge.type === "parent-child" ? c1FatherEdge.twinGroup : undefined).toBe("tg1");
    expect(canvas.edges.some((e) => e.type === "parent-child" && e.sourceId === "M2" && e.targetId === "HALF")).toBe(
      true,
    );

    // 2. Proband moved cleanly from C1 to S_NEW (single-proband invariant)
    expect(canvas.nodes.find((n) => n.id === "C1")?.proband).toBe(false);
    expect(canvas.nodes.find((n) => n.id === "S_NEW")?.proband).toBe(true);

    // 3. Brand-new parents path when source has no parents
    canvas = {
      nodes: [{ id: "SOLO", x: 300, y: 240, type: "female", ...baseNode }],
      edges: [],
      annotations: [],
    };

    result.current.addSiblings("SOLO", [
      { id: "SOLO", type: "female", dob: "", isSource: true },
      { id: "SOLO_S1", type: "male", dob: "" },
      { id: "SOLO_S2", type: "female", dob: "" },
    ]);

    expect(canvas.nodes).toHaveLength(5); // 2 newly created parents + 3 siblings
    const solo = canvas.nodes.find((n) => n.id === "SOLO")!;
    const s1 = canvas.nodes.find((n) => n.id === "SOLO_S1")!;
    const s2 = canvas.nodes.find((n) => n.id === "SOLO_S2")!;
    const father = canvas.nodes.find((n) => n.id.endsWith("_father"))!;
    const mother = canvas.nodes.find((n) => n.id.endsWith("_mother"))!;

    expect(s1.x - solo.x).toBeCloseTo(s2.x - s1.x, 1);
    expect(s1.x).toBeCloseTo((father.x + mother.x) / 2, 1);
  });
});
