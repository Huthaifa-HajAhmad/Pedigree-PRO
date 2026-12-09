import {
  conditionedLabel,
  penetrancePercent,
  PRIOR_BEFORE_UNAFFECTED_LABEL,
} from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";

// ─── Minimal canvas shape types ───────────────────────────────────────────────

export interface RCalcNode {
  id: string;
  type: "male" | "female" | "unknown" | "pregnancy" | "sab";
  affected: boolean;      // true exactly when phenotype is "affected"
  carrier: boolean;
  label?: string;
  // The phenotype as recorded (or derived from older data).
  phenotype: PhenotypeStatus;
  // True only when the phenotype is stored on the person, not derived from the older affected flag.
  recorded: boolean;
  // The status the focal person's own figures are conditioned on. It differs from `phenotype` only for a derived
  // "unaffected" with no penetrance set: those keep the plain figures, so older pedigrees do not change.
  figureStatus: PhenotypeStatus;
}

export interface RCalcEdge {
  type: "couple" | "parent-child" | "consanguinity" | "divorced" | "separated";
  sourceId: string;
  targetId: string;
}

// ─── Public types ─────────────────────────────────────────────────────────────

export type InheritanceMode = "AD" | "AR" | "XLR" | "XLD";

// What a figure means. Screens pick figures by this kind, not by their label text.
//   transmission: the chance a person inherits the variant or a genotype (no penetrance applied).
//   disease:      the chance a person is affected (penetrance applied; full penetrance when none is set).
//   prior:        the chance before the person's own recorded status is taken into account.
//   posterior:    the chance after the recorded status is taken into account, or the recorded status itself.
export type RiskKind = "transmission" | "disease" | "prior" | "posterior";

// Whose figure it is. "self" is the person the result is for. "child" is a relative: a child or a sibling.
export type RiskSubject = "self" | "child";

export interface RiskEntry {
  label: string;
  value: number;        // 0–1
  percent: string;
  tier: "low" | "moderate" | "high";
  kind: RiskKind;
  subject: RiskSubject;
  // True for a figure that is one of several alternative values for the same person (such as a mother who is
  // homozygous or a heterozygote). Alternatives are shown as a range.
  alternative?: boolean;
}

export interface RiskResult {
  entries: RiskEntry[];
  basis: string[];
  confidence: "strong" | "inferred" | "assumed";
  mathSteps?: string[];
}

// What a mode calculator needs to know about the focal person and their family.
export interface RiskContext {
  node: RCalcNode;
  byId: Map<string, RCalcNode>;
  edges: RCalcEdge[];
  parents: RCalcNode[];
  siblings: RCalcNode[];
  partnerIds: string[];    // unique ids of people joined to the focal person by a couple-type edge
  partners: RCalcNode[];   // the same people as nodes (people who are missing are dropped)
  popCarrier: number | undefined;
  penetrance: number | undefined;
  kinship: Map<string, Map<string, number>>;
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

export function tier(v: number): "low" | "moderate" | "high" {
  if (v < 0.10) return "low";
  if (v < 0.40) return "moderate";
  return "high";
}

export function pct(v: number): string {
  if (v === 0) return "0%";
  if (v >= 0.995) return "100%";
  if (v <= 0.004) return "<1%";
  const p = v * 100;
  if (p === Math.round(p)) return `${p.toFixed(0)}%`;
  return `${p.toFixed(1)}%`;
}

export function entry(label: string, value: number, kind: RiskKind, subject: RiskSubject): RiskEntry {
  return { label, value, percent: pct(value), tier: tier(value), kind, subject };
}

// The result for a request the calculator cannot answer, with the reason in `basis`.
export function assumedNoRisk(reason: string): RiskResult {
  return { entries: [], basis: [reason], confidence: "assumed" };
}

const UNAFFECTED_NOTE = "The individual is recorded as unaffected, so the affected genotype is excluded from their figures (Bayes' rule). With penetrance below 100%, some people with the genotype would still look unaffected, so that part stays possible. With no penetrance value, full penetrance is assumed.";

// Used when a person is recorded as unaffected but the model says they must be affected.
export const UNAFFECTED_CONFLICT = "The individual is recorded as unaffected, but the model says they must be affected. No risk is given, so check the record.";

const NOT_EXAMINED_NOTE = "The individual's status is not examined or not recorded, so their figures are not conditioned on an unaffected status. This figure is a prior risk that does not use their own status.";

const PRESYMPTOMATIC_NOTE = "For late-onset conditions, an unaffected status may be pre-symptomatic, so age-dependent penetrance should be used.";

// Figures that pass the variant on. Full penetrance keeps the old label; with penetrance set,
// the disease figure is added beside the transmission figure.
export function transmissionEntries(who: string, chance: number, penetrance: number | undefined, fullPenetranceTag: string, subject: RiskSubject): RiskEntry[] {
  if (penetrance === undefined) return [entry(`${who} inherits the variant${fullPenetranceTag}`, chance, "transmission", subject)];
  return [entry(`${who} inherits the variant`, chance, "transmission", subject), ...diseaseEntries(`${who} is affected`, chance, penetrance, subject)];
}

// The disease figure is the chance of the affected genotype times penetrance. Nothing is added without penetrance.
export function diseaseEntries(diseaseLabel: string, affectedGenotypeChance: number, penetrance: number | undefined, subject: RiskSubject): RiskEntry[] {
  if (penetrance === undefined) return [];
  return [entry(`${diseaseLabel} (penetrance ${penetrancePercent(penetrance)})`, affectedGenotypeChance * penetrance, "disease", subject)];
}

export interface GenotypeLabels {
  full: string;      // label without penetrance, where the figure is the disease risk
  genotype: string;  // label for the affected genotype when penetrance is set
  disease: string;   // label for the disease figure, shown as "<disease> (penetrance N%)"
}

// The affected individual's own genotype figure, shared by the recessive modules.
export const SELF_AFFECTED: GenotypeLabels = {
  full: "Risk individual is affected",
  genotype: "Risk individual has two variant copies",
  disease: "Risk individual is affected",
};

// Recessive and X-linked figures for the affected genotype. Without penetrance the figure keeps its full
// label. With penetrance, the genotype figure is shown and the disease figure (genotype × penetrance) is added beside it.
export function genotypeEntries(labels: GenotypeLabels, genotypeChance: number, penetrance: number | undefined, subject: RiskSubject): RiskEntry[] {
  if (penetrance === undefined) return [entry(labels.full, genotypeChance, "disease", subject)];
  return [entry(labels.genotype, genotypeChance, "transmission", subject), ...diseaseEntries(labels.disease, genotypeChance, penetrance, subject)];
}

// Chance of the affected genotype and of the carrier genotype, both given that the person is recorded unaffected.
// The affected genotype keeps only the share that does not show the disease: a × (1 − p) / (1 − a × p).
// Carriers never show the disease, so their share is only rescaled: c / (1 − a × p).
// Returns null when the record cannot be true (p = 1 and a = 1: the person must be affected).
export function conditionOnUnaffectedPair(
  affectedGenotype: number,
  carrierGenotype: number,
  penetrance: number | undefined,
): { affected: number; carrier: number } | null {
  const p = penetrance ?? 1;
  const notAffected = 1 - affectedGenotype * p;
  if (notAffected <= 0) return null;
  return {
    affected: (affectedGenotype * (1 - p)) / notAffected,
    carrier: carrierGenotype / notAffected,
  };
}

// Figures for a person recorded as unaffected: their prior chance, and the chance of the affected genotype
// once that record is taken into account. `conditionedWhat` names the posterior figure. Null when the record cannot be true.
export function unaffectedFigures(prior: number, penetrance: number | undefined, conditionedWhat: string): RiskEntry[] | null {
  const posterior = conditionOnUnaffectedPair(prior, 0, penetrance);
  if (posterior === null) return null;
  return [
    entry(PRIOR_BEFORE_UNAFFECTED_LABEL, prior, "prior", "self"),
    entry(conditionedLabel(conditionedWhat, penetrance), posterior.affected, "posterior", "self"),
  ];
}

// The unconditioned figure for someone who is not affected, in the wording the mode already used for it.
export interface PlainFigure {
  label: string;   // used when no penetrance is set
  kind: RiskKind;
}

// Figures for a person whose status is not "affected". A recorded unaffected status is conditioned on that record.
// Otherwise the plain chance is shared: the prior, or with penetrance set, the transmission and disease figures.
// Returns null when a recorded unaffected status cannot be true.
export function notAffectedFigures(
  status: PhenotypeStatus,
  prior: number,
  penetrance: number | undefined,
  conditionedWhat: string,
  plain: PlainFigure,
): RiskEntry[] | null {
  if (status === "unaffected") return unaffectedFigures(prior, penetrance, conditionedWhat);
  if (penetrance === undefined) return [entry(plain.label, prior, plain.kind, "self")];
  return [
    entry("Risk individual inherits the variant", prior, "transmission", "self"),
    ...diseaseEntries("Risk individual is affected", prior, penetrance, "self"),
  ];
}

// Basis lines that say how a person's status was used. Empty for an affected person.
export function statusBasis(status: PhenotypeStatus, penetrance: number | undefined): string[] {
  if (status === "affected") return [];
  if (status === "unknown") return [NOT_EXAMINED_NOTE];
  return penetrance === undefined || penetrance === 1 ? [UNAFFECTED_NOTE, PRESYMPTOMATIC_NOTE] : [UNAFFECTED_NOTE];
}

// ─── Graph traversal ──────────────────────────────────────────────────────────

export function getParents(nodeId: string, edges: RCalcEdge[]): string[] {
  return edges
    .filter((e) => e.type === "parent-child" && e.targetId === nodeId)
    .map((e) => e.sourceId);
}

export function getChildren(nodeId: string, edges: RCalcEdge[]): string[] {
  return edges
    .filter((e) => e.type === "parent-child" && e.sourceId === nodeId)
    .map((e) => e.targetId);
}

export function getSiblings(nodeId: string, edges: RCalcEdge[]): string[] {
  const parents = getParents(nodeId, edges);
  if (parents.length === 0) return [];
  const s = new Set<string>();
  for (const pid of parents) getChildren(pid, edges).forEach((c) => s.add(c));
  s.delete(nodeId);
  return [...s];
}

export function getPartner(nodeId: string, edges: RCalcEdge[]): string | null {
  const coupleEdge = edges.find(
    (e) => (e.type === "couple" || e.type === "consanguinity") &&
           (e.sourceId === nodeId || e.targetId === nodeId)
  );
  if (!coupleEdge) return null;
  return coupleEdge.sourceId === nodeId ? coupleEdge.targetId : coupleEdge.sourceId;
}
