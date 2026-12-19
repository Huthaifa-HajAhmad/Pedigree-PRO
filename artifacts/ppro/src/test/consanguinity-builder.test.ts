import { describe, it, expect } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { autoDetectConsanguinity } from "@/features/pedigree-editor/context/reducer";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import {
  applyCoupleRelationship,
  tryApplyCoupleRelationship,
} from "@/features/pedigree-editor/utils/consanguinity-builder";
import { analyzeCoupleLineage } from "@/features/pedigree-editor/utils/consanguinity-lineage";
import {
  addInterviewChild,
  addInterviewParents,
  addInterviewPartner,
} from "@/features/pedigree-editor/utils/interview-mutations";
import { calculateInbreeding } from "@/lib/inbreeding";
import { buildGenerations } from "@/lib/layout-engine";
import { validatePedigree } from "@/lib/validate-pedigree";

function stripPaternalGrandparents(canvas: CanvasData): CanvasData {
  const drop = new Set(["pgm", "pgf"]);
  return {
    ...canvas,
    nodes: canvas.nodes.filter((n) => !drop.has(n.id)),
    edges: canvas.edges.filter((e) => !drop.has(e.sourceId) && !drop.has(e.targetId)),
  };
}

describe("Consanguinity branch builder (Task 8.1)", () => {
  it("marks couple as consanguinity without adding nodes when 'not_sure' is selected", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const withPartner = addInterviewPartner(base, probandId);
    const res = applyCoupleRelationship(withPartner.canvas, probandId, withPartner.createdId, "not_sure");

    expect(res.nodes).toHaveLength(withPartner.canvas.nodes.length);
    const couple = res.edges.find(
      (e) =>
        (e.sourceId === probandId && e.targetId === withPartner.createdId) ||
        (e.targetId === probandId && e.sourceId === withPartner.createdId),
    );
    expect(couple?.type).toBe("consanguinity");
  });

  it("reuses existing maternal grandparents for 'first_cousins' (F = 0.0625) and runs conditional follow-up checks", () => {
    const { canvas: fullBase, probandId } = seedBaseFamily();
    const withPartnerFull = addInterviewPartner(fullBase, probandId);
    const fullAnalysis = analyzeCoupleLineage(withPartnerFull.canvas, probandId, withPartnerFull.createdId);
    expect(fullAnalysis.needsSideFollowUp).toBe(true);
    expect(fullAnalysis.needsOlderGenFollowUp).toBe(true);
    expect(fullAnalysis.inferredOlderPartnerId).toBeUndefined();

    const matOnlyBase = stripPaternalGrandparents(fullBase);
    const withPartnerMat = addInterviewPartner(matOnlyBase, probandId);
    const matAnalysis = analyzeCoupleLineage(withPartnerMat.canvas, probandId, withPartnerMat.createdId);
    expect(matAnalysis.needsSideFollowUp).toBe(false);
    expect(matAnalysis.inferredSide).toBe("maternal");

    const fcCanvas = applyCoupleRelationship(
      withPartnerMat.canvas,
      probandId,
      withPartnerMat.createdId,
      "first_cousins",
    );
    // Reused mgm + mgf rather than duplicating grandparents (proband+mother+father+mgm+mgf + partner + 2 parents of partner = 8)
    expect(fcCanvas.nodes.filter((n) => n.id === "mgm" || n.id === "mgf")).toHaveLength(2);
    expect(fcCanvas.nodes.length).toBe(8);

    const withChild = addInterviewChild(fcCanvas, probandId, "female");
    const f = calculateInbreeding(withChild.canvas.nodes, withChild.canvas.edges);
    expect(f.find((r) => r.nodeId === withChild.createdId)?.fValue).toBeCloseTo(0.0625, 6);
  });

  it("builds double first cousins (F = 0.125) and second cousins (F = 0.015625)", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);

    const dfc = applyCoupleRelationship(p.canvas, probandId, p.createdId, "double_first_cousins");
    const dfcChild = addInterviewChild(dfc, probandId, "male");
    const dfcF = calculateInbreeding(dfcChild.canvas.nodes, dfcChild.canvas.edges);
    expect(dfcF.find((r) => r.nodeId === dfcChild.createdId)?.fValue).toBeCloseTo(0.125, 6);

    const sc = applyCoupleRelationship(p.canvas, probandId, p.createdId, "second_cousins", { side: "maternal" });
    const scChild = addInterviewChild(sc, probandId, "female");
    const scF = calculateInbreeding(scChild.canvas.nodes, scChild.canvas.edges);
    expect(scF.find((r) => r.nodeId === scChild.createdId)?.fValue).toBeCloseTo(0.015625, 6);
  });

  it("builds uncle-niece / aunt-nephew (F = 0.125), produces avuncular_union warning with 0 errors, and preserves consanguinity edge", () => {
    const { canvas: rawBase, probandId } = seedBaseFamily();
    const base: CanvasData = {
      ...rawBase,
      nodes: rawBase.nodes.map((n) => (n.id === probandId ? { ...n, type: "female" } : n)),
    };
    const p = addInterviewPartner(base, probandId);

    const un = applyCoupleRelationship(p.canvas, probandId, p.createdId, "uncle_niece", { side: "maternal" });
    const unChild = addInterviewChild(un, probandId, "male");

    const f = calculateInbreeding(unChild.canvas.nodes, unChild.canvas.edges);
    expect(f.find((r) => r.nodeId === unChild.createdId)?.fValue).toBeCloseTo(0.125, 6);

    const validation = validatePedigree(unChild.canvas);
    expect(validation.errorCount).toBe(0);
    expect(validation.issues.some((i) => i.type === "avuncular_union" && i.severity === "warning")).toBe(true);

    const detected = autoDetectConsanguinity(unChild.canvas.nodes, unChild.canvas.edges);
    const couple = detected.find(
      (e) =>
        (e.sourceId === probandId && e.targetId === p.createdId) ||
        (e.targetId === probandId && e.sourceId === p.createdId),
    );
    expect(couple?.type).toBe("consanguinity");

    // Two unanchored founders need older-gen follow-up
    const founders: CanvasData = {
      nodes: [
        {
          id: "a",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "A",
          age: "",
          x: 100,
          y: 120,
        },
        {
          id: "b",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "B",
          age: "",
          x: 200,
          y: 120,
        },
      ],
      edges: [{ id: "c1", type: "couple", sourceId: "a", targetId: "b" }],
      annotations: [],
    };
    expect(analyzeCoupleLineage(founders, "a", "b").needsOlderGenFollowUp).toBe(true);
  });

  it("links uncle-niece on seeded mother + father and replaces placeholder parents cleanly when confirmed ancestors exist", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const res = tryApplyCoupleRelationship(base, "mother", "father", "uncle_niece", {
      olderPartnerId: "father",
      side: "maternal",
    });

    expect(res.ok).toBe(true);
    expect(validatePedigree(res.canvas).errorCount).toBe(0);
    const f = calculateInbreeding(res.canvas.nodes, res.canvas.edges);
    expect(f.find((r) => r.nodeId === probandId)?.fValue).toBeCloseTo(0.125, 6);

    // When mgm already has confirmed parents, father's placeholder parents (pgf, pgm) are replaced & removed
    const withConfirmedMgmParents = addInterviewParents(base, "mgm");
    const replaced = tryApplyCoupleRelationship(withConfirmedMgmParents.canvas, "mother", "father", "uncle_niece", {
      olderPartnerId: "father",
      side: "maternal",
    });
    expect(replaced.ok).toBe(true);
    expect(validatePedigree(replaced.canvas).errorCount).toBe(0);
    expect(replaced.canvas.nodes.filter((n) => n.id === "pgf" || n.id === "pgm")).toHaveLength(0);
    const f2 = calculateInbreeding(replaced.canvas.nodes, replaced.canvas.edges);
    expect(f2.find((r) => r.nodeId === probandId)?.fValue).toBeCloseTo(0.125, 6);
  });

  it("handles first cousins then double first cousins without creating a sibling_marriage error", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);

    const afterFc = applyCoupleRelationship(p.canvas, probandId, p.createdId, "first_cousins", { side: "paternal" });
    expect(validatePedigree(afterFc).errorCount).toBe(0);

    const afterDfc = tryApplyCoupleRelationship(afterFc, probandId, p.createdId, "double_first_cousins");
    expect(afterDfc.ok).toBe(true);
    expect(validatePedigree(afterDfc.canvas).errorCount).toBe(0);

    const child = addInterviewChild(afterDfc.canvas, probandId, "male");
    const f = calculateInbreeding(child.canvas.nodes, child.canvas.edges);
    expect(f.find((r) => r.nodeId === child.createdId)?.fValue).toBeCloseTo(0.125, 6);
  });

  it("reuses confirmed parents on the other partner or blocks with a clear reason when incompatible", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);
    // Give partner confirmed parents and confirmed maternal grandparents
    const pParents = addInterviewParents(p.canvas, p.createdId);
    const pMomId = pParents.createdIds.find((id) => pParents.canvas.nodes.find((n) => n.id === id)?.type === "female")!;
    const pMatGp = addInterviewParents(pParents.canvas, pMomId);

    // Proband still has placeholder maternal grandparents: reuse partner's confirmed grandparents cleanly
    const fcReused = tryApplyCoupleRelationship(pMatGp.canvas, probandId, p.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(fcReused.ok).toBe(true);
    expect(validatePedigree(fcReused.canvas).errorCount).toBe(0);
    // Proband's placeholder maternal grandparents (mgm, mgf) are dropped and replaced by partner's confirmed ones
    expect(fcReused.canvas.nodes.some((n) => n.id === "mgm" || n.id === "mgf")).toBe(false);
    const motherParents = fcReused.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === "mother")
      .map((e) => e.sourceId)
      .sort();
    expect(motherParents).toEqual([...pMatGp.createdIds].sort());
    const pDadId = pParents.createdIds.find((id) => id !== pMomId)!;
    expect(fcReused.canvas.edges.some((e) => e.type === "parent-child" && e.targetId === pDadId)).toBe(false);

    const fcChild = addInterviewChild(fcReused.canvas, probandId, "female");
    const fcF = calculateInbreeding(fcChild.canvas.nodes, fcChild.canvas.edges);
    expect(fcF.find((r) => r.nodeId === fcChild.createdId)?.fValue).toBeCloseTo(0.0625, 6);

    // Now confirm BOTH proband's maternal grandparents AND both sides of partner's grandparents with distinct nodes -> must block
    const pPatGp = addInterviewParents(pMatGp.canvas, pDadId);
    const withConfirmedMaternalGp: CanvasData = {
      ...pPatGp.canvas,
      nodes: pPatGp.canvas.nodes.map((n) =>
        n.id === "mgf" || n.id === "mgm" || n.id === "mother" ? { ...n, isPlaceholder: false } : n,
      ),
    };
    const blocked = tryApplyCoupleRelationship(withConfirmedMaternalGp, probandId, p.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.reason.length).toBeGreaterThan(10);
    }
  });

  it("infers older generation only from connected shared-ancestor depth and prefers existing grandparents in second_cousins", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);

    // Connected shared-ancestor depth: after uncle_niece, shared ancestor depth differs -> infers older partner
    const un = applyCoupleRelationship(p.canvas, probandId, p.createdId, "uncle_niece", {
      olderPartnerId: p.createdId,
      side: "maternal",
    });
    const unAnalysis = analyzeCoupleLineage(un, probandId, p.createdId);
    expect(unAnalysis.needsOlderGenFollowUp).toBe(false);
    expect(unAnalysis.inferredOlderPartnerId).toBe(p.createdId);

    // second_cousins prefers whichever grandparent already has parents (mgf, not hardcoded mgm)
    const withMgfParents = addInterviewParents(p.canvas, "mgf");
    const nodeCountBefore = withMgfParents.canvas.nodes.length;
    const sc = tryApplyCoupleRelationship(withMgfParents.canvas, probandId, p.createdId, "second_cousins", {
      side: "maternal",
    });
    expect(sc.ok).toBe(true);
    expect(validatePedigree(sc.canvas).errorCount).toBe(0);
    // Reused mgf's existing parents instead of creating a duplicate great-grandparent couple for mgm
    // Only partner's 2 parents + 2 grandparents (4 new nodes) should be added
    expect(sc.canvas.nodes.length).toBe(nodeCountBefore + 4);
    const scChild = addInterviewChild(sc.canvas, probandId, "female");
    const scF = calculateInbreeding(scChild.canvas.nodes, scChild.canvas.edges);
    expect(scF.find((r) => r.nodeId === scChild.createdId)?.fValue).toBeCloseTo(0.015625, 6);
  });

  it("handles first_cousins and second_cousins when the other partner already has parents without returning F = 0", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);
    const withPParents = addInterviewParents(p.canvas, p.createdId);

    const fc = tryApplyCoupleRelationship(withPParents.canvas, probandId, p.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(fc.ok).toBe(true);
    expect(validatePedigree(fc.canvas).errorCount).toBe(0);
    const fcChild = addInterviewChild(fc.canvas, probandId, "male");
    expect(
      calculateInbreeding(fcChild.canvas.nodes, fcChild.canvas.edges).find((r) => r.nodeId === fcChild.createdId)
        ?.fValue,
    ).toBeCloseTo(0.0625, 6);

    const pDadId = withPParents.createdIds.find(
      (id) => withPParents.canvas.nodes.find((n) => n.id === id)?.type === "male",
    )!;
    const withPGp = addInterviewParents(withPParents.canvas, pDadId);
    const nodesBeforeSc = withPGp.canvas.nodes.length;
    const sc = tryApplyCoupleRelationship(withPGp.canvas, probandId, p.createdId, "second_cousins", {
      side: "maternal",
    });
    expect(sc.ok).toBe(true);
    expect(validatePedigree(sc.canvas).errorCount).toBe(0);
    // Only 1 new great-grandparent couple (2 nodes) added; partner's existing paternal grandparents were reused
    expect(sc.canvas.nodes.length).toBe(nodesBeforeSc + 2);
    const scChild = addInterviewChild(sc.canvas, probandId, "female");
    expect(
      calculateInbreeding(scChild.canvas.nodes, scChild.canvas.edges).find((r) => r.nodeId === scChild.createdId)
        ?.fValue,
    ).toBeCloseTo(0.015625, 6);
  });

  it("rejects relationships that would form a lineage cycle", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    // Make partner an existing ancestor of proband's mother, then try linking them -> cycle
    const p = addInterviewPartner(base, probandId);
    const withCycleRisk: CanvasData = {
      ...p.canvas,
      edges: [...p.canvas.edges, { id: "extra_anc", type: "parent-child", sourceId: p.createdId, targetId: "mgm" }],
    };
    const res = tryApplyCoupleRelationship(withCycleRisk, probandId, p.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason.length).toBeGreaterThan(5);
    }
  });

  it("places new ancestors above children and preserves pinned proband coordinates on first_cousins maternal", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const pinnedBase: CanvasData = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === probandId ? { ...n, pinned: true } : n)),
    };
    const withPartner = addInterviewPartner(pinnedBase, probandId);
    const probandBefore = withPartner.canvas.nodes.find((n) => n.id === probandId)!;

    const res = tryApplyCoupleRelationship(withPartner.canvas, probandId, withPartner.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(res.ok).toBe(true);

    const byId = new Map(res.canvas.nodes.map((n) => [n.id, n]));
    const probandAfter = byId.get(probandId)!;
    expect(probandAfter.x).toBe(probandBefore.x);
    expect(probandAfter.y).toBe(probandBefore.y);

    for (const edge of res.canvas.edges) {
      if (edge.type !== "parent-child") continue;
      const parent = byId.get(edge.sourceId)!;
      const child = byId.get(edge.targetId)!;
      expect(parent.y).toBeLessThan(child.y);
    }

    const genOf = buildGenerations(res.canvas.nodes, res.canvas.edges);
    const yByGen = new Map<number, number>();
    for (const node of res.canvas.nodes) {
      const gen = genOf.get(node.id)!;
      const expectedY = yByGen.get(gen);
      if (expectedY === undefined) {
        yByGen.set(gen, node.y);
      } else {
        expect(node.y).toBeCloseTo(expectedY, 1);
      }
    }
  });

  it("re-applying first_cousins maternal on existing maternal first cousins is a valid no-op without sibling marriage", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);
    const first = tryApplyCoupleRelationship(p.canvas, probandId, p.createdId, "first_cousins", { side: "maternal" });
    expect(first.ok).toBe(true);

    const reapplied = tryApplyCoupleRelationship(first.canvas, probandId, p.createdId, "first_cousins", {
      side: "maternal",
    });
    expect(reapplied.ok).toBe(true);
    expect(validatePedigree(reapplied.canvas).errorCount).toBe(0);
    expect(reapplied.canvas.nodes).toHaveLength(first.canvas.nodes.length);
    const pcPairs = (c: CanvasData) =>
      c.edges
        .filter((e) => e.type === "parent-child")
        .map((e) => `${e.sourceId}->${e.targetId}`)
        .sort();
    expect(pcPairs(reapplied.canvas)).toEqual(pcPairs(first.canvas));
  });

  it("skips invalid married-grandparent candidates when applying second_cousins maternal to existing maternal first cousins", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);
    const first = tryApplyCoupleRelationship(p.canvas, probandId, p.createdId, "first_cousins", { side: "maternal" });
    expect(first.ok).toBe(true);

    const second = tryApplyCoupleRelationship(first.canvas, probandId, p.createdId, "second_cousins", {
      side: "maternal",
    });
    expect(second.ok).toBe(true);
    expect(validatePedigree(second.canvas).errorCount).toBe(0);

    const mgmParents = new Set(
      second.canvas.edges.filter((e) => e.type === "parent-child" && e.targetId === "mgm").map((e) => e.sourceId),
    );
    const mgfParents = second.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === "mgf")
      .map((e) => e.sourceId);
    expect(mgfParents.some((pid) => mgmParents.has(pid))).toBe(false);
  });
});
