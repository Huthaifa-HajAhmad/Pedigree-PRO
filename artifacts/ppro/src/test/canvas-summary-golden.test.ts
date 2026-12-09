import { describe, expect, it } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { buildLegendEntries } from "@/features/pedigree-editor/utils/canvas-summary";

// Golden test: pins the legend rows and their order for each kind of person and link on a canvas.

const node = (overrides: Partial<PedigreeNode>): PedigreeNode =>
  ({ id: "n", type: "male", x: 0, y: 0, affected: false, carrier: false, label: "", age: "", ...overrides }) as PedigreeNode;

const edge = (type: string): PedigreeEdge => ({ id: "e", type, sourceId: "a", targetId: "b" }) as PedigreeEdge;

const CASES: Record<string, { nodes: PedigreeNode[]; edges: PedigreeEdge[] }> = {
  "empty canvas": { nodes: [], edges: [] },
  "every sex and special person": {
    nodes: [
      node({ id: "1", type: "male" }), node({ id: "2", type: "female" }), node({ id: "3", type: "unknown" }),
      node({ id: "4", type: "pregnancy" }), node({ id: "5", type: "sab" }), node({ id: "6", type: "male", stillbirth: true }),
    ],
    edges: [],
  },
  "affected, carrier, deceased, proband and unknown phenotype": {
    nodes: [
      node({ id: "1", affected: true }), node({ id: "2", type: "female", carrier: true }),
      node({ id: "3", deceased: true }), node({ id: "4", proband: true }), node({ id: "5", phenotypeStatus: "unknown" }),
    ],
    edges: [],
  },
  "affected with a condition is not listed as plain affected": {
    nodes: [node({ id: "1", affected: true, condition: "Cancer" })],
    edges: [],
  },
  "shading: solid, named and unnamed": {
    nodes: [
      node({ id: "1", shading: "solid" }),
      node({ id: "2", shading: "solid", condition: "Ataxia" }),
      node({ id: "3", shading: "q1", condition: "Eye" }),
      node({ id: "4", shading: "q1" }),
      node({ id: "5", shading: "q2" }),
      node({ id: "6", shading: "q2", condition: "Ear" }),
    ],
    edges: [],
  },
  "consanguineous union": { nodes: [node({ id: "1" })], edges: [edge("consanguinity"), edge("couple")] },
};

describe("buildLegendEntries: golden legend rows", () => {
  it("pins the legend rows for each canvas", () => {
    const entries = Object.fromEntries(Object.entries(CASES).map(([name, c]) => [name, buildLegendEntries(c.nodes, c.edges)]));
    expect(JSON.stringify(entries, null, 1)).toMatchFileSnapshot("./fixtures/canvas-summary-golden.json");
  });
});
