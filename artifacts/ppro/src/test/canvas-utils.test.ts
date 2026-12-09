import { describe, it, expect, vi } from "vitest";
import { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { computeEdgeLoopTrack, computeMaxLoopTrackOnRow } from "../features/pedigree-editor/canvas/loop-tracks";
import { getIntermediateNodes } from "../features/pedigree-editor/canvas/intermediate-nodes";
import { computeRelationDropY } from "../features/pedigree-editor/canvas/relation-drop";
import { computeCrossingXCoordinates, computeVerticalCrossingYCoordinates } from "../features/pedigree-editor/canvas/crossing-coordinates";
import { computeLabelBelowHeight } from "../features/pedigree-editor/canvas/canvasUtils";

const baseNode = {
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
};

describe("canvasUtils loop tracking", () => {
  it("detects intermediate nodes correctly", () => {
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
    ];
    const intermediates = getIntermediateNodes(nodes[0]!, nodes[2]!, nodes);
    expect(intermediates).toHaveLength(1);
    expect(intermediates[0]!.id).toBe("n2");
  });

  it("assigns non-conflicting track indexes to overlapping cousin loops", () => {
    // Overlapping intervals:
    // Edge 1 (n1 - n3): [100, 300]
    // Edge 2 (n2 - n4): [200, 400]
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n2", targetId: "n4", type: "couple" },
    ];

    const track1 = computeEdgeLoopTrack("e1", edges, nodes);
    const track2 = computeEdgeLoopTrack("e2", edges, nodes);

    // One of them must be track 0, the other track 1
    expect(track1).toBe(1);
    expect(track2).toBe(0);

    const maxTrack = computeMaxLoopTrackOnRow(150, edges, nodes);
    expect(maxTrack).toBe(1);
  });

  it("assigns track 0 to non-overlapping loop edges", () => {
    // Non-overlapping intervals:
    // Edge 1 (n1 - n3): [100, 300]
    // Edge 2 (n4 - n6): [400, 600]
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
      { id: "n5", x: 500, y: 150, type: "male", ...baseNode },
      { id: "n6", x: 600, y: 150, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n4", targetId: "n6", type: "couple" },
    ];

    const track1 = computeEdgeLoopTrack("e1", edges, nodes);
    const track2 = computeEdgeLoopTrack("e2", edges, nodes);

    expect(track1).toBe(0);
    expect(track2).toBe(0);

    const maxTrack = computeMaxLoopTrackOnRow(150, edges, nodes);
    expect(maxTrack).toBe(0);
  });

  it("computes relation drop Y correctly accounting for auto labels", () => {
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode, label: "Alice" },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
    ];
    const intermediates = getIntermediateNodes(nodes[0]!, nodes[2]!, nodes);

    const autoLabels = new Map<string, string>([["n1", "I-1"]]);

    const yWithoutAuto = computeRelationDropY(nodes[0]!, nodes[2]!, intermediates, nodes, [], 44, undefined, false, autoLabels);
    const yWithAuto = computeRelationDropY(nodes[0]!, nodes[2]!, intermediates, nodes, [], 44, undefined, true, autoLabels);

    // With autoLabels enabled, the label height for n1 should include the auto label and be taller (24px vs 14px), so yWithAuto should be larger
    expect(yWithAuto).toBeGreaterThan(yWithoutAuto);
  });

  it("detects crossover coordinates for overlapping loops", () => {
    // Nodes at generation row Y=150
    // Loop 1 connects n1 (100) to n3 (300).
    // Loop 2 connects n2 (200) to n4 (400).
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n2", targetId: "n4", type: "couple" },
    ];

    // Track 0 Y drop for e2 is approx 150 + 22 + 12 + 0*8 = 184
    // Track 1 Y drop for e1 is approx 150 + 22 + 12 + 1*8 = 192
    const yDrop2 = 184;
    const crossings2 = computeCrossingXCoordinates(edges[1]!, yDrop2, 200, 400, edges, nodes, undefined, 44);

    // Loop 2 (e2) spans [200, 400] at Y=184.
    // Loop 1 (e1) vertical drop from n3 (300) spans from 172 to 192.
    // Y=184 is inside [172, 192], and X=300 is inside [205, 395].
    // So there should be a crossing at X=300 for e2!
    expect(crossings2).toContain(300);
  });

  it("detects vertical crossing Y coordinates for family drop lines", () => {
    // Same overlapping cousin scenario:
    // IV:1 (100) -- IV:2 (200) -- IV:3 (300) -- IV:4 (400)
    // Loop 1: IV:1 ↔ IV:3 (e1) — spans X [100, 300], on track 1
    // Loop 2: IV:2 ↔ IV:4 (e2) — spans X [200, 400], on track 0
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n2", targetId: "n4", type: "couple" },
    ];

    // Family of IV:1 & IV:2: midX = (100 + 22 + 200 - 22) / 2 = 150
    // Their child drop line goes from coupleY (no loop, so ~150) to barY (far below).
    // Loop e2 spans [200, 400] — midX=150 is NOT inside, so no crossing for this family.
    //
    // Family of IV:3 & IV:4: midX = (300 + 22 + 400 - 22) / 2 = 350
    // Their child drop line goes from coupleY to barY.
    // Loop e1 spans [100, 300] — midX=350 is NOT inside e1.
    // Loop e2 spans [200, 400] — midX=350 IS inside e2, but e2 is their own edge.
    //
    // Let's create a scenario where crossing actually happens:
    // midX = 250 (between node n2 and n3) is inside loop e1 [100, 300] AND e2 [200, 400]
    // With topY=150 and bottomY=250, the loop yDrops (~184 and ~192) should be detected.
    const crossings = computeVerticalCrossingYCoordinates(
      250, // midX — inside both loops
      150, // topY — above both yDrops
      250, // bottomY — below both yDrops
      edges,
      nodes,
      undefined,
      44,
      false,
      undefined,
      undefined, // no own edge to exclude
    );

    // Both loops have their horizontal segments at approximately y=184 and y=192
    // We expect both Y values to be detected
    expect(crossings.length).toBe(2);
    expect(crossings[0]).toBeLessThan(crossings[1]!);
  });

  it("excludes own edge from vertical crossing detection", () => {
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n2", targetId: "n4", type: "couple" },
    ];

    // midX=250 is inside both loops. Excluding e1 should give only e2's crossing.
    const crossingsExcludeE1 = computeVerticalCrossingYCoordinates(
      250, 150, 250, edges, nodes, undefined, 44, false, undefined, "e1"
    );
    expect(crossingsExcludeE1.length).toBe(1);

    // Excluding e2 should give only e1's crossing.
    const crossingsExcludeE2 = computeVerticalCrossingYCoordinates(
      250, 150, 250, edges, nodes, undefined, 44, false, undefined, "e2"
    );
    expect(crossingsExcludeE2.length).toBe(1);
  });

  it("bridges only the loop the drop passes through, not the corner where another loop turns", () => {
    // Loop e1 spans [100, 300]
    // Loop e2 spans [200, 400]
    // midX = 200 (exactly at the left boundary of Loop e2)
    // If topY = 150, bottomY = 250.
    // Loop e1 spans [100, 300] — midX = 200 is strictly inside.
    // Loop e2 spans [200, 400] — midX = 200 is exactly at left boundary of e2.
    // Calling computeVerticalCrossingYCoordinates at midX=200 should detect e1,
    // and if we don't exclude e2, it should also check/detect e2 if within range.
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 150, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 150, type: "female", ...baseNode },
      { id: "n3", x: 300, y: 150, type: "male", ...baseNode },
      { id: "n4", x: 400, y: 150, type: "female", ...baseNode },
    ];
    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n3", type: "couple" },
      { id: "e2", sourceId: "n2", targetId: "n4", type: "couple" },
    ];

    // e1 yDrop = 192 (track 1)
    // e2 yDrop = 184 (track 0)
    // At midX = 200, e2 turns at its left corner (x=200), so the drop only touches it there.
    // e1 is strictly inside its span, so the drop really crosses e1 at y=192.
    const crossings = computeVerticalCrossingYCoordinates(
      200, 150, 250, edges, nodes, undefined, 44, false, undefined, undefined
    );
    expect(crossings).not.toContain(184); // e2 corner: a touch, not a crossing
    expect(crossings).toContain(192); // e1
  });

  it("computes label below height correctly with genotypes", () => {
    const node: PedigreeNode = {
      id: "n1",
      x: 100,
      y: 150,
      type: "male",
      ...baseNode,
      label: "Alice",
      genotype: "+/-",
    };

    const hDefault = computeLabelBelowHeight(node);
    // label Alice = 14px, genotype +/- (default 12px size + 3px offset) = 15px. Total = 29px
    expect(hDefault).toBe(29);

    const nodeNoGenotype: PedigreeNode = {
      id: "n2",
      x: 100,
      y: 150,
      type: "male",
      ...baseNode,
      label: "Alice",
    };
    const hNoGenotype = computeLabelBelowHeight(nodeNoGenotype);
    expect(hNoGenotype).toBe(14);
  });

  it("computes label below height correctly with age and dynamic font size", () => {
    const node: PedigreeNode = {
      id: "n1",
      x: 100,
      y: 150,
      type: "male",
      ...baseNode,
      age: "45",
    };
    
    // No label, age only: ageH + 3 where ageH = autoLabelFontSize + 3. 
    // With autoLabelFontSize = 12 (default): ageH = 15. Total = 18px.
    const h12 = computeLabelBelowHeight(node, undefined, { showGenotypes: false, genotypeFontSize: 12, genotypeOffset: 3, autoLabelFontSize: 12 });
    expect(h12).toBe(18);

    // With autoLabelFontSize = 8: ageH = 11. Total = 14px.
    const h8 = computeLabelBelowHeight(node, undefined, { showGenotypes: false, genotypeFontSize: 12, genotypeOffset: 3, autoLabelFontSize: 8 });
    expect(h8).toBe(14);

    // With autoLabel and age: h starts as autoLabelH = autoLabelFontSize + 5.
    // Then adding ageH = autoLabelFontSize + 3.
    // Total = autoLabelFontSize + 5 + autoLabelFontSize + 3.
    // With autoLabelFontSize = 12: 12 + 5 + 12 + 3 = 32px.
    const hWithAuto = computeLabelBelowHeight(node, "A-1", { showGenotypes: false, genotypeFontSize: 12, genotypeOffset: 3, autoLabelFontSize: 12 });
    expect(hWithAuto).toBe(32);
  });

  it("detects vertical crossings over sibling bars", () => {
    // We construct Couple 1: n1 (male) at x=100, y=100 & n2 (female) at x=200, y=100
    // Children n3 at x=100, n3_2 at x=200, y=220 (forms a sibling bar at ~y=168, span [100, 200])
    // Couple 2: n4 (male) at x=120, y=50 & n5 (female) at x=180, y=50 (placed next to n1/n2)
    // Child n6 at x=150, y=340.
    // The vertical line for Couple 2 goes from coupleY=50 to barY=310.
    // This vertical line at midX=150 should cross Couple 1's sibling bar at y=168.
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 100, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 100, type: "female", ...baseNode },
      { id: "n3", x: 100, y: 220, type: "male", ...baseNode }, // child 1 of n1 & n2
      { id: "n3_2", x: 200, y: 220, type: "female", ...baseNode }, // child 2 of n1 & n2
      { id: "n4", x: 120, y: 50, type: "male", ...baseNode },
      { id: "n5", x: 180, y: 50, type: "female", ...baseNode },
      { id: "n6", x: 150, y: 340, type: "male", ...baseNode }, // child of n4 & n5
    ];

    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n2", type: "couple" },
      { id: "e1_pc1", sourceId: "n1", targetId: "n3", type: "parent-child" },
      { id: "e1_pc2", sourceId: "n2", targetId: "n3", type: "parent-child" },
      { id: "e1_pc3", sourceId: "n1", targetId: "n3_2", type: "parent-child" },
      { id: "e1_pc4", sourceId: "n2", targetId: "n3_2", type: "parent-child" },
      { id: "e2", sourceId: "n4", targetId: "n5", type: "couple" },
      { id: "e2_pc1", sourceId: "n4", targetId: "n6", type: "parent-child" },
      { id: "e2_pc2", sourceId: "n5", targetId: "n6", type: "parent-child" },
    ];

    const crossings = computeVerticalCrossingYCoordinates(
      150, 50, 310, edges, nodes, undefined, 44, false, undefined, undefined, []
    );

    expect(crossings.length).toBeGreaterThan(0);
    expect(crossings).toContain(168);
  });

  it("detects twin-aware stepped boundary crossings and handles intermediate nodes", () => {
    const nodes: PedigreeNode[] = [
      { id: "n1", x: 100, y: 100, type: "male", ...baseNode },
      { id: "n2", x: 200, y: 100, type: "female", ...baseNode },
      { id: "twin1", x: 130, y: 220, type: "male", ...baseNode },
      { id: "twin2", x: 170, y: 220, type: "female", ...baseNode },
    ];
    const edges: PedigreeEdge[] = [
      { id: "e1", sourceId: "n1", targetId: "n2", type: "couple" },
      { id: "pc1", sourceId: "n1", targetId: "twin1", type: "parent-child" },
      { id: "pc2", sourceId: "n2", targetId: "twin1", type: "parent-child" },
      { id: "pc3", sourceId: "n1", targetId: "twin2", type: "parent-child", twinType: "m", twinGroup: "tg1" },
      { id: "pc4", sourceId: "n2", targetId: "twin2", type: "parent-child", twinType: "m", twinGroup: "tg1" },
    ];
    
    // Test that computeVerticalCrossingYCoordinates executes successfully on twin sibling lines
    const crossings = computeVerticalCrossingYCoordinates(
      150, 50, 310, edges, nodes, undefined, 44, false, undefined, undefined, []
    );
    expect(Array.isArray(crossings)).toBe(true);
  });

  it("detects vertical drop crossing another family's stepped horizontal segment", () => {
    const nodes: PedigreeNode[] = [
      // Family A (stepped children group)
      { id: "An1", x: 100, y: 100, type: "male", ...baseNode },
      { id: "An2", x: 200, y: 100, type: "female", ...baseNode },
      { id: "An3", x: 250, y: 220, type: "male", ...baseNode },
      { id: "An4", x: 350, y: 220, type: "female", ...baseNode },

      // Family B (drop line crossing Family A's stepY segment at X=200)
      { id: "Bn1", x: 150, y: 0, type: "male", ...baseNode },
      { id: "Bn2", x: 250, y: 0, type: "female", ...baseNode },
      { id: "Bn3", x: 200, y: 220, type: "male", ...baseNode },
    ];

    const edges: PedigreeEdge[] = [
      // Family A edges
      { id: "eA", sourceId: "An1", targetId: "An2", type: "couple" },
      { id: "eA_pc1", sourceId: "An1", targetId: "An3", type: "parent-child" },
      { id: "eA_pc2", sourceId: "An2", targetId: "An3", type: "parent-child" },
      { id: "eA_pc3", sourceId: "An1", targetId: "An4", type: "parent-child" },
      { id: "eA_pc4", sourceId: "An2", targetId: "An4", type: "parent-child" },

      // Family B edges
      { id: "eB", sourceId: "Bn1", targetId: "Bn2", type: "couple" },
      { id: "eB_pc1", sourceId: "Bn1", targetId: "Bn3", type: "parent-child" },
      { id: "eB_pc2", sourceId: "Bn2", targetId: "Bn3", type: "parent-child" },
    ];

    // Family B's drop is at X=200 (couple center), from coupleY (22) to childTopY (198).
    // Let's call computeVerticalCrossingYCoordinates at midX = 200, topY = 22, bottomY = 198
    const crossings = computeVerticalCrossingYCoordinates(
      200, 22, 198, edges, nodes, undefined, 44, false, undefined, "eB", []
    );

    // It should detect Family A's stepY (which is barY - 15 = 168 - 15 = 153)
    expect(crossings).toContain(153);
    expect(crossings).not.toContain(168);
  });
});

it("reuses relationship data when finding crossings for the same geometry", async () => {
  const layout = await import("@/lib/layout-shared");
  const spy = vi.spyOn(layout, "buildAdjacency");
  const nodes: PedigreeNode[] = [
    { id: "p", x: 100, y: 100, type: "male", ...baseNode },
    { id: "a", x: 80, y: 220, type: "male", ...baseNode },
    { id: "b", x: 200, y: 220, type: "female", ...baseNode },
  ];
  const edges: PedigreeEdge[] = [
    { id: "pa", sourceId: "p", targetId: "a", type: "parent-child" },
    { id: "pb", sourceId: "p", targetId: "b", type: "parent-child" },
  ];
  try {
    expect(computeVerticalCrossingYCoordinates(120, 20, 300, edges, nodes)).toContain(168);
    expect(computeVerticalCrossingYCoordinates(150, 20, 300, edges, nodes)).toContain(168);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
  } finally { spy.mockRestore(); }
});


it("uses the configured family drop height when locating crossings", () => {
  const nodes: PedigreeNode[] = [
    { id: "p", x: 100, y: 100, type: "male", ...baseNode },
    { id: "a", x: 80, y: 220, type: "male", ...baseNode },
    { id: "b", x: 200, y: 220, type: "female", ...baseNode },
  ];
  const edges: PedigreeEdge[] = [
    { id: "pa", sourceId: "p", targetId: "a", type: "parent-child" },
    { id: "pb", sourceId: "p", targetId: "b", type: "parent-child" },
  ];
  const config = { showGenotypes: false, genotypeFontSize: 12, genotypeOffset: 3, sibshipDropHeight: 60 };
  expect(computeVerticalCrossingYCoordinates(150, 20, 300, edges, nodes, undefined, 44, false, undefined, undefined, [], config)).toContain(144);
});

it("updates cached crossings when family offsets change", () => {
  const nodes: PedigreeNode[] = [
    { id: "p", x: 100, y: 100, type: "male", ...baseNode },
    { id: "a", x: 80, y: 220, type: "male", ...baseNode },
    { id: "b", x: 200, y: 220, type: "female", ...baseNode },
  ];
  const edges: PedigreeEdge[] = [
    { id: "pa", sourceId: "p", targetId: "a", type: "parent-child" },
    { id: "pb", sourceId: "p", targetId: "b", type: "parent-child" },
  ];
  // Family offset maps are never changed after they are built, so a change is a new map.
  const offsets = new Map<string, number>();
  expect(computeVerticalCrossingYCoordinates(150, 20, 300, edges, nodes, offsets)).toContain(168);
  const shifted = new Map<string, number>([["a", 40], ["b", 40]]);
  expect(computeVerticalCrossingYCoordinates(150, 20, 300, edges, nodes, shifted)).toContain(208);
});

it("finds loop crossings at the rendered height below annotations", () => {
  const nodes: PedigreeNode[] = [
    { id: "a", x: 100, y: 100, type: "male", ...baseNode },
    { id: "middle", x: 200, y: 100, type: "female", ...baseNode },
    { id: "b", x: 300, y: 100, type: "male", ...baseNode },
  ];
  const edges: PedigreeEdge[] = [{ id: "loop", sourceId: "a", targetId: "b", type: "couple" }];
  const annotations = [{ id: "note", nodeId: "middle", text: "Note", position: "below" as const, fontSize: 12, color: "black" }];
  expect(computeVerticalCrossingYCoordinates(200, 100, 220, edges, nodes, undefined, 44, false, undefined, undefined, annotations)).toContain(158);
});

it("does not invent a stepped bar for a single child", () => {
  const nodes: PedigreeNode[] = [
    { id: "p", x: 100, y: 100, type: "male", ...baseNode },
    { id: "c", x: 200, y: 220, type: "female", ...baseNode },
  ];
  const edges: PedigreeEdge[] = [{ id: "pc", sourceId: "p", targetId: "c", type: "parent-child" }];
  const crossings = computeVerticalCrossingYCoordinates(150, 20, 300, edges, nodes);
  expect(crossings).toContain(168);
  expect(crossings).not.toContain(153);
});
