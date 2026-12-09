import { describe, expect, it } from "vitest";
import { groupLegendEntries } from "@/features/pedigree-editor/overlay/legend/legend-categories";

const entry = (key: string) => ({ key, label: key });

describe("groupLegendEntries", () => {
  it("sorts each legend key into its publication column", () => {
    const groups = groupLegendEntries(
      ["female", "affected", "shading-dots", "couple", "stillbirth", "proband", "consanguinity"].map(entry),
    );
    expect(groups.shapes.map((e) => e.key)).toEqual(["female", "stillbirth"]);
    expect(groups.status.map((e) => e.key)).toEqual(["affected", "proband"]);
    expect(groups.shading.map((e) => e.key)).toEqual(["shading-dots"]);
    expect(groups.relations.map((e) => e.key)).toEqual(["couple", "consanguinity"]);
  });

  it("keeps entries in the order they were given", () => {
    const groups = groupLegendEntries(["proband", "affected"].map(entry));
    expect(groups.status.map((e) => e.key)).toEqual(["proband", "affected"]);
  });

  it("leaves out keys that belong to no column", () => {
    const groups = groupLegendEntries([entry("parent-child"), entry("phenotype-unknown")]);
    expect(groups).toEqual({ shapes: [], status: [], shading: [], relations: [] });
  });
});
