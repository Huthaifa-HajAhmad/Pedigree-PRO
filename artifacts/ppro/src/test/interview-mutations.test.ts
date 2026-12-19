import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { applyCoupleRelationship } from "@/features/pedigree-editor/utils/consanguinity-builder";
import {
  addInterviewSibling,
  addInterviewChild,
  addInterviewPartner,
  addInterviewParents,
  deriveFamilyBlocks,
} from "@/features/pedigree-editor/utils/interview-mutations";
import { buildGenerations } from "@/lib/layout-shared";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

function assertStoredPlaceholdersMatchRule(canvas: CanvasData) {
  const effective = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  const stored = new Set(canvas.nodes.filter((n) => n.isPlaceholder).map((n) => n.id));
  expect(stored).toEqual(effective);
}

function assertZeroRowOverlaps(canvas: CanvasData) {
  const genOf = buildGenerations(canvas.nodes, canvas.edges);
  const rows = new Map<number, PedigreeNode[]>();
  for (const n of canvas.nodes) {
    const g = genOf.get(n.id) ?? 0;
    if (!rows.has(g)) rows.set(g, []);
    rows.get(g)!.push(n);
  }
  for (const row of rows.values()) {
    const rowY = row[0]!.y;
    for (const member of row) {
      expect(member.y).toBeCloseTo(rowY, 5);
    }
    row.sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) {
      expect(row[i]!.x - row[i - 1]!.x).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
    }
  }
}

describe("Non-modal interview mutations & outline grouping (Task 5.1)", () => {
  it("adds +Sister / +Brother immediately for proband, promotes placeholder parents on path, and stays overlap-free", () => {
    const { canvas: base, probandId } = seedBaseFamily();

    const step1 = addInterviewSibling(base, probandId, "female");
    const sister = step1.canvas.nodes.find((n) => n.id === step1.createdId)!;
    expect(sister.type).toBe("female");
    expect(sister.isPlaceholder).toBe(false);

    // Parents of proband (mother & father) were promoted when sibling was added below them
    const mother = step1.canvas.nodes.find((n) => n.id === "mother")!;
    const father = step1.canvas.nodes.find((n) => n.id === "father")!;
    expect(mother.isPlaceholder).toBe(false);
    expect(father.isPlaceholder).toBe(false);
    // Grandparents remain placeholders
    expect(step1.canvas.nodes.find((n) => n.id === "mgm")?.isPlaceholder).toBe(true);

    const step2 = addInterviewSibling(step1.canvas, probandId, "male");
    const brother = step2.canvas.nodes.find((n) => n.id === step2.createdId)!;
    expect(brother.type).toBe("male");
    expect(step2.canvas.nodes).toHaveLength(9);
    assertZeroRowOverlaps(step2.canvas);
  });

  it("creates real (non-placeholder) statusUnknown parents when +Sister/+Brother is tapped on a founder", () => {
    const founderCanvas: CanvasData = {
      nodes: [
        {
          id: "partner1",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Partner",
          age: "",
          x: 300,
          y: 240,
          isPlaceholder: false,
        },
      ],
      edges: [],
      annotations: [],
    };

    const res = addInterviewSibling(founderCanvas, "partner1", "female");
    expect(res.canvas.nodes).toHaveLength(4); // partner1 + sister + real Mother + real Father

    const newParents = res.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === "partner1")
      .map((e) => res.canvas.nodes.find((n) => n.id === e.sourceId)!);

    expect(newParents).toHaveLength(2);
    expect(newParents.some((p) => p.type === "female")).toBe(true);
    expect(newParents.some((p) => p.type === "male")).toBe(true);
    for (const parent of newParents) {
      expect(parent.isPlaceholder).toBe(false);
      expect(parent.interview?.statusUnknown).toBe(true);
    }
    assertZeroRowOverlaps(res.canvas);
  });

  it("allows +Partner on unknown-sex node and supports multiple partners for half-siblings", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    expect(base.nodes.find((n) => n.id === probandId)?.type).toBe("unknown");

    const p1Res = addInterviewPartner(base, probandId);
    const p1 = p1Res.canvas.nodes.find((n) => n.id === p1Res.createdId)!;
    const probandAfterP1 = p1Res.canvas.nodes.find((n) => n.id === probandId)!;
    expect(p1.type).toBe("unknown");
    expect(Math.abs(p1.x - probandAfterP1.x)).toBeCloseTo(NODE_GAP, 2);
    expect(p1.y).toBeCloseTo(probandAfterP1.y, 5);
    assertZeroRowOverlaps(p1Res.canvas);

    const p2Res = addInterviewPartner(p1Res.canvas, probandId);
    const p2 = p2Res.canvas.nodes.find((n) => n.id === p2Res.createdId)!;
    expect(p2.id).not.toBe(p1.id);

    const coupleEdges = p2Res.canvas.edges.filter(
      (e) => e.type === "couple" && (e.sourceId === probandId || e.targetId === probandId),
    );
    expect(coupleEdges).toHaveLength(2);
    assertZeroRowOverlaps(p2Res.canvas);
  });

  it("handles +Parents (no-op when 2 parents already exist) and +Child (0, 1, or >1 partners)", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const noopParents = addInterviewParents(base, probandId);
    expect(noopParents.createdIds).toHaveLength(0);
    expect(noopParents.canvas.nodes).toHaveLength(7);

    // +Parents on Maternal GM adds 2 parents
    const mgmParents = addInterviewParents(base, "mgm");
    expect(mgmParents.createdIds).toHaveLength(2);
    expect(mgmParents.canvas.nodes).toHaveLength(9);
    assertZeroRowOverlaps(mgmParents.canvas);

    // +Child with 0 partners auto-creates a partner + child
    const c0 = addInterviewChild(base, probandId, "female");
    expect(c0.createdPartnerId).toBeDefined();
    expect(c0.canvas.nodes).toHaveLength(9);

    // +Child with 1 partner attaches to existing partner
    const c1 = addInterviewChild(c0.canvas, probandId, "male");
    expect(c1.createdPartnerId).toBeUndefined();
    expect(c1.canvas.nodes).toHaveLength(10);

    // Add second partner, then +Child with explicit otherPartnerId
    const withP2 = addInterviewPartner(c1.canvas, probandId);
    const c2 = addInterviewChild(withP2.canvas, probandId, "female", withP2.createdId);
    expect(c2.createdPartnerId).toBeUndefined();
    const c2Parents = c2.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === c2.createdId)
      .map((e) => e.sourceId);
    expect(new Set(c2Parents)).toEqual(new Set([probandId, withP2.createdId]));
    assertZeroRowOverlaps(c2.canvas);
  });

  it("groups nodes into clinical family blocks anchored on proband", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const withSib = addInterviewSibling(base, probandId, "female").canvas;
    const withChild = addInterviewChild(withSib, probandId, "male").canvas;
    const withAunt = addInterviewSibling(withChild, "mother", "female").canvas;

    const blocks = deriveFamilyBlocks(withAunt);
    const blockKeys = blocks.map((b) => b.key);
    expect(blockKeys).toEqual(["proband_siblings", "parents_sibships", "grandparents", "partners_children"]);

    expect(blocks[0]!.items.map((i) => i.node.id)).toContain(probandId);
    expect(blocks[1]!.items.map((i) => i.node.id)).toEqual(expect.arrayContaining(["mother", "father"]));
    expect(blocks[2]!.items.map((i) => i.node.id)).toEqual(expect.arrayContaining(["mgm", "mgf", "pgm", "pgf"]));
    expect(blocks[3]!.items.length).toBeGreaterThanOrEqual(2);
  });

  it("promotes maternal grandfather and path to proband when +Sister is tapped on mgf, matching getEffectivePlaceholderIds", () => {
    const { canvas: base } = seedBaseFamily();
    const res = addInterviewSibling(base, "mgf", "female");
    const byId = new Map(res.canvas.nodes.map((n) => [n.id, n]));

    expect(byId.get("mgf")?.isPlaceholder).toBe(false);
    expect(byId.get("mother")?.isPlaceholder).toBe(false);
    expect(byId.get("mgm")?.isPlaceholder).toBe(true);
    expect(byId.get("father")?.isPlaceholder).toBe(true);
    expect(byId.get("pgf")?.isPlaceholder).toBe(true);
    expect(byId.get("pgm")?.isPlaceholder).toBe(true);
    assertStoredPlaceholdersMatchRule(res.canvas);
    assertZeroRowOverlaps(res.canvas);
  });

  it("keeps stored isPlaceholder flags equal to getEffectivePlaceholderIds across mutations and one-sided first-cousin link", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    assertStoredPlaceholdersMatchRule(base);

    const withPartner = addInterviewPartner(base, probandId);
    assertStoredPlaceholdersMatchRule(withPartner.canvas);

    const withChild = addInterviewChild(withPartner.canvas, probandId, "female");
    assertStoredPlaceholdersMatchRule(withChild.canvas);

    const withAunt = addInterviewSibling(withChild.canvas, "mother", "female");
    assertStoredPlaceholdersMatchRule(withAunt.canvas);

    // One-sided maternal first-cousin link on fresh seeded base family leaves father as placeholder
    const p2 = addInterviewPartner(base, probandId);
    const fcMat = applyCoupleRelationship(p2.canvas, probandId, p2.createdId, "first_cousins", { side: "maternal" });
    const byId = new Map(fcMat.nodes.map((n) => [n.id, n]));
    expect(byId.get("mother")?.isPlaceholder).toBe(false);
    expect(byId.get("mgf")?.isPlaceholder).toBe(false);
    expect(byId.get("mgm")?.isPlaceholder).toBe(false);
    expect(byId.get("father")?.isPlaceholder).toBe(true);
    expect(byId.get("pgf")?.isPlaceholder).toBe(true);
    expect(byId.get("pgm")?.isPlaceholder).toBe(true);
    assertStoredPlaceholdersMatchRule(fcMat);
  });
});
