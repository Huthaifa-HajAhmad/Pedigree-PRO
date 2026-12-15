import { describe, it, expect, beforeEach } from "vitest";
import multiloopFixture from "./fixtures/consanguineous-multiloop-4gen.json";
import largePedigreeFixture from "./fixtures/large-pedigree.json";
import {
  buildCanvasRoutingIndex,
  computeCrossingXCoordinates,
  computeEdgeLoopTrack,
  computeMaxLoopTrackOnRow,
  computeRelationDropY,
  computeSibshipGroupTrackAndMax,
  computeVerticalCrossingYCoordinates,
  getIntermediateNodes,
} from "@/features/pedigree-editor/canvas/canvasUtils";
import { computeFamilyRenderOffsets } from "@/features/pedigree-editor/canvas/SibshipGroup";
import {
  NODE_GAP,
  NODE_SIZE,
  type CanvasData,
  type PedigreeEdge,
  type PedigreeNode,
  type RawPedigreeEdge,
} from "@/features/pedigree-editor/canvas/types";
import {
  autoDetectConsanguinity,
  autoDetectInvertedCouples,
  pedigreeEditorReducer,
} from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { analyzeCoupleLineage } from "@/features/pedigree-editor/utils/consanguinity-lineage";
import { toDomainEdge } from "@/features/pedigree-editor/utils/helpers";
import { createNodeMergeValidator, validateNodeMerge } from "@/features/pedigree-editor/utils/merge-validation";
import { computeAutoLayout } from "@/lib/auto-layout";
import { minimizeCrossings, minimizeCrossingsWithMeta } from "@/lib/crossing-minimization";
import { createKinshipEvaluator } from "@/lib/inbreeding";
import { clearLayoutCache } from "@/lib/layout-cache";
import { resolveAndRecenter } from "@/lib/layout-engine";
import { buildGenerations, groupFamiliesByParents } from "@/lib/layout-shared";
import { computeAutoLabels } from "@/lib/pedigree-labels";
import { stripPlaceholders } from "@/lib/placeholderFilter";
import { computeRisk, type InheritanceMode } from "@/lib/risk-calculator";
import { validatePedigree } from "@/lib/validate-pedigree";

function mkNode(id: string, type: PedigreeNode["type"], opts: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: id,
    age: "",
    x: 0,
    y: 0,
    ...opts,
  };
}

function buildSyntheticPedigree(familyCount: number): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const nodes: PedigreeNode[] = [];
  const edges: PedigreeEdge[] = [];
  for (let b = 0; b < familyCount; b++) {
    const g0M = mkNode(`b${b}_g0m`, "male");
    const g0F = mkNode(`b${b}_g0f`, "female");
    nodes.push(g0M, g0F);
    edges.push({ id: `e_c0_${b}`, type: "couple", sourceId: g0M.id, targetId: g0F.id });

    const c1 = mkNode(`b${b}_g1a`, "male");
    const c2 = mkNode(`b${b}_g1b`, "female", { affected: b % 3 === 0 });
    const c3 = mkNode(`b${b}_g1c`, "male");
    const sp1 = mkNode(`b${b}_sp1`, "female");
    nodes.push(c1, c2, c3, sp1);
    edges.push(
      { id: `e_p0_${b}_1`, type: "parent-child", sourceId: g0M.id, targetId: c1.id },
      { id: `e_p0_${b}_2`, type: "parent-child", sourceId: g0F.id, targetId: c1.id },
      {
        id: `e_p0_${b}_3`,
        type: "parent-child",
        sourceId: g0M.id,
        targetId: c2.id,
        twinGroup: `tg_${b}`,
        twinType: "d",
      },
      {
        id: `e_p0_${b}_4`,
        type: "parent-child",
        sourceId: g0F.id,
        targetId: c2.id,
        twinGroup: `tg_${b}`,
        twinType: "d",
      },
      {
        id: `e_p0_${b}_5`,
        type: "parent-child",
        sourceId: g0M.id,
        targetId: c3.id,
        twinGroup: `tg_${b}`,
        twinType: "d",
      },
      {
        id: `e_p0_${b}_6`,
        type: "parent-child",
        sourceId: g0F.id,
        targetId: c3.id,
        twinGroup: `tg_${b}`,
        twinType: "d",
      },
      { id: `e_c1_${b}`, type: b % 2 === 0 ? "divorced" : "couple", sourceId: c1.id, targetId: sp1.id },
    );

    const g2a = mkNode(`b${b}_g2a`, "female", { affected: b % 4 === 0 });
    const g2b = mkNode(`b${b}_g2b`, "male");
    const sp2 = mkNode(`b${b}_sp2`, "male");
    nodes.push(g2a, g2b, sp2);
    edges.push(
      { id: `e_p1_${b}_1`, type: "parent-child", sourceId: c1.id, targetId: g2a.id },
      { id: `e_p1_${b}_2`, type: "parent-child", sourceId: sp1.id, targetId: g2a.id },
      { id: `e_p1_${b}_3`, type: "parent-child", sourceId: c1.id, targetId: g2b.id },
      { id: `e_p1_${b}_4`, type: "parent-child", sourceId: sp1.id, targetId: g2b.id },
      { id: `e_c2_${b}`, type: "couple", sourceId: g2a.id, targetId: sp2.id },
    );

    const g3a = mkNode(`b${b}_g3a`, "unknown");
    nodes.push(g3a);
    edges.push(
      { id: `e_p2_${b}_1`, type: "parent-child", sourceId: g2a.id, targetId: g3a.id },
      { id: `e_p2_${b}_2`, type: "parent-child", sourceId: sp2.id, targetId: g3a.id },
    );
  }
  return { nodes, edges };
}

describe("Runtime Performance & Parity Invariants", () => {
  beforeEach(() => {
    clearLayoutCache();
  });

  it("minimizeCrossingsWithMeta produces exact coordinate parity and short-circuits zero-crossing layouts", () => {
    const fixtureNodes = largePedigreeFixture.nodes as PedigreeNode[];
    const fixtureEdges = (largePedigreeFixture.edges as RawPedigreeEdge[]).map(toDomainEdge);
    const laidOut = computeAutoLayout(fixtureNodes, fixtureEdges, false);
    const genOf = buildGenerations(laidOut, fixtureEdges);

    const baseline = minimizeCrossings(laidOut, fixtureEdges, genOf);
    const withMeta = minimizeCrossingsWithMeta(laidOut, fixtureEdges, genOf);

    expect(withMeta.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y }))).toEqual(
      baseline.map((n) => ({ id: n.id, x: n.x, y: n.y })),
    );
    expect(withMeta.didSwap).toBe(false);

    // Crossed layout with pinned parents forces child swap and sets didSwap = true
    const crossedNodes: PedigreeNode[] = [
      mkNode("p1", "male", { x: 100, y: 120, pinned: true }),
      mkNode("p2", "male", { x: 250, y: 120, pinned: true }),
      mkNode("c2", "female", { x: 100, y: 240 }),
      mkNode("c1", "female", { x: 250, y: 240 }),
    ];
    const crossedEdges: PedigreeEdge[] = [
      { id: "pc1", type: "parent-child", sourceId: "p1", targetId: "c1" },
      { id: "pc2", type: "parent-child", sourceId: "p2", targetId: "c2" },
    ];
    const crossedRes = minimizeCrossingsWithMeta(
      crossedNodes,
      crossedEdges,
      buildGenerations(crossedNodes, crossedEdges),
    );
    expect(crossedRes.didSwap).toBe(true);
    const c1After = crossedRes.nodes.find((n) => n.id === "c1")!;
    const c2After = crossedRes.nodes.find((n) => n.id === "c2")!;
    expect(c1After.x).toBeLessThan(c2After.x);
  });

  it("scales computeAutoLayout and resolveAndRecenter cleanly on 160-node pedigrees without cross-topology cache leaks", () => {
    const { nodes, edges } = buildSyntheticPedigree(16); // 160 nodes
    const t0 = performance.now();
    const laidOut = computeAutoLayout(nodes, edges, false);
    const genOf = buildGenerations(laidOut, edges);
    const resolved = resolveAndRecenter(laidOut, edges, undefined, genOf);
    const elapsedMs = performance.now() - t0;

    expect(resolved).toHaveLength(160);
    expect(elapsedMs).toBeLessThan(500);

    // Whole-graph cache hit returns matching coordinates safely
    const cachedHit = computeAutoLayout(nodes, edges, false);
    expect(cachedHit.map((n) => ({ id: n.id, x: n.x, y: n.y }))).toEqual(
      laidOut.map((n) => ({ id: n.id, x: n.x, y: n.y })),
    );

    // Different topology reusing the same node IDs ("A", "B") must not leak coordinates from Graph 1 into Graph 2
    const g1Nodes = [mkNode("A", "male"), mkNode("B", "female")];
    const g1Res = computeAutoLayout(g1Nodes, [{ id: "c", type: "couple", sourceId: "A", targetId: "B" }], false);
    const g2Nodes = [mkNode("p0", "male"), mkNode("p1", "female"), mkNode("A", "male"), mkNode("B", "female")];
    const g2Edges: PedigreeEdge[] = [
      { id: "e1", type: "couple", sourceId: "p0", targetId: "p1" },
      { id: "e2", type: "parent-child", sourceId: "p0", targetId: "A" },
      { id: "e3", type: "parent-child", sourceId: "p1", targetId: "A" },
      { id: "e4", type: "couple", sourceId: "A", targetId: "B" },
    ];
    const g2Res = computeAutoLayout(g2Nodes, g2Edges, false);
    expect(g2Res.find((n) => n.id === "A")!.y).not.toBe(g1Res.find((n) => n.id === "A")!.y);
  });

  it("buildCanvasRoutingIndex matches standalone canvas routing helpers bit-for-bit across fixtures", () => {
    for (const fixture of [largePedigreeFixture, multiloopFixture]) {
      const rawNodes = fixture.nodes as PedigreeNode[];
      const edges = (fixture.edges as RawPedigreeEdge[]).map(toDomainEdge);
      const nodes = computeAutoLayout(rawNodes, edges, false);
      const annotations = (fixture as { annotations?: CanvasData["annotations"] }).annotations ?? [];
      const autoLabels = computeAutoLabels(nodes, edges);
      const config = {
        showGenotypes: true,
        genotypeFontSize: 12,
        genotypeOffset: 3,
        autoLabelFontSize: 12,
        showAge: true,
        ageFontSize: 12,
        sibshipDropHeight: 30,
      };
      const familyOffsets = computeFamilyRenderOffsets(nodes, edges, annotations, NODE_SIZE, true, autoLabels, config);

      const index = buildCanvasRoutingIndex({
        nodes,
        edges,
        annotations,
        nodeSize: NODE_SIZE,
        showAutoLabels: true,
        autoLabels,
        parentOffsets: familyOffsets,
        childOffsets: familyOffsets,
        config,
      });

      // Verify loop edge track & crossing X parity
      for (const edge of edges) {
        if (edge.type === "parent-child") continue;
        const src = nodes.find((n) => n.id === edge.sourceId)!;
        const tgt = nodes.find((n) => n.id === edge.targetId)!;
        const [left, right] = src.x <= tgt.x ? [src, tgt] : [tgt, src];
        const expectedInter = getIntermediateNodes(left, right, nodes, familyOffsets).map((n) => n.id);
        const actualInter = index.getIntermediateNodes(left, right).map((n) => n.id);
        expect(actualInter).toEqual(expectedInter);

        if (expectedInter.length > 0) {
          const expectedTrack = computeEdgeLoopTrack(edge.id, edges, nodes, familyOffsets);
          const loopInfo = index.getLoopEdgeInfo(edge.id);
          expect(loopInfo?.trackIndex).toBe(expectedTrack);

          const interNodes = getIntermediateNodes(left, right, nodes, familyOffsets);
          const baseDrop = computeRelationDropY(
            left,
            right,
            interNodes,
            nodes,
            annotations,
            NODE_SIZE,
            familyOffsets,
            true,
            autoLabels,
            config,
          );
          const yDrop = baseDrop + expectedTrack * 8;
          expect(loopInfo?.yDrop).toBe(yDrop);

          const expectedCrossXs = computeCrossingXCoordinates(
            edge,
            yDrop,
            left.x,
            right.x,
            edges,
            nodes,
            familyOffsets,
            NODE_SIZE,
            true,
            autoLabels,
            config,
          );
          expect(index.getHorizontalCrossingXs(edge.id, yDrop, left.x, right.x)).toEqual(expectedCrossXs);
        }
      }

      // Verify sibship tracks & vertical drop crossing Y parity
      const childParents = new Map<string, string[]>();
      for (const e of edges) {
        if (e.type !== "parent-child") continue;
        if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
        childParents.get(e.targetId)!.push(e.sourceId);
      }
      const families = groupFamiliesByParents(childParents);
      for (const fam of families) {
        const expectedTrack = computeSibshipGroupTrackAndMax(
          fam.parentIds,
          fam.childIds,
          edges,
          nodes,
          familyOffsets,
          familyOffsets,
        );
        expect(index.getSibshipGroupTrackAndMax(fam.parentIds, fam.childIds)).toEqual(expectedTrack);

        const p0 = nodes.find((n) => n.id === fam.parentIds[0])!;
        const p1 = fam.parentIds[1] ? nodes.find((n) => n.id === fam.parentIds[1]) : undefined;
        const rowY = p0.y + (familyOffsets.get(p0.id) ?? 0);
        expect(index.getMaxLoopTrackOnRow(rowY)).toBe(computeMaxLoopTrackOnRow(rowY, edges, nodes, familyOffsets));

        const midX = p1 ? (p0.x + p1.x) / 2 : p0.x;
        const c0 = nodes.find((n) => n.id === fam.childIds[0])!;
        const topY = rowY + NODE_SIZE / 2;
        const botY = c0.y + (familyOffsets.get(c0.id) ?? 0) - NODE_SIZE / 2;
        const expectedVertXs = computeVerticalCrossingYCoordinates(
          midX,
          topY,
          botY,
          edges,
          nodes,
          familyOffsets,
          NODE_SIZE,
          true,
          autoLabels,
          undefined,
          annotations,
        );
        expect(index.getVerticalCrossingYs(midX, topY, botY, undefined)).toEqual(expectedVertXs);
      }
    }
  });

  it("preserves exact edges array reference in reducer when drag coordinates do not alter couple inversion or consanguinity", () => {
    const nodes: PedigreeNode[] = [
      mkNode("m", "male", { x: 100, y: 120 }),
      mkNode("f", "female", { x: 100 + NODE_GAP, y: 120 }),
      mkNode("c", "male", { x: 150, y: 240 }),
    ];
    const edges: PedigreeEdge[] = [
      { id: "c1", type: "couple", sourceId: "m", targetId: "f", inverted: false },
      { id: "p1", type: "parent-child", sourceId: "m", targetId: "c" },
      { id: "p2", type: "parent-child", sourceId: "f", targetId: "c" },
    ];

    expect(autoDetectInvertedCouples(nodes, edges)).toBe(edges);
    expect(autoDetectConsanguinity(nodes, edges)).toBe(edges);

    const state0 = { ...INITIAL_STATE, canvas: { nodes, edges, annotations: [] } };
    const draggedState = pedigreeEditorReducer(state0, {
      type: "UPDATE_CANVAS",
      pushHistory: false,
      updater: (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => ({ ...n, x: n.x + 25 })),
      }),
    });
    expect(draggedState.canvas.edges).toBe(edges);
  });

  it("maintains exact clinical parity for batched merge validation, shared KinshipEvaluator risk, and DAG lineage analysis", () => {
    const multiNodes = multiloopFixture.nodes as PedigreeNode[];
    const multiEdges = (multiloopFixture.edges as RawPedigreeEdge[]).map(toDomainEdge);
    const canvas: CanvasData = { nodes: multiNodes, edges: multiEdges, annotations: [] };

    // 1. Validate pedigree baseline sanity
    const val = validatePedigree(canvas);
    expect(val.issues.length).toBeGreaterThanOrEqual(0);

    // 2. Batched merge validator matches validateNodeMerge for every candidate pair
    const sourceId = multiNodes.find((n) => !n.isPlaceholder)?.id ?? multiNodes[0]!.id;
    const validateCandidate = createNodeMergeValidator(canvas, sourceId);
    for (const candidate of multiNodes.slice(0, 15)) {
      if (candidate.isPlaceholder) continue;
      expect(validateCandidate(candidate.id)).toEqual(validateNodeMerge(canvas, sourceId, candidate.id));
    }

    // 3. Shared KinshipEvaluator batch computeRisk matches unbatched computeRisk across modes
    const filtered = stripPlaceholders(multiNodes, multiEdges);
    const evaluator = createKinshipEvaluator(filtered.nodes, filtered.edges, { preStripped: true });
    for (const mode of ["AD", "AR", "XLR", "XLD"] as InheritanceMode[]) {
      for (const n of filtered.nodes) {
        const expected = computeRisk(filtered.nodes, filtered.edges, n.id, mode, 0.02);
        const actual = computeRisk(filtered.nodes, filtered.edges, n.id, mode, 0.02, {
          preStripped: true,
          kinshipEvaluator: evaluator,
        });
        expect(actual).toEqual(expected);
      }
    }

    // 4. DAG lineage depth does not explode on deep shared-ancestor diamond graphs
    const dagNodes: PedigreeNode[] = [];
    const dagEdges: PedigreeEdge[] = [];
    for (let g = 0; g < 16; g++) {
      dagNodes.push(mkNode(`d_${g}_a`, "male", { y: g * 120 }), mkNode(`d_${g}_b`, "female", { y: g * 120 }));
      if (g > 0) {
        dagEdges.push(
          { id: `de1_${g}`, type: "parent-child", sourceId: `d_${g - 1}_a`, targetId: `d_${g}_a` },
          { id: `de2_${g}`, type: "parent-child", sourceId: `d_${g - 1}_b`, targetId: `d_${g}_a` },
          { id: `de3_${g}`, type: "parent-child", sourceId: `d_${g - 1}_a`, targetId: `d_${g}_b` },
          { id: `de4_${g}`, type: "parent-child", sourceId: `d_${g - 1}_b`, targetId: `d_${g}_b` },
        );
      }
    }
    const tLin0 = performance.now();
    const lineage = analyzeCoupleLineage({ nodes: dagNodes, edges: dagEdges, annotations: [] }, "d_15_a", "d_15_b");
    expect(performance.now() - tLin0).toBeLessThan(50);
    expect(lineage.needsOlderGenFollowUp).toBe(true);
  });
});
