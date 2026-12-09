import { describe, expect, it } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";
import type { PhenotypeStatus } from "@/lib/risk-phenotype";

// Golden test: pins every X-linked recessive figure, with the exact floating-point values, across the branches of the
// calculator. Each case combines a family shape with a focal-person variant and a penetrance setting.

type Sex = "male" | "female" | "unknown";
interface Member {
  id: string;
  type: Sex;
  affected: boolean;
  carrier: boolean;
  phenotypeStatus?: PhenotypeStatus;
}
interface Family {
  mother?: Member;
  father?: Member;
  maternalGrandfather?: Member;
  maternalGrandmother?: Member;
  maternalUncle?: Member;
  focalBrother?: Member;
}

const FAMILIES: Record<string, Family> = {
  "no parents": {},
  "affected mother, affected father": {
    mother: { id: "mother", type: "female", affected: true, carrier: false },
    father: { id: "father", type: "male", affected: true, carrier: false },
  },
  "affected mother, normal father": {
    mother: { id: "mother", type: "female", affected: true, carrier: false },
    father: { id: "father", type: "male", affected: false, carrier: false },
  },
  "affected mother, no father": {
    mother: { id: "mother", type: "female", affected: true, carrier: false },
  },
  "carrier mother, affected father": {
    mother: { id: "mother", type: "female", affected: false, carrier: true },
    father: { id: "father", type: "male", affected: true, carrier: false },
  },
  "carrier mother, normal father": {
    mother: { id: "mother", type: "female", affected: false, carrier: true },
    father: { id: "father", type: "male", affected: false, carrier: false },
  },
  "carrier mother, no father": {
    mother: { id: "mother", type: "female", affected: false, carrier: true },
  },
  "normal mother, affected maternal grandfather": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    maternalGrandfather: { id: "gf", type: "male", affected: true, carrier: false },
    maternalGrandmother: { id: "gm", type: "female", affected: false, carrier: false },
  },
  "normal mother, carrier maternal grandmother": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    maternalGrandfather: { id: "gf", type: "male", affected: false, carrier: false },
    maternalGrandmother: { id: "gm", type: "female", affected: false, carrier: true },
  },
  "normal mother, affected maternal uncle": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    maternalGrandfather: { id: "gf", type: "male", affected: false, carrier: false },
    maternalGrandmother: { id: "gm", type: "female", affected: false, carrier: false },
    maternalUncle: { id: "uncle", type: "male", affected: true, carrier: false },
  },
  "normal mother, affected maternal brother": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    father: { id: "father", type: "male", affected: false, carrier: false },
    focalBrother: { id: "brother", type: "male", affected: true, carrier: false },
  },
  "normal mother, affected father": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    father: { id: "father", type: "male", affected: true, carrier: false },
  },
  "normal mother, normal father": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    father: { id: "father", type: "male", affected: false, carrier: false },
  },
  "normal mother, no father": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
  },
  "normal mother, affected father, carrier grandmother": {
    mother: { id: "mother", type: "female", affected: false, carrier: false },
    father: { id: "father", type: "male", affected: true, carrier: false },
    maternalGrandmother: { id: "gm", type: "female", affected: false, carrier: true },
  },
};

const FOCAL_VARIANTS: { name: string; focal: Omit<Member, "id"> }[] = [
  { name: "male normal", focal: { type: "male", affected: false, carrier: false } },
  { name: "male affected", focal: { type: "male", affected: true, carrier: false } },
  { name: "male recorded unaffected", focal: { type: "male", affected: false, carrier: false, phenotypeStatus: "unaffected" } },
  { name: "female normal", focal: { type: "female", affected: false, carrier: false } },
  { name: "female carrier", focal: { type: "female", affected: false, carrier: true } },
  { name: "female affected", focal: { type: "female", affected: true, carrier: false } },
  { name: "female recorded unaffected", focal: { type: "female", affected: false, carrier: false, phenotypeStatus: "unaffected" } },
  { name: "female carrier, recorded unaffected", focal: { type: "female", affected: false, carrier: true, phenotypeStatus: "unaffected" } },
  { name: "unknown sex normal", focal: { type: "unknown", affected: false, carrier: false } },
  { name: "unknown sex affected", focal: { type: "unknown", affected: true, carrier: false } },
  { name: "unknown sex recorded unaffected", focal: { type: "unknown", affected: false, carrier: false, phenotypeStatus: "unaffected" } },
];

const PENETRANCE_VALUES: (number | undefined)[] = [undefined, 0.5, 1];

function buildPedigree(family: Family, focal: Omit<Member, "id">) {
  const nodes: Member[] = [{ ...focal, id: "focal" }];
  const edges: { type: string; sourceId: string; targetId: string }[] = [];
  const add = (member: Member | undefined) => { if (member) nodes.push(member); return member; };
  const mother = add(family.mother);
  const father = add(family.father);
  const gf = add(family.maternalGrandfather);
  const gm = add(family.maternalGrandmother);
  const uncle = add(family.maternalUncle);
  const brother = add(family.focalBrother);
  const parentChild = (parent: Member | undefined, child: Member) => {
    if (parent) edges.push({ type: "parent-child", sourceId: parent.id, targetId: child.id });
  };
  if (mother && father) edges.push({ type: "couple", sourceId: mother.id, targetId: father.id });
  if (gf && gm) edges.push({ type: "couple", sourceId: gf.id, targetId: gm.id });
  if (mother) { parentChild(gf, mother); parentChild(gm, mother); }
  if (uncle) { parentChild(gf, uncle); parentChild(gm, uncle); }
  if (brother) { parentChild(mother, brother); parentChild(father, brother); }
  parentChild(mother, { id: "focal" } as Member);
  parentChild(father, { id: "focal" } as Member);
  return { nodes, edges };
}

function allCases() {
  const cases: { name: string; result: ReturnType<typeof computeRisk> }[] = [];
  for (const [familyName, family] of Object.entries(FAMILIES)) {
    for (const variant of FOCAL_VARIANTS) {
      for (const penetrance of PENETRANCE_VALUES) {
        const { nodes, edges } = buildPedigree(family, variant.focal);
        const label = `${familyName} | ${variant.name} | penetrance ${penetrance ?? "none"}`;
        cases.push({ name: label, result: computeRisk(nodes, edges, "focal", "XLR", undefined, penetrance) });
      }
    }
  }
  return cases;
}

describe("X-linked recessive risk: golden figures", () => {
  it("pins every branch's entries, basis, confidence and maths steps", () => {
    expect(JSON.stringify(allCases(), null, 1)).toMatchFileSnapshot("./fixtures/risk-x-linked-golden.json");
  });
});
