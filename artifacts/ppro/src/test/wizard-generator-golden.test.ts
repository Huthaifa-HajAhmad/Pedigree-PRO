import { describe, expect, it } from "vitest";
import { generateWizardPedigree } from "@/features/pedigree-editor/toolbar/groups/wizard/generator";
import type { PedigreeWizardConfig } from "@/features/pedigree-editor/toolbar/groups/wizard/types";

// Golden test: pins every person and link the wizard creates, in order, for each family shape. Edge ids depend on
// their order, so the order is part of the output.

const EMPTY: PedigreeWizardConfig = {
  generations: 2, includePaternal: false, paternalUncles: 0, paternalAunts: 0,
  includeMaternal: false, maternalUncles: 0, maternalAunts: 0,
  probandSex: "female", probandAffected: false, brothers: 0, sisters: 0,
  hasPartner: false, partnerSex: "male", sons: 0, daughters: 0,
  affectedFather: false, affectedMother: false,
  affectedPaternalGF: false, affectedPaternalGM: false, affectedMaternalGF: false, affectedMaternalGM: false,
  affectedBrothersCount: 0, affectedSistersCount: 0,
  affectedPaternalUnclesCount: 0, affectedPaternalAuntsCount: 0,
  affectedMaternalUnclesCount: 0, affectedMaternalAuntsCount: 0,
  affectedSonsCount: 0, affectedDaughtersCount: 0,
};

const CASES: Record<string, { config: Partial<PedigreeWizardConfig>; prefix: string }> = {
  "proband and parents only": { config: {}, prefix: "" },
  "affected proband with siblings": {
    config: {
      probandAffected: true, affectedFather: true, brothers: 2, affectedBrothersCount: 1,
      sisters: 2, affectedSistersCount: 2,
    },
    prefix: "",
  },
  "paternal side only, three generations": {
    config: {
      generations: 3, includePaternal: true, affectedPaternalGF: true, paternalUncles: 2,
      affectedPaternalUnclesCount: 1, paternalAunts: 1, affectedPaternalAuntsCount: 1,
    },
    prefix: "",
  },
  "maternal side only, three generations": {
    config: {
      generations: 3, includeMaternal: true, affectedMaternalGM: true, maternalUncles: 1,
      affectedMaternalUnclesCount: 1, maternalAunts: 2, affectedMaternalAuntsCount: 0,
    },
    prefix: "",
  },
  "both sides, every relative": {
    config: {
      generations: 3, includePaternal: true, includeMaternal: true, affectedPaternalGF: true,
      affectedMaternalGF: true, affectedMaternalGM: true, paternalUncles: 2, affectedPaternalUnclesCount: 2,
      paternalAunts: 1, maternalUncles: 1, maternalAunts: 2, affectedMaternalAuntsCount: 1,
      brothers: 1, sisters: 1, probandSex: "male",
    },
    prefix: "",
  },
  "lineage flags are ignored in a two-generation tree": {
    config: { generations: 2, includePaternal: true, includeMaternal: true, paternalUncles: 3, maternalAunts: 3 },
    prefix: "",
  },
  "partner with children": {
    config: {
      probandSex: "unknown", hasPartner: true, partnerSex: "unknown", sons: 2, affectedSonsCount: 1,
      daughters: 1, affectedDaughtersCount: 1,
    },
    prefix: "",
  },
  "prefixed ids": {
    config: { probandAffected: true, hasPartner: true, sons: 1, brothers: 1 },
    prefix: "fam2_",
  },
};

describe("wizard generator: golden family trees", () => {
  it("pins the people and links for each configuration", () => {
    const trees = Object.fromEntries(Object.entries(CASES).map(([name, { config, prefix }]) => [
      name,
      generateWizardPedigree({ ...EMPTY, ...config }, prefix),
    ]));
    expect(JSON.stringify(trees, null, 1)).toMatchFileSnapshot("./fixtures/wizard-generator-golden.json");
  });
});
