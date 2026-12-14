import { describe, it, expect } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { autoDetectConsanguinity } from "@/features/pedigree-editor/context/reducer";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { analyzeCoupleLineage, applyCoupleRelationship } from "@/features/pedigree-editor/utils/consanguinity-builder";
import { addInterviewChild, addInterviewPartner } from "@/features/pedigree-editor/utils/interview-mutations";
import { calculateInbreeding } from "@/lib/inbreeding";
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
    expect(fullAnalysis.needsOlderGenFollowUp).toBe(false);
    expect(fullAnalysis.inferredOlderPartnerId).toBe(withPartnerFull.createdId);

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
});
