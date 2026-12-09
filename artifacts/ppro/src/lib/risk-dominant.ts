import { carrierGivenUnaffected } from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";
import { unaffectedFiguresWithChildren } from "./risk-dominant-children";
import {
  assumedNoRisk,
  diseaseEntries,
  entry,
  getParents,
  notAffectedFigures,
  pct,
  RCalcEdge,
  RCalcNode,
  RiskContext,
  RiskResult,
  statusBasis,
  transmissionEntries,
  unaffectedFigures,
  UNAFFECTED_CONFLICT,
} from "./risk-shared";

const AD_PARENT_ASSUMPTION = "Each affected parent is assumed to be heterozygous (one copy of the dominant variant). A parent who is not recorded as affected is assumed not to carry the variant.";

const AD_PARENT_ASSUMPTION_WITH_PENETRANCE = "Each affected parent is assumed to be heterozygous (one copy of the dominant variant). A parent who is not recorded as affected may still carry the variant. Their carrier chance comes from their own parents, updated for being unaffected.";

const HOMOZYGOUS_NOTE = "Homozygous cases are ignored (a homozygous parent would pass the variant to every child).";

const UNAFFECTED_PARENT_LIMITATION = "Unaffected parents of an affected child are not updated by that child's Bayesian evidence, so their carrier chance may be too low when penetrance is below 100%.";

// ─── Autosomal dominant (AD) ──────────────────────────────────────────────────

// The genotype is not tested, so one dominant variant copy is assumed.
// siblingChance: the chance the individual's siblings inherit the variant from the shared parents.
function calcADAffected(siblingChance: number, partners: RCalcNode[], hasUnaffectedParent: boolean, penetrance?: number): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const partnerIsAffected = partners.length === 1 && partners.some((p) => p.affected);
  basis.push("Individual is affected. Their genotype is not tested, so the figures assume they are heterozygous (one copy of the dominant variant).");
  mathSteps.push("Individual genotype: Aa (assumed from affected phenotype)");
  if (partnerIsAffected) {
    basis.push(`Partner is affected and is also assumed heterozygous. A child then inherits the variant from either parent with probability 0.75. ${HOMOZYGOUS_NOTE}`);
    mathSteps.push("P(child inherits variant) = 1 - 0.5 * 0.5 = 0.75");
  } else {
    mathSteps.push("P(child inherits variant from individual) = 0.5 (Mendelian dominant transmission)");
    if (partners.length === 0) basis.push("No partner is recorded. Child figures assume the other parent does not carry the variant.");
    else if (partners.length === 1) basis.push("Partner is not recorded as affected and is assumed not to carry the variant.");
    else basis.push("More than one partner is recorded. Child figures do not account for each partner's status, so check them partner by partner.");
  }
  const childChance = partnerIsAffected ? 0.75 : 0.5;
  const entries = [
    entry("Individual is affected", 1, "posterior", "self"),
    ...transmissionEntries("Risk each child", childChance, penetrance, " (assumes full penetrance)", "child"),
  ];
  if (siblingChance > 0) {
    basis.push(penetrance === undefined ? AD_PARENT_ASSUMPTION : AD_PARENT_ASSUMPTION_WITH_PENETRANCE);
    entries.push(...transmissionEntries("Risk each sibling", siblingChance, penetrance, " (assumes full penetrance)", "child"));
  }
  if (hasUnaffectedParent && penetrance !== undefined && penetrance < 1) basis.push(UNAFFECTED_PARENT_LIMITATION);
  return { entries, basis, confidence: "inferred", mathSteps };
}

// Chance that a person inherits the dominant variant from their parents.
// Each parent passes it on with probability 0.5 if that parent carries it.
function adInheritedChance(
  person: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  penetrance: number | undefined,
): number {
  const parents = getParents(person.id, edges).map((id) => byId.get(id)).filter((p): p is RCalcNode => !!p);
  const notInherited = parents.reduce((chance, parent) => chance * (1 - 0.5 * adCarrierChance(parent, edges, byId, penetrance)), 1);
  return 1 - notInherited;
}

// Chance that a person carries the dominant variant. An affected person carries it for certain. An unaffected
// person's chance is conditioned on that status (full penetrance when none is set). An unknown person keeps the plain chance.
function adCarrierChance(
  person: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  penetrance: number | undefined,
): number {
  if (person.phenotype === "affected") return 1;
  const inherited = adInheritedChance(person, edges, byId, penetrance);
  if (person.phenotype === "unknown") return inherited;
  return carrierGivenUnaffected(inherited, penetrance ?? 1);
}

// A person who is not affected, but whose parents give them a chance of carrying the variant (the prior).
function calcADNotAffected(
  status: PhenotypeStatus,
  affectedParents: number,
  prior: number,
  penetrance: number | undefined,
  ctx: RiskContext,
): RiskResult {
  const figures = notAffectedFigures(status, prior, penetrance, "Risk individual carries the variant", { label: "Risk individual is affected (assumes full penetrance)", kind: "prior" });
  if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  const basis: string[] = [];
  const mathSteps: string[] = [];
  if (affectedParents > 0) basis.push(`${affectedParents} affected parent(s) identified.`);
  basis.push(penetrance === undefined ? AD_PARENT_ASSUMPTION : AD_PARENT_ASSUMPTION_WITH_PENETRANCE);
  if (affectedParents === 2) basis.push(HOMOZYGOUS_NOTE);
  basis.push(...statusBasis(status, penetrance));
  mathSteps.push(`Chance of inheriting a variant from parents = ${pct(prior)}.`);
  if (status === "unaffected") {
    mathSteps.push(`P(carrier | unaffected) = prior × (1 - p) / (1 - prior × p) = ${pct(figures[1]?.value ?? 0)}`);
  }
  const updated = unaffectedFiguresWithChildren(status, figures, ctx, penetrance);
  basis.push(...updated.basis); mathSteps.push(...updated.mathSteps);
  const childLabel = penetrance === undefined
    ? "Risk each child inherits the variant if individual is affected (assumes full penetrance)"
    : "Risk each child inherits the variant if individual is affected";
  return {
    entries: [
      ...updated.entries,
      entry(childLabel, 0.5, "transmission", "child"),
      ...diseaseEntries("Risk each child is affected if individual is affected", 0.5, penetrance, "child"),
    ],
    basis, confidence: "inferred", mathSteps,
  };
}

export function calcAD(ctx: RiskContext): RiskResult {
  const { node, parents, partners, siblings, edges, byId, penetrance } = ctx;
  const inherited = adInheritedChance(node, edges, byId, penetrance);
  if (node.figureStatus === "affected") return calcADAffected(inherited, partners, parents.some((p) => !p.affected && !parents.some((o) => o !== p && o.affected)), penetrance);
  if (inherited > 0) return calcADNotAffected(node.figureStatus, parents.filter((p) => p.affected).length, inherited, penetrance, ctx);
  if (siblings.some((s) => s.affected)) {
    return assumedNoRisk("An affected sibling alone does not establish recurrence risk; more evidence is needed.");
  }
  return assumedNoRisk("There is not enough information to estimate a disease risk.");
}

// ─── X-linked dominant (XLD) ──────────────────────────────────────────────────

// An affected individual's figures describe transmission to their children.
function calcXLDAffected(node: RCalcNode, penetrance?: number): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const isMale   = node.type === "male";
  const isFemale = node.type === "female";

  if (!isMale && !isFemale) return assumedNoRisk("Sex is unknown; X-linked transmission to children cannot be estimated.");
  const self = entry("Individual is affected", 1, "posterior", "self");
  if (isMale) {
    basis.push("Affected male — hemizygous (X-linked dominant).");
    mathSteps.push("Genotype: XDY (affected male)");
    basis.push("These figures describe transmission from the father, not disease. The mother's genotype does not change them.");
    mathSteps.push("Daughters inherit their father's X chromosome.");
    mathSteps.push("Sons inherit their father's Y chromosome.");
    return {
      entries: [
        self,
        entry("All daughters inherit the paternal X variant", 1, "transmission", "child"),
        ...diseaseEntries("Risk each daughter is affected", 1, penetrance, "child"),
        entry("Sons inherit the paternal X variant", 0, "transmission", "child"),
        ...diseaseEntries("Risk each son is affected", 0, penetrance, "child"),
      ],
      basis, confidence: "strong", mathSteps,
    };
  }
  basis.push("Affected female. Her genotype is not tested, so the figures assume she is heterozygous (one copy of the X-linked dominant variant). A homozygous mother would pass the variant to every child.");
  mathSteps.push("Genotype: XDX (assumed from affected phenotype)");
  mathSteps.push("P(child inherits XD) = 0.5");
  return {
    entries: [
      self,
      ...transmissionEntries("Risk each son", 0.5, penetrance, " (assumes heterozygous, full penetrance)", "child"),
      ...transmissionEntries("Risk each daughter", 0.5, penetrance, " (assumes heterozygous, full penetrance)", "child"),
    ],
    basis, confidence: "inferred", mathSteps,
  };
}

// The daughter of an affected father inherits his variant for certain. Unaffected status is then a
// question of penetrance: below 100% she can carry the variant without showing it; at 100% it is a conflict.
function calcXLDDaughterOfAffectedFather(status: PhenotypeStatus, penetrance: number | undefined): RiskResult {
  const basis = ["Affected father — she inherits his affected X, so the chance is 100% (X-linked dominant)."];
  const mathSteps = ["Father passes affected XD to all daughters.", "P(daughter inherits variant) = 1.0"];
  const figures = notAffectedFigures(status, 1, penetrance, "Risk individual carries the variant", { label: "Risk individual inherits the variant (assumes full penetrance)", kind: "transmission" });
  if (figures === null) {
    return {
      entries: [],
      basis: [...basis, "She is recorded as unaffected, but with full penetrance an affected father means she would be affected. Her record conflicts with the model, so no risk is given."],
      confidence: "assumed",
    };
  }
  return {
    entries: figures,
    basis: [...basis, ...statusBasis(status, penetrance)],
    confidence: "strong",
    mathSteps,
  };
}

// A son or daughter of an affected mother: each child has a 50% chance of inheriting her variant.
// The father's status does not change a son's figures. A daughter also depends on the father, so her basis says what is assumed about him.
function calcXLDChildOfAffectedMother(
  child: "son" | "daughter" | "child",
  status: PhenotypeStatus,
  penetrance: number | undefined,
  fatherBasis: string[],
): RiskResult {
  const figures = notAffectedFigures(status, 0.5, penetrance, "Risk individual carries the variant", { label: "Risk individual inherits the variant (assumes heterozygous mother, full penetrance)", kind: "transmission" });
  if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  return {
    entries: figures,
    basis: [
      "Affected mother — each child has a 50% chance of inheriting her variant (X-linked dominant).",
      "Assumes the mother is heterozygous (one copy of the variant). A homozygous mother would pass the variant to every child.",
      ...fatherBasis,
      ...statusBasis(status, penetrance),
    ],
    confidence: "inferred",
    mathSteps: ["Mother passes affected XD to child with 50% probability.", `P(${child} inherits variant) = 0.5`],
  };
}

// A recorded unaffected father is assumed not to carry the variant. Below 100% penetrance he could carry it
// without showing it, which would raise a daughter's risk. That is not estimated here.
function unaffectedFatherBasis(penetrance: number | undefined): string[] {
  const assumption = "The unaffected father is assumed not to carry the variant.";
  if (penetrance === undefined || penetrance === 1) return [assumption];
  return [assumption, "With penetrance below 100%, he could carry the variant without showing it. That would raise her risk, which is not estimated here."];
}

// The figures for a person who is not affected: the status (unaffected or unknown) decides how they are conditioned.
function calcXLDNotAffected(node: RCalcNode, parents: RCalcNode[], penetrance: number | undefined): RiskResult {
  const status = node.figureStatus;
  const isMale   = node.type === "male";
  const isFemale = node.type === "female";
  const affectedFather = parents.find((p) => p.type === "male" && p.affected);
  const affectedMother = parents.find((p) => p.type === "female" && p.affected);
  const father = parents.find((p) => p.type === "male");

  if (isFemale) {
    if (affectedFather) return calcXLDDaughterOfAffectedFather(status, penetrance);
    if (affectedMother && father) return calcXLDChildOfAffectedMother("daughter", status, penetrance, unaffectedFatherBasis(penetrance));
    if (affectedMother) {
      return assumedNoRisk("The father's variant status is unknown; there is insufficient evidence for an exact risk.");
    }
    return assumedNoRisk("There is insufficient evidence to estimate X-linked risk.");
  }

  if (isMale) {
    if (affectedMother) return calcXLDChildOfAffectedMother("son", status, penetrance, []);
    return assumedNoRisk("Mother's variant status is unknown; there is insufficient evidence to estimate risk.");
  }

  return calcXLDUnknownSex(node, parents, affectedFather, affectedMother, penetrance);
}

// Sex is unknown: the result is weighted 50% male and 50% female.
function calcXLDUnknownSex(
  node: RCalcNode,
  parents: RCalcNode[],
  affectedFather: RCalcNode | undefined,
  affectedMother: RCalcNode | undefined,
  penetrance: number | undefined,
): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];

  if (affectedFather && affectedMother) {
    basis.push("Sex of individual is unknown — result mathematically weighted (50% male, 50% female).");
    basis.push("Assumes the affected mother is heterozygous (one copy of the X-linked dominant variant).");
    basis.push(...statusBasis(node.figureStatus, penetrance));
    mathSteps.push("P(child affected) = 0.5 (if female, affected) * 1.0 + 0.5 (if male, affected) * 0.5 = 0.75");
    // Only a stored unaffected status changes the figures. A derived one keeps the plain figures below.
    if (node.recorded && node.figureStatus === "unaffected") {
      const figures = unaffectedFigures(0.75, penetrance, "Risk individual carries the variant");
      if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
      return { entries: figures, basis, confidence: "inferred", mathSteps };
    }
    const entries = penetrance === undefined
      ? [entry("Risk individual is affected (assumes heterozygous mother, full penetrance)", 0.75, "disease", "self")]
      : [entry("Risk individual inherits the variant", 0.75, "transmission", "self"), ...diseaseEntries("Risk individual is affected", 0.75, penetrance, "self")];
    return { entries, basis, confidence: "inferred", mathSteps };
  }
  // An unaffected father and an affected mother: a heterozygous mother gives 50% to a son or a daughter alike.
  const father = parents.find((p) => p.type === "male");
  if (affectedMother && father) {
    return calcXLDChildOfAffectedMother("child", node.figureStatus, penetrance, [
      ...unaffectedFatherBasis(penetrance),
      "Sex is unknown. A son and a daughter have the same 50% chance, so no sex weighting is needed.",
    ]);
  }
  if (affectedFather || affectedMother) {
    return assumedNoRisk("The other parent's variant status is unknown; there is insufficient evidence for an exact risk.");
  }
  if (parents.some((p) => p.affected)) {
    return assumedNoRisk("An affected parent's sex is not recorded, so it is unclear whether the variant comes from the father or the mother.");
  }
  return assumedNoRisk("There is insufficient evidence to estimate X-linked risk.");
}

export function calcXLD(ctx: RiskContext): RiskResult {
  if (ctx.node.figureStatus === "affected") return calcXLDAffected(ctx.node, ctx.penetrance);
  return calcXLDNotAffected(ctx.node, ctx.parents, ctx.penetrance);
}
