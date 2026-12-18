import { describe, expect, it } from "vitest";
import { buildPedigreeOverview } from "@/lib/pedigree-overview";

const person = (id: string, type: string, x: number, y: number, extra = {}) => ({
  id,
  type,
  x,
  y,
  label: "",
  ...extra,
});
const parentOf = (sourceId: string, targetId: string) => ({
  id: `${sourceId}-${targetId}`,
  type: "parent-child",
  sourceId,
  targetId,
});

const family = JSON.stringify({
  nodes: [
    person("child", "female", 150, 240, { proband: true, affected: true, age: "34", condition: "Breast cancer" }),
    person("dad", "male", 100, 120),
    person("mum", "female", 200, 120, { affected: true }),
  ],
  edges: [
    { id: "c", type: "couple", sourceId: "dad", targetId: "mum" },
    parentOf("dad", "child"),
    parentOf("mum", "child"),
  ],
});

describe("buildPedigreeOverview", () => {
  it("counts people and affected people in each generation, oldest first", () => {
    const overview = buildPedigreeOverview(family);
    expect(overview.generations).toEqual([
      { name: "I", total: 2, affected: 1 },
      { name: "II", total: 1, affected: 1 },
    ]);
    expect(overview.affectedCount).toBe(2);
  });

  it("orders people by generation, then left to right, whatever order they were saved in", () => {
    expect(buildPedigreeOverview(family).people.map((p) => p.id)).toEqual(["dad", "mum", "child"]);
  });

  it("describes the proband from recorded facts only", () => {
    expect(buildPedigreeOverview(family).proband).toEqual({
      name: "II:1",
      facts: ["Female", "Age 34", "Affected"],
      condition: "Breast cancer",
    });
    const unknown = JSON.stringify({
      nodes: [person("a", "unknown", 0, 0, { proband: true, label: "Sam" })],
      edges: [],
    });
    expect(buildPedigreeOverview(unknown).proband).toEqual({
      name: "Sam",
      facts: ["Sex not recorded"],
      condition: null,
    });
  });

  it("leaves out relatives the interview has not asked about yet", () => {
    const seeded = JSON.parse(family);
    seeded.nodes[1].isPlaceholder = true;
    seeded.nodes[2] = { ...seeded.nodes[2], affected: false, isPlaceholder: true };
    const overview = buildPedigreeOverview(JSON.stringify(seeded));
    expect(overview.people.map((p) => p.id)).toEqual(["child"]);
    // The child keeps the generation number the chart shows.
    expect(overview.generations).toEqual([{ name: "II", total: 1, affected: 1 }]);
    expect(overview.canvas.nodes).toHaveLength(3);
  });

  it("returns an empty overview for a pedigree without people", () => {
    const overview = buildPedigreeOverview(null);
    expect(overview.people).toEqual([]);
    expect(overview.generations).toEqual([]);
    expect(overview.proband).toBeNull();
  });
});
