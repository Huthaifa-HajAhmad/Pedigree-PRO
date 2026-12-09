import { describe, expect, it } from "vitest";
import { genotypeFieldsFrom } from "@/features/pedigree-editor/panels/properties/single-node/genotype-list";

describe("genotypeFieldsFrom", () => {
  it("stores the first row as the genotype and leaves the other fields empty", () => {
    expect(genotypeFieldsFrom(["A/a"])).toEqual({ genotype: "A/a", genotype2: undefined, additionalGenotypes: undefined });
  });

  it("stores a second row as genotype2 and any further rows as additional genotypes", () => {
    expect(genotypeFieldsFrom(["A/a", "B/b", "C/c", "D/d"])).toEqual({
      genotype: "A/a",
      genotype2: "B/b",
      additionalGenotypes: ["C/c", "D/d"],
    });
  });

  it("saves blank rows as undefined, so an empty first row clears the genotype", () => {
    expect(genotypeFieldsFrom(["", ""])).toEqual({ genotype: undefined, genotype2: undefined, additionalGenotypes: undefined });
    expect(genotypeFieldsFrom(["", "B/b"]).genotype).toBeUndefined();
  });
});
