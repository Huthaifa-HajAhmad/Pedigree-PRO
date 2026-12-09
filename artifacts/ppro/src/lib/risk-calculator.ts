import { autosomalKinship } from "./kinship";
import { penetrancePercent } from "./risk-penetrance";
import { affectedFromStatus, getPhenotypeStatus, PhenotypeStatus } from "./risk-phenotype";
import { calcAD, calcXLD } from "./risk-dominant";
import { calcAR } from "./risk-recessive";
import { calcXLR } from "./risk-x-linked-recessive";
import {
  assumedNoRisk,
  getParents,
  getSiblings,
  InheritanceMode,
  RCalcEdge,
  RCalcNode,
  RiskContext,
  RiskResult,
} from "./risk-shared";

export type { InheritanceMode, RiskEntry, RiskResult } from "./risk-shared";

// Used when no penetrance is set: every figure then assumes full penetrance.
// Penetrance is the chance that a person with the variant shows the disease.
const PENETRANCE_ASSUMPTION = "No penetrance value was supplied, so disease figures assume full penetrance: every person who inherits the variant is treated as affected. Each percentage is therefore a variant transmission probability, which equals disease risk only under that assumption.";

// Carrier figures for unaffected people (such as 2/3) are not changed by penetrance. Only shown when penetrance is below 100%.
const RECESSIVE_CARRIER_NOTE = "Carrier figures for unaffected people (such as 2/3) still assume full penetrance, so they do not change with penetrance.";

// The basis lines that say which penetrance was used.
function penetranceNotes(mode: InheritanceMode, penetrance: number | undefined): string[] {
  if (penetrance === undefined) return [PENETRANCE_ASSUMPTION];
  const set = `Penetrance set to ${penetrancePercent(penetrance)}.`;
  if (mode === "AD" || mode === "XLD" || penetrance === 1) return [set];
  return [set, RECESSIVE_CARRIER_NOTE];
}

// ─── Main export ──────────────────────────────────────────────────────────────

// penetrance (optional): the chance that a person with the variant shows the disease, from above 0 to 1.
// Leave it out to assume full penetrance.
export function computeRisk(
  nodes: { id: string; type: string; affected: boolean; carrier: boolean; label?: string; phenotypeStatus?: PhenotypeStatus }[],
  edges: { type: string; sourceId: string; targetId: string }[],
  nodeId: string,
  mode: InheritanceMode,
  popCarrier?: number,
  penetrance?: number,
): RiskResult {
  if (penetrance !== undefined && !(penetrance > 0 && penetrance <= 1)) {
    return assumedNoRisk("Penetrance must be above 0% and at most 100%.");
  }
  const result = computeModeRisk(nodes, edges, nodeId, mode, popCarrier, penetrance);
  if (result.entries.length === 0) return result;
  return { ...result, basis: [...result.basis, ...penetranceNotes(mode, penetrance)] };
}

const KNOWN_NODE_TYPES = new Set(["male", "female", "unknown", "pregnancy", "sab"]);

function computeModeRisk(
  nodes: { id: string; type: string; affected: boolean; carrier: boolean; label?: string; phenotypeStatus?: PhenotypeStatus }[],
  edges: { type: string; sourceId: string; targetId: string }[],
  nodeId: string,
  mode: InheritanceMode,
  popCarrier: number | undefined,
  penetrance: number | undefined,
): RiskResult {
  if (popCarrier !== undefined && (!Number.isFinite(popCarrier) || popCarrier < 0 || popCarrier > 1)) {
    return assumedNoRisk("Carrier frequency must be a number between 0 and 1.");
  }
  // The phenotype is read once here. `affected` is then kept in step with it, so the modes use one source.
  const safeNodes: RCalcNode[] = nodes
    .filter((n) => KNOWN_NODE_TYPES.has(n.type))
    .map((n) => {
      const phenotype = getPhenotypeStatus(n);
      // A recorded "unaffected" is always conditioned on that record. A derived one keeps the figures it always had:
      // AD and XLD condition it only when penetrance is set, and the other modes do not condition it.
      const recorded = n.phenotypeStatus !== undefined;
      const derivedConditioned = (mode === "AD" || mode === "XLD") && penetrance !== undefined;
      const figureStatus = phenotype === "unaffected" && !recorded && !derivedConditioned ? "unknown" : phenotype;
      return {
        id: n.id, type: n.type as RCalcNode["type"], affected: affectedFromStatus(phenotype), carrier: n.carrier,
        label: n.label, phenotype, recorded, figureStatus,
      };
    });
  const safeEdges = edges as RCalcEdge[];

  const byId = new Map(safeNodes.map((n) => [n.id, n]));
  const node = byId.get(nodeId);
  if (!node) return assumedNoRisk("Node not found.");
  const kinship = autosomalKinship(safeNodes, safeEdges);
  if (!kinship) return assumedNoRisk("The pedigree has invalid parent relationships.");

  const parents = getParents(nodeId, safeEdges).map((id) => byId.get(id)).filter((p): p is RCalcNode => !!p);
  const siblings = getSiblings(nodeId, safeEdges).map((id) => byId.get(id)).filter((s): s is RCalcNode => !!s);
  const partnerIds = [...new Set(safeEdges
    .filter((e) => e.type !== "parent-child" && (e.sourceId === nodeId || e.targetId === nodeId))
    .map((e) => (e.sourceId === nodeId ? e.targetId : e.sourceId)))];
  const partners = partnerIds.map((id) => byId.get(id)).filter((p): p is RCalcNode => !!p);

  const ctx: RiskContext = { node, byId, edges: safeEdges, parents, siblings, partnerIds, partners, popCarrier, penetrance, kinship };
  switch (mode) {
    case "AD":  return calcAD(ctx);
    case "AR":  return calcAR(ctx);
    case "XLR": return calcXLR(ctx);
    case "XLD": return calcXLD(ctx);
  }
}
