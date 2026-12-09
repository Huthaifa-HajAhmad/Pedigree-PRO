import type { PhenotypeStatus } from "./risk-phenotype";
import { assumedNoRisk, GenotypeLabels, RCalcNode, RiskResult, statusBasis } from "./risk-shared";
import { OwnGenotype, ownGenotypeEntries } from "./risk-x-linked-genotypes";
import type { RiskEntry } from "./risk-shared";

// Affected mother: her genotype is not tested, so both possible genotypes are shown as a range.
// An affected woman is usually homozygous; a manifesting heterozygote is affected through skewed X inactivation.
const MOTHER_SCENARIOS = [
  { name: "homozygous", transmit: 1 },                       // passes her variant to every child
  { name: "a manifesting heterozygote", transmit: 0.5 },     // passes it to each child with probability 1/2
] as const;

export function xlrAffectedMother(node: RCalcNode, father: RCalcNode | undefined, penetrance: number | undefined): RiskResult {
  const status = node.figureStatus;
  const basis = [
    "Affected mother: her genotype is not tested, so both scenarios are shown. Affected women are usually homozygous for the variant. A manifesting heterozygote has one variant copy and is affected through skewed X inactivation.",
    ...statusBasis(status, penetrance),
  ];
  const mathSteps = ["Mother homozygous: P(child inherits variant) = 1.0", "Mother manifesting heterozygote: P(child inherits variant) = 0.5"];
  if (node.type === "male") {
    // Each scenario's chance given unaffected is one alternative for the son's own figure, so they show as a range.
    const entries = scenarioEntries(basis, MOTHER_SCENARIOS.map(({ name, transmit }) => ({
      name, status, penetrance, genotype: { labels: sonLabels(name), affected: transmit, carrier: 0 },
    }))).map((e) => (e.kind === "posterior" ? { ...e, alternative: true } : e));
    return { entries, basis, confidence: "inferred", mathSteps };
  }
  if (node.type !== "female") {
    return assumedNoRisk("The affected mother's genotype is unknown; genetic evidence is needed to estimate transmission to a child of unknown sex.");
  }
  if (!father) {
    return assumedNoRisk("The father's variant status is unknown; daughter figures depend on it, so they are not estimated.");
  }
  const fatherAffected = father.affected;
  basis.push(fatherAffected
    ? "Father is affected, so every daughter inherits his variant. Daughter figures are given for each mother scenario."
    : "Father is not affected, so each daughter inherits a normal X from him. Daughter figures are given for each mother scenario.");
  const entries = scenarioEntries(basis, MOTHER_SCENARIOS.map(({ name, transmit }) => ({
    name, status, penetrance, genotype: daughterGenotype(name, transmit, fatherAffected),
  })));
  return { entries, basis, confidence: "inferred", mathSteps };
}

// One scenario per possible mother genotype. A scenario that the person's unaffected record rules out gives no figure.
function scenarioEntries(
  basis: string[],
  scenarios: { name: string; status: PhenotypeStatus; penetrance: number | undefined; genotype: OwnGenotype }[],
): RiskEntry[] {
  const out: RiskEntry[] = [];
  for (const s of scenarios) {
    const entries = ownGenotypeEntries(s.status, s.genotype, s.penetrance);
    if (entries === null) {
      basis.push(`The mother-is-${s.name} scenario is ruled out: with this unaffected record, it would make the person affected.`);
    } else {
      out.push(...entries);
    }
  }
  return out;
}

function sonLabels(scenario: string): GenotypeLabels {
  return {
    full: `Risk each son is affected if mother is ${scenario}`,
    genotype: `Risk each son inherits the variant if mother is ${scenario}`,
    disease: `Risk each son is affected if mother is ${scenario}`,
  };
}

// A daughter gets one X from each parent. The mother passes her variant with probability `transmit`, and the father
// passes his variant to every daughter if he is affected. Affected needs both; carrier is exactly one.
function daughterGenotype(scenario: string, transmit: number, fatherAffected: boolean): OwnGenotype {
  return {
    labels: {
      full: `Risk each daughter is affected if mother is ${scenario}`,
      genotype: `Risk each daughter has two variant copies if mother is ${scenario}`,
      disease: `Risk each daughter is affected if mother is ${scenario}`,
    },
    affected: fatherAffected ? transmit : 0,
    carrierLabel: `Risk each daughter is a carrier if mother is ${scenario}`,
    carrier: fatherAffected ? 1 - transmit : transmit,
  };
}
