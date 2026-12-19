import { calculateKinship, type KinshipEvaluator } from "./inbreeding";
import { stripPlaceholders } from "./placeholderFilter";

export interface ComputeRiskOptions {
  /** Skip redundant placeholder filtering when callers already pass stripped data. */
  preStripped?: boolean;
  /** Shared memoized kinship graph to avoid rebuilding O(N^2) kinship tables per member. */
  kinshipEvaluator?: KinshipEvaluator;
}

// ─── Minimal canvas shape types ───────────────────────────────────────────────

interface RCalcNode {
  id: string;
  type: "male" | "female" | "unknown" | "pregnancy" | "sab";
  affected: boolean;
  carrier: boolean;
  label?: string;
  isPlaceholder?: boolean;
  interview?: { statusUnknown?: boolean };
}

function isStatusUnknown(node: Pick<RCalcNode, "affected" | "interview" | "isPlaceholder">): boolean {
  // Kept placeholders (joining/bridging nodes) were never asked about, so treat them as unknown unless affected.
  return Boolean(node.interview?.statusUnknown || node.isPlaceholder) && !node.affected;
}

function arCarrierRisk(priorCarrier: number, affectedRisk: number, statusUnknown: boolean): number {
  if (statusUnknown) return priorCarrier;
  return affectedRisk < 1 ? priorCarrier / (1 - affectedRisk) : 0;
}

interface RCalcEdge {
  type: "couple" | "parent-child" | "consanguinity" | "divorced" | "separated";
  sourceId: string;
  targetId: string;
}

// ─── Public types ─────────────────────────────────────────────────────────────

export type InheritanceMode = "AD" | "AR" | "XLR" | "XLD";

export interface RiskEntry {
  label: string;
  value: number; // 0–1
  percent: string;
  tier: "low" | "moderate" | "high";
}

export interface RiskResult {
  entries: RiskEntry[];
  basis: string[];
  confidence: "strong" | "inferred" | "assumed";
  mathSteps?: string[];
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

function tier(v: number): "low" | "moderate" | "high" {
  if (v < 0.1) return "low";
  if (v < 0.4) return "moderate";
  return "high";
}

function pct(v: number): string {
  if (v === 0) return "0%";
  if (v >= 0.995) return "100%";
  if (v <= 0.004) return "<1%";
  const p = v * 100;
  if (p === Math.round(p)) return `${p.toFixed(0)}%`;
  return `${p.toFixed(1)}%`;
}

function entry(label: string, value: number): RiskEntry {
  const safe = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  return { label, value: safe, percent: pct(safe), tier: tier(safe) };
}

// ─── Graph traversal ──────────────────────────────────────────────────────────

function getParents(nodeId: string, edges: RCalcEdge[]): string[] {
  return edges.filter((e) => e.type === "parent-child" && e.targetId === nodeId).map((e) => e.sourceId);
}

function getChildren(nodeId: string, edges: RCalcEdge[]): string[] {
  return edges.filter((e) => e.type === "parent-child" && e.sourceId === nodeId).map((e) => e.targetId);
}

function getSiblings(nodeId: string, edges: RCalcEdge[]): string[] {
  const parents = getParents(nodeId, edges);
  if (parents.length === 0) return [];
  const s = new Set<string>();
  for (const pid of parents) getChildren(pid, edges).forEach((c) => s.add(c));
  s.delete(nodeId);
  return [...s];
}

function getPartner(nodeId: string, edges: RCalcEdge[]): string | null {
  const coupleEdge = edges.find(
    (e) => (e.type === "couple" || e.type === "consanguinity") && (e.sourceId === nodeId || e.targetId === nodeId),
  );
  if (!coupleEdge) return null;
  return coupleEdge.sourceId === nodeId ? coupleEdge.targetId : coupleEdge.sourceId;
}

interface ARParentState {
  carrierProb: number;
  affectedProb: number;
  transmitProb: number;
  certain: boolean;
}

interface ARSiblingEvidence {
  affectedFull: boolean;
  affectedFullSingleGp: boolean;
  affectedHalf: boolean;
}

function classifyARSiblingEvidence(
  pId: string,
  grandparentIds: string[],
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
): ARSiblingEvidence {
  const gpSet = new Set(grandparentIds.filter((id) => byId.has(id)));
  if (gpSet.size === 0) {
    return { affectedFull: false, affectedFullSingleGp: false, affectedHalf: false };
  }
  let confirmedFull = false;
  let singleGpFull = false;
  let affectedHalf = false;

  for (const sibId of getSiblings(pId, edges)) {
    const sib = byId.get(sibId);
    if (!sib?.affected) continue;
    const sibParentSet = new Set(getParents(sib.id, edges).filter((id) => byId.has(id)));
    let shared = 0;
    for (const id of sibParentSet) {
      if (gpSet.has(id)) shared++;
    }
    if (shared >= 2) {
      confirmedFull = true;
    } else if (shared === 1) {
      // Only treat as half-sibling when both people have two recorded parents and share exactly one.
      if (gpSet.size >= 2 && sibParentSet.size >= 2) affectedHalf = true;
      else singleGpFull = true;
    }
  }
  return {
    affectedFull: confirmedFull || singleGpFull,
    affectedFullSingleGp: !confirmedFull && singleGpFull,
    affectedHalf,
  };
}

function getARTwoCarrierParentPrior(
  src: string,
  role: string,
  unknown: boolean,
  basis: string[],
  mathSteps: string[],
): ARParentState {
  if (unknown) {
    basis.push(`${src} and ${role}'s status is unknown — 1/2 carrier, 1/4 affected (transmits allele at 1/2).`);
    mathSteps.push(`P(${role} Aa) = 0.5, P(${role} aa) = 0.25 => P(${role} transmits a) = 0.5 (status unknown)`);
    return { carrierProb: 0.5, affectedProb: 0.25, transmitProb: 0.5, certain: false };
  }
  basis.push(`${src} — ${role} has 2/3 carrier risk.`);
  mathSteps.push(`P(${role} carrier) = 2/3 => P(${role} transmits a) = 1/3`);
  return { carrierProb: 2 / 3, affectedProb: 0, transmitProb: 1 / 3, certain: false };
}

function getARAffectedGrandparentState(
  affGp: number,
  carGp: number,
  sibEv: ARSiblingEvidence,
  unknown: boolean,
  basis: string[],
  mathSteps: string[],
  role: string,
): ARParentState | null {
  if (affGp >= 2) {
    basis.push(`${role}'s parents are both affected — ${role} is affected (aa).`);
    mathSteps.push(`P(${role} affected) = 1.0; P(${role} transmits a) = 1.0`);
    return { carrierProb: 0, affectedProb: 1, transmitProb: 1.0, certain: true };
  }
  if (affGp === 1 && (carGp >= 1 || sibEv.affectedFull) && unknown) {
    const gpNote = sibEv.affectedFullSingleGp ? " (only one shared grandparent recorded)" : "";
    const reason =
      carGp >= 1
        ? `${role} has one affected and one carrier parent`
        : `${role} has one affected parent and an affected sibling${gpNote} (other parent is an obligate carrier)`;
    basis.push(`${reason} and ${role}'s status is unknown.`);
    mathSteps.push(`P(${role} Aa) = 0.5, P(${role} aa) = 0.5 => P(${role} transmits a) = 0.75`);
    return { carrierProb: 0.5, affectedProb: 0.5, transmitProb: 0.75, certain: false };
  }
  if (affGp === 1) {
    basis.push(`${role}'s parent is affected — ${role} is obligate carrier.`);
    mathSteps.push(`P(${role} carrier) = 1.0 (obligate carrier from affected grandparent)`);
    return { carrierProb: 1.0, affectedProb: 0, transmitProb: 0.5, certain: true };
  }
  return null;
}

function getARGrandparentState(
  p: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
  role: string,
): ARParentState | null {
  const gpIds = getParents(p.id, edges);
  const gps = gpIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];
  const affGp = gps.filter((g) => g.affected).length;
  const carGp = gps.filter((g) => g.carrier).length;
  const sibEv = classifyARSiblingEvidence(p.id, gpIds, edges, byId);
  const unknown = isStatusUnknown(p);

  const affectedGpState = getARAffectedGrandparentState(affGp, carGp, sibEv, unknown, basis, mathSteps, role);
  if (affectedGpState) return affectedGpState;

  if (carGp >= 2 || sibEv.affectedFull) {
    const gpNote = sibEv.affectedFullSingleGp ? " (only one shared grandparent recorded)" : "";
    const src = sibEv.affectedFull ? `${role}'s sibling is affected${gpNote}` : `${role}'s parents are carriers`;
    return getARTwoCarrierParentPrior(src, role, unknown, basis, mathSteps);
  }
  if (carGp === 1 || sibEv.affectedHalf) {
    const src = carGp === 1 ? `${role}'s parent is carrier` : `${role}'s half-sibling is affected`;
    basis.push(`${src} — ${role} has 50% carrier risk.`);
    mathSteps.push(`P(${role} carrier) = 0.5 => P(${role} transmits a) = 0.25`);
    return { carrierProb: 0.5, affectedProb: 0, transmitProb: 0.25, certain: false };
  }
  return null;
}

function updateARParentForAffectedChildren(
  gpState: ARParentState,
  affectedChildCount: number,
  basis: string[],
  mathSteps: string[],
  role: string,
): ARParentState {
  // Exact likelihood for k affected children given parent genotype (co-parent factor cancels):
  // L(AA) = 0, L(Aa) = (1/2)^k, L(aa) = 1^k = 1.
  const weightAa = gpState.carrierProb * Math.pow(0.5, affectedChildCount);
  const weightaa = gpState.affectedProb;
  const denom = weightAa + weightaa;
  const postCarrier = denom > 0 ? weightAa / denom : 0;
  const postAffected = denom > 0 ? weightaa / denom : 1;
  const postTransmit = 0.5 * postCarrier + postAffected;
  const childWord = affectedChildCount === 1 ? "child" : "children";
  basis.push(
    `${role} has ${affectedChildCount} affected ${childWord} and ${role}'s status is unknown — carries at least one variant allele.`,
  );
  mathSteps.push(
    `Bayesian update (k=${affectedChildCount} affected ${childWord}, L(Aa)=0.5^${affectedChildCount}, L(aa)=1): P(${role} Aa) = ${postCarrier.toFixed(3)}, P(${role} aa) = ${postAffected.toFixed(3)}`,
  );
  return { carrierProb: postCarrier, affectedProb: postAffected, transmitProb: postTransmit, certain: true };
}

// Helper to infer parent genotype & allele transmission probability in AR
function getARParentState(
  p: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
  role: string,
): ARParentState {
  if (p.affected) {
    mathSteps.push(`P(${role} affected) = 1.0 => P(${role} transmits a) = 1.0`);
    return { carrierProb: 0, affectedProb: 1, transmitProb: 1.0, certain: true };
  }
  if (p.carrier) {
    mathSteps.push(`P(${role} carrier) = 1.0 => P(${role} transmits a) = 0.5`);
    return { carrierProb: 1.0, affectedProb: 0, transmitProb: 0.5, certain: true };
  }

  // Buffer grandparent basis/mathSteps and commit only when gpState is actually used.
  const gpBasis: string[] = [];
  const gpMathSteps: string[] = [];
  const gpState = getARGrandparentState(p, edges, byId, gpBasis, gpMathSteps, role);

  if (gpState?.affectedProb === 1) {
    basis.push(...gpBasis);
    mathSteps.push(...gpMathSteps);
    return gpState;
  }

  const affectedChildCount = getChildren(p.id, edges).filter((id) => byId.get(id)?.affected).length;
  if (affectedChildCount > 0) {
    if (gpState && gpState.affectedProb > 0 && isStatusUnknown(p) && gpState.transmitProb > 0) {
      basis.push(...gpBasis);
      mathSteps.push(...gpMathSteps);
      return updateARParentForAffectedChildren(gpState, affectedChildCount, basis, mathSteps, role);
    }
    basis.push(`${role} has affected child — inferred as obligate carrier.`);
    mathSteps.push(`P(${role} carrier) = 1.0 (inferred from affected child) => P(${role} transmits a) = 0.5`);
    return { carrierProb: 1.0, affectedProb: 0, transmitProb: 0.5, certain: true };
  }

  if (gpState) {
    basis.push(...gpBasis);
    mathSteps.push(...gpMathSteps);
    return gpState;
  }
  return { carrierProb: 0, affectedProb: 0, transmitProb: 0, certain: false };
}

// ─── Mode calculators ─────────────────────────────────────────────────────────

function countSharedUnknownParents(parents: RCalcNode[], siblings: RCalcNode[], safeEdges: RCalcEdge[]): number {
  const affectedSibParentIds = new Set<string>();
  for (const sib of siblings) {
    if (!sib.affected) continue;
    for (const pid of getParents(sib.id, safeEdges)) {
      affectedSibParentIds.add(pid);
    }
  }
  return parents.filter((p) => isStatusUnknown(p) && affectedSibParentIds.has(p.id)).length;
}

function calcADAffectedSibling(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  affectedSiblings: number,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const sharedUnknownParents = countSharedUnknownParents(parents, siblings, safeEdges);
  if (sharedUnknownParents > 0) {
    basis.push(
      `${affectedSiblings} affected sibling(s) and ${sharedUnknownParents} parent(s) with unknown status — cannot exclude an affected parent (up to 50% risk).`,
    );
    mathSteps.push(
      "Parent affected status is not known — conservatively assuming potential parental transmission (P = 0.5)",
    );
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "inferred", mathSteps };
  }
  basis.push(`${affectedSiblings} affected sibling(s) — possible parent carrier with reduced penetrance.`);
  mathSteps.push(
    "P(individual inherits allele | affected sibling, unaffected parents) = 0.25 (reduced penetrance / germline mosaicism estimate)",
  );
  return { entries: [entry("Risk individual is affected", 0.25)], basis, confidence: "inferred", mathSteps };
}

function calcAD(node: RCalcNode, parents: RCalcNode[], siblings: RCalcNode[], safeEdges: RCalcEdge[]): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const affectedParents = parents.filter((p) => p.affected).length;
  const affectedSiblings = siblings.filter((s) => s.affected).length;

  if (node.affected) {
    basis.push("Individual is affected — likely heterozygous for dominant variant.");
    mathSteps.push("Individual genotype: Aa (affected)");
    mathSteps.push("P(child inherits variant) = 0.5 (Mendelian dominant transmission)");
    return {
      entries: [
        entry("Risk to each child", 0.5),
        entry("Risk to each sibling", affectedParents > 0 || affectedSiblings > 0 ? 0.5 : 0.05),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  if (affectedParents >= 1) {
    basis.push(`${affectedParents} affected parent(s) identified.`);
    mathSteps.push("P(affected parent transmits allele) = 0.5");
    mathSteps.push("P(individual affected) = 0.5");
    return {
      entries: [entry("Risk individual is affected", 0.5), entry("Risk to each child (if individual affected)", 0.5)],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  if (affectedSiblings >= 1) {
    return calcADAffectedSibling(parents, siblings, safeEdges, affectedSiblings, basis, mathSteps);
  }

  basis.push("No affected relatives identified — assuming low de novo or reduced-penetrance risk.");
  mathSteps.push("P(individual affected) = 0.01 (baseline population risk)");
  return {
    entries: [entry("Risk individual is affected", 0.01), entry("Risk to each child (if affected)", 0.5)],
    basis,
    confidence: "assumed",
    mathSteps,
  };
}

function calcARBothParents(
  p0State: ARParentState,
  p1State: ARParentState,
  unknown: boolean,
  boundedPc: number,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const t0 = p0State.transmitProb;
  const t1 = p1State.transmitProb;
  const affectedRisk = t0 * t1;
  const priorCarrier = t0 + t1 - 2 * affectedRisk;
  const carrierRisk = arCarrierRisk(priorCarrier, affectedRisk, unknown);
  // If index is certainly aa (affectedRisk >= 1), they transmit a with probability 1 even if marked unaffected.
  const indexTransmit = unknown || affectedRisk >= 1 ? 0.5 * carrierRisk + affectedRisk : 0.5 * carrierRisk;
  const childAffectedRisk = indexTransmit * 0.5 * boundedPc;

  const hasParentBasis = basis.some(
    (b) => b.includes("carrier") || b.includes("obligate") || b.includes("transmits") || b.includes("allele"),
  );
  if (!hasParentBasis) {
    basis.push(
      p0State.certain && p1State.certain
        ? "Both parents are known/obligate carriers."
        : "Both parents have inferred allele transmission risk.",
    );
  }
  mathSteps.push(`P(individual affected) = ${t0.toFixed(3)} * ${t1.toFixed(3)} = ${pct(affectedRisk)}`);
  if (unknown) {
    basis.push(
      "Individual's affected status is unknown — carrier risk is unconditioned and offspring risk includes possible aa transmission.",
    );
  }
  mathSteps.push(
    `P(individual carrier | ${unknown ? "status unknown" : "unaffected"}) = ${pct(carrierRisk)}; P(transmits a) = ${indexTransmit.toFixed(3)}`,
  );

  return {
    entries: [
      entry("Risk individual is affected", affectedRisk),
      entry(unknown ? "Risk individual is a carrier" : "Risk individual is a carrier (given unaffected)", carrierRisk),
      entry("Risk each child is affected (partner pop. rate)", childAffectedRisk),
    ],
    basis,
    confidence: p0State.certain || p1State.certain ? "strong" : "inferred",
    mathSteps,
  };
}

function calcARSingleParent(
  known: ARParentState,
  F: number,
  unknown: boolean,
  boundedPc: number,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const knownT = known.transmitProb;
  if (known.certain && F === 0) {
    const carrierRisk = known.affectedProb === 1 ? 1 : knownT;
    if (!basis.some((b) => b.includes("carrier") || b.includes("affected"))) {
      basis.push("One parent identified as carrier/affected.");
    }
    mathSteps.push(
      `P(individual carrier) = ${pct(carrierRisk)}; P(individual affected) = 0 (other parent assumed non-carrier)`,
    );
    return {
      entries: [
        entry("Risk individual is a carrier", carrierRisk),
        entry("Risk individual is affected", 0),
        entry("Risk each child is affected (partner pop. rate)", 0.5 * carrierRisk * 0.5 * boundedPc),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  const otherProb = F > 0 ? Math.min(1, 2 * F + Math.max(0, 1 - 2 * F) * boundedPc) : boundedPc;
  const otherT = 0.5 * otherProb;
  const affectedRisk = knownT * otherT;
  const priorCarrier = knownT + otherT - 2 * affectedRisk;
  const carrierRisk = arCarrierRisk(priorCarrier, affectedRisk, unknown);
  // If index is certainly aa (affectedRisk >= 1), they transmit a with probability 1 even if marked unaffected.
  const indexTransmit = unknown || affectedRisk >= 1 ? 0.5 * carrierRisk + affectedRisk : 0.5 * carrierRisk;
  const childAffectedRisk = indexTransmit * 0.5 * boundedPc;

  if (F > 0) {
    basis.push(`Parents are related (F = ${(F * 100).toFixed(2)}%) — child affected risk is elevated.`);
    mathSteps.push(`Inbreeding Coefficient of individual: F = ${(F * 100).toFixed(2)}%`);
    mathSteps.push(`P(other parent carrier | IBD + pop) = 2F + (1 - 2F)*Pc = ${pct(otherProb)}`);
  } else if (!basis.some((b) => b.includes("carrier") || b.includes("transmits"))) {
    basis.push("One parent has inferred transmission risk; other uses population carrier frequency.");
  }
  mathSteps.push(`P(individual affected) = ${knownT.toFixed(3)} * ${otherT.toFixed(3)} = ${pct(affectedRisk)}`);

  return {
    entries: [
      entry("Risk individual is affected", affectedRisk),
      entry(
        known.certain && !unknown ? "Risk individual is a carrier (given unaffected)" : "Risk individual is a carrier",
        carrierRisk,
      ),
      entry("Risk each child is affected (partner pop. rate)", childAffectedRisk),
    ],
    basis,
    confidence: known.certain ? "strong" : "inferred",
    mathSteps,
  };
}

function noteAffectedSiblingBasis(
  siblings: RCalcNode[],
  p0: RCalcNode | undefined,
  p1: RCalcNode | undefined,
  p0State: ARParentState,
  p1State: ARParentState,
  safeEdges: RCalcEdge[],
  basis: string[],
): void {
  if (!p0 || !p1) return;
  for (const sib of siblings) {
    if (!sib.affected) continue;
    const sibParents = getParents(sib.id, safeEdges);
    const shared = sibParents.filter((id) => id === p0.id || id === p1.id);
    if (shared.length === 2) {
      const bothStrictCarriers = p0State.affectedProb === 0 && p1State.affectedProb === 0;
      const msg = bothStrictCarriers
        ? `Sibling (${sib.label || sib.id}) is affected — both parents inferred as obligate carriers.`
        : `Sibling (${sib.label || sib.id}) is affected — both parents inferred to carry at least one variant allele.`;
      if (!basis.some((b) => b.includes("inferred as obligate") || b.includes("at least one variant allele"))) {
        basis.push(msg);
      }
    } else if (shared.length === 1) {
      const sharedNode = shared[0] === p0.id ? p0 : p1;
      if (!basis.some((b) => b.includes("half-sibling"))) {
        basis.push(
          `Half-sibling (${sib.label || sib.id}) is affected — ${sharedNode.label || "shared parent"} carries at least one variant allele.`,
        );
      }
    }
  }
}

function calcAR(
  node: RCalcNode,
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeNodes: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  POP_CARRIER: number,
  kinshipEvaluator?: KinshipEvaluator,
): RiskResult {
  const boundedPc = Math.min(1, Math.max(0, POP_CARRIER));
  const basis: string[] = [];
  const mathSteps: string[] = [`Hardy-Weinberg Population Carrier Frequency (Pc) = ${pct(boundedPc)}`];

  if (node.affected) {
    basis.push("Individual is affected — homozygous or compound heterozygous.");
    mathSteps.push("Individual genotype: aa (affected)");
    mathSteps.push("P(child inherits variant from individual) = 1.0");
    mathSteps.push(`P(child affected) = 1.0 * Pc * 0.5 = 0.5 * Pc = ${pct(0.5 * boundedPc)}`);
    return {
      entries: [
        entry("Individual is affected", 1),
        entry("Risk each child is a carrier", 0.5),
        entry("Risk each child is affected (partner pop. carrier rate)", 0.5 * boundedPc),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  // Check child consanguinity if index node is confirmed carrier
  let partnerF = 0;
  if (node.carrier) {
    const partnerId = getPartner(node.id, safeEdges);
    if (partnerId) {
      partnerF = kinshipEvaluator
        ? kinshipEvaluator.phi(node.id, partnerId)
        : calculateKinship(node.id, partnerId, safeNodes, safeEdges);
    }
  }

  if (node.carrier) {
    basis.push("Individual is a confirmed carrier.");
    mathSteps.push("Individual genotype: Aa (carrier)");
    mathSteps.push("P(child inherits variant from individual) = 0.5");

    let affectedRisk = 0.25 * boundedPc;
    if (partnerF > 0) {
      const partnerCarrierProb = Math.min(1, 2 * partnerF + Math.max(0, 1 - 2 * partnerF) * boundedPc);
      affectedRisk = 0.25 * partnerCarrierProb;
      basis.push(`Partner is related (F_child = ${(partnerF * 100).toFixed(2)}%) — child affected risk is elevated.`);
      mathSteps.push(`Inbreeding Coefficient of child: F = ${(partnerF * 100).toFixed(2)}%`);
      mathSteps.push(`P(partner carrier | IBD + pop) = 2F + (1 - 2F) * Pc = ${pct(partnerCarrierProb)}`);
      mathSteps.push(`P(child affected) = 0.25 * P(partner carrier) = ${pct(affectedRisk)}`);
    } else {
      mathSteps.push(
        `P(child affected) = 0.5 (individual transmits) * Pc (partner carrier) * 0.5 = 0.25 * Pc = ${pct(affectedRisk)}`,
      );
    }

    return {
      entries: [
        entry("Individual is a carrier", 1),
        entry("Risk each child is a carrier (partner pop. rate)", 0.5),
        entry("Risk each child is affected (partner pop. rate)", affectedRisk),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  const p0 = parents[0];
  const p1 = parents[1];
  const emptyState: ARParentState = { carrierProb: 0, affectedProb: 0, transmitProb: 0, certain: false };
  const p0State = p0 ? getARParentState(p0, safeEdges, byId, basis, mathSteps, p0.label || "Parent 1") : emptyState;
  const p1State = p1 ? getARParentState(p1, safeEdges, byId, basis, mathSteps, p1.label || "Parent 2") : emptyState;

  noteAffectedSiblingBasis(siblings, p0, p1, p0State, p1State, safeEdges, basis);

  const F =
    p0 && p1
      ? kinshipEvaluator
        ? kinshipEvaluator.phi(p0.id, p1.id)
        : calculateKinship(p0.id, p1.id, safeNodes, safeEdges)
      : 0;
  const unknown = isStatusUnknown(node);

  if (p0State.transmitProb > 0 && p1State.transmitProb > 0) {
    return calcARBothParents(p0State, p1State, unknown, boundedPc, basis, mathSteps);
  }
  if (p0State.transmitProb > 0 || p1State.transmitProb > 0) {
    const known = p0State.transmitProb > 0 ? p0State : p1State;
    return calcARSingleParent(known, F, unknown, boundedPc, basis, mathSteps);
  }

  if (F > 0) {
    // Wright's inbreeding equilibrium under Hardy-Weinberg:
    // Pc = 2*q*(1-q) => q = (1 - sqrt(1 - 2*min(Pc, 0.5))) / 2
    // P(aa) = q^2 * (1 - F) + q * F
    // P(Aa) = 2 * p * q * (1 - F)
    const hwPc = Math.min(0.5, boundedPc);
    const q = (1 - Math.sqrt(Math.max(0, 1 - 2 * hwPc))) / 2;
    const p = 1 - q;
    const affectedRisk = q * q * (1 - F) + q * F;
    const carrierRisk = 2 * p * q * (1 - F);

    basis.push(`Parents are related (F = ${(F * 100).toFixed(2)}%) — individual has elevated risk of being affected.`);
    mathSteps.push(`Inbreeding Coefficient of individual: F = ${(F * 100).toFixed(2)}%`);
    mathSteps.push(`Allele freq q = (1 - sqrt(1 - 2*Pc)) / 2 = ${q.toFixed(5)}`);
    mathSteps.push(`P(individual affected) = q^2*(1 - F) + q*F = ${pct(affectedRisk)}`);
    mathSteps.push(`P(individual carrier) = 2*p*q*(1 - F) = ${pct(carrierRisk)}`);

    return {
      entries: [entry("Risk individual is affected", affectedRisk), entry("Risk individual is a carrier", carrierRisk)],
      basis,
      confidence: "inferred",
      mathSteps,
    };
  }

  basis.push("No family history data — using population carrier rate.");
  mathSteps.push(`P(individual affected) = Pc^2 * 0.25 = ${pct(boundedPc * boundedPc * 0.25)}`);
  return {
    entries: [
      entry("Population carrier risk", boundedPc),
      entry("Risk each child is affected (both parents at pop. rate)", boundedPc * boundedPc * 0.25),
    ],
    basis,
    confidence: "assumed",
    mathSteps,
  };
}

function calcXLR(
  node: RCalcNode,
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const isMale = node.type === "male";
  const isFemale = node.type === "female";

  const mother = parents.find((p) => p.type === "female");
  const father = parents.find((p) => p.type === "male");

  // Identify affected maternal brothers
  const affectedMaternalBrothers: RCalcNode[] = [];
  if (mother) {
    for (const sib of siblings) {
      if (sib.type === "male" && sib.affected) {
        const sibParents = getParents(sib.id, safeEdges);
        if (sibParents.includes(mother.id)) {
          affectedMaternalBrothers.push(sib);
        }
      }
    }
  }

  // Traverse mother up to grandparents
  let grandparentMotherCarrier = false;
  let grandfatherMotherAffected = false;
  if (mother) {
    const motherParents = getParents(mother.id, safeEdges)
      .map((id) => byId.get(id))
      .filter(Boolean) as RCalcNode[];
    grandfatherMotherAffected = motherParents.some((gp) => gp.type === "male" && gp.affected);
    grandparentMotherCarrier = motherParents.some((gp) => gp.type === "female" && (gp.carrier || gp.affected));

    // Check maternal uncles
    const motherSiblings = getSiblings(mother.id, safeEdges)
      .map((id) => byId.get(id))
      .filter(Boolean) as RCalcNode[];
    const affectedUncles = motherSiblings.filter((s) => s.type === "male" && s.affected);

    if (grandfatherMotherAffected) {
      basis.push("Maternal grandfather is affected — mother is obligate carrier.");
      mathSteps.push("Mother carrier probability = 1.0 (obligate carrier from affected father)");
    } else if (affectedMaternalBrothers.length > 0) {
      basis.push(`${affectedMaternalBrothers.length} affected brother(s) — mother inferred as obligate carrier.`);
      mathSteps.push("Mother carrier probability = 1.0 (inferred obligate carrier from affected sons)");
    } else if (grandparentMotherCarrier) {
      basis.push("Maternal grandmother is a carrier — mother has 50% carrier risk.");
      mathSteps.push("Mother carrier probability = 0.5 (inherited risk from carrier mother)");
    } else if (affectedUncles.length > 0) {
      const uncle = affectedUncles[0];
      if (uncle) {
        basis.push(`Maternal uncle (${uncle.label || uncle.id}) is affected — mother has 50% carrier risk.`);
        mathSteps.push("Mother carrier probability = 0.5 (inherited risk from carrier grandmother)");
      }
    }
  }

  const motherSibs = mother
    ? getSiblings(mother.id, safeEdges)
        .map((id) => byId.get(id))
        .filter((s): s is RCalcNode => !!s)
    : [];
  const motherCarrierProb = mother
    ? mother.carrier || mother.affected || affectedMaternalBrothers.length > 0 || grandfatherMotherAffected
      ? 1.0
      : grandparentMotherCarrier || motherSibs.some((s) => s.type === "male" && s.affected)
        ? 0.5
        : 0.02
    : 0.02;

  if (mother && !mother.carrier && !mother.affected && motherCarrierProb === 0.02) {
    mathSteps.push("Mother carrier probability = 0.02 (baseline population rate)");
  }

  const fatherIsAffected = father ? father.affected : false;

  if (node.affected && isMale) {
    basis.push("Affected male — hemizygous for X-linked variant.");
    mathSteps.push("Genotype: XaY (affected)");
    mathSteps.push("All daughters inherit Xa (obligate carriers)");
    mathSteps.push("All sons inherit Y (not at risk)");
    return {
      entries: [
        entry("Individual is affected", 1),
        entry("All daughters will be obligate carriers", 1),
        entry("Sons: not at risk (inherit Y)", 0),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  if (node.carrier && isFemale) {
    basis.push("Confirmed female carrier.");
    mathSteps.push("Genotype: XAXa (carrier)");
    mathSteps.push("P(son affected) = 0.5");
    mathSteps.push("P(daughter carrier) = 0.5");
    return {
      entries: [
        entry("Individual is a carrier", 1),
        entry("Risk each son is affected", 0.5),
        entry("Risk each daughter is a carrier", 0.5),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  if (isMale) {
    if (motherCarrierProb === 1.0) {
      if (!basis.some((b) => b.includes("mother"))) {
        basis.push("Mother is a known/obligate carrier.");
      }
      mathSteps.push("P(individual affected) = P(mother carrier) * 0.5 = 1.0 * 0.5 = 0.5");
      return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
    }
    if (motherCarrierProb === 0.5) {
      mathSteps.push("P(individual affected) = P(mother carrier) * 0.5 = 0.5 * 0.5 = 0.25");
      return { entries: [entry("Risk individual is affected", 0.25)], basis, confidence: "strong", mathSteps };
    }
    basis.push("No carrier mother identified — low risk unless de novo.");
    mathSteps.push("P(individual affected) = 0.001 (baseline de novo risk)");
    return { entries: [entry("Risk individual is affected", 0.001)], basis, confidence: "assumed", mathSteps };
  }

  if (isFemale) {
    if (fatherIsAffected) {
      if (motherCarrierProb === 1.0) {
        basis.push("Affected father and carrier mother — daughter is at risk of being affected.");
        mathSteps.push("Father transmits Xa (1.0). Mother transmits Xa (0.5).");
        mathSteps.push("P(daughter affected) = 0.5");
        mathSteps.push("P(daughter carrier) = 0.5");
        return {
          entries: [
            entry("Risk individual is affected", 0.5),
            entry("Risk individual is a carrier", 0.5),
            entry("Risk each son is affected", 0.5),
            entry("Risk each daughter is a carrier", 0.5),
          ],
          basis,
          confidence: "strong",
          mathSteps,
        };
      }
      basis.push("Affected father — daughter is an obligate carrier (X-linked recessive).");
      mathSteps.push("Father transmits Xa (1.0). Unaffected mother transmits XA (1.0).");
      mathSteps.push("P(daughter carrier) = 1.0 (obligate)");
      return {
        entries: [
          entry("Individual is an obligate carrier", 1),
          entry("Risk each son is affected", 0.5),
          entry("Risk each daughter is a carrier", 0.5),
        ],
        basis,
        confidence: "strong",
        mathSteps,
      };
    }
    if (motherCarrierProb > 0.02) {
      if (!basis.some((b) => b.includes("mother"))) {
        basis.push("Mother is a known/obligate carrier.");
      }
      const carrierRisk = motherCarrierProb * 0.5;
      const sonRisk = carrierRisk * 0.5;
      mathSteps.push(
        `P(individual carrier) = P(mother carrier) * 0.5 = ${motherCarrierProb} * 0.5 = ${pct(carrierRisk)}`,
      );
      mathSteps.push(`P(son affected) = P(individual carrier) * 0.5 = ${pct(sonRisk)}`);
      return {
        entries: [entry("Risk individual is a carrier", carrierRisk), entry("Risk each son is affected", sonRisk)],
        basis,
        confidence: "strong",
        mathSteps,
      };
    }
    basis.push("No affected father or carrier mother identified.");
    mathSteps.push("P(individual carrier) = 0.01 (baseline population risk)");
    return { entries: [entry("Risk individual is a carrier", 0.01)], basis, confidence: "assumed", mathSteps };
  }

  // Unknown sex / pregnancy / sab
  basis.push("Sex of individual is unknown — result mathematically weighted (50% male, 50% female).");
  if (motherCarrierProb === 1.0 && fatherIsAffected) {
    mathSteps.push("P(child affected) = 0.5 (if male, affected) * 0.5 + 0.5 (if female, affected) * 0.5 = 0.25");
    return {
      entries: [entry("Risk child is affected", 0.25), entry("Risk child is a carrier", 0.25)],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }
  if (motherCarrierProb === 1.0) {
    mathSteps.push(
      "P(child carrier or affected) = 0.5 (if male, affected) * 0.5 + 0.5 (if female, carrier) * 0.5 = 0.5",
    );
    return {
      entries: [entry("Risk child is carrier or affected", 0.5)],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }
  if (fatherIsAffected) {
    mathSteps.push("P(child carrier) = 0.5 (if female, carrier) * 0.5 = 0.5");
    return {
      entries: [entry("Risk child is a carrier (if female)", 0.5)],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  mathSteps.push("P(affected or carrier) = 0.005 (baseline population risk)");
  return { entries: [entry("Risk affected or carrier (combined)", 0.005)], basis, confidence: "assumed", mathSteps };
}

function isExplainedByAffectedFather(sib: RCalcNode, sibParentIds: string[], byId: Map<string, RCalcNode>): boolean {
  // Affected fathers transmit XD to all daughters, so an affected father explains an affected sister.
  if (sib.type !== "female") return false;
  return sibParentIds.some((pid) => {
    const p = byId.get(pid);
    return p?.type === "male" && p.affected;
  });
}

function findUnknownParentExplainingAffectedSib(
  candidateParents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
): RCalcNode | undefined {
  for (const parent of candidateParents) {
    if (!isStatusUnknown(parent)) continue;
    const hasUnexplainedSib = siblings.some((sib) => {
      if (!sib.affected) return false;
      const sibParents = getParents(sib.id, safeEdges);
      if (!sibParents.includes(parent.id)) return false;
      if (isExplainedByAffectedFather(sib, sibParents, byId)) return false;
      if (parent.type === "male" && sib.type === "male") return false;
      return true;
    });
    if (hasUnexplainedSib) return parent;
  }
  return undefined;
}

function calcXLDMaleUnknownMother(
  mother: RCalcNode,
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  if (findUnknownParentExplainingAffectedSib([mother], siblings, safeEdges, byId)) {
    basis.push(
      "Affected sibling sharing this mother and mother's affected status is unknown — cannot exclude maternal X-linked dominant transmission (up to 50% if inherited from the mother).",
    );
    mathSteps.push(
      "Mother's status is not known; affected sibling sharing this mother present — upper-bound P(son affected) = 0.5 (up to 50% if inherited from the mother).",
    );
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "inferred", mathSteps };
  }
  basis.push("Cannot be reliably estimated: mother's status unknown (assumed 1% baseline).");
  mathSteps.push(
    "Father passes Y chromosome. Mother's affected status is unknown — P(son affected) = 0.01 (assumed baseline).",
  );
  return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
}

function calcXLDMale(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  affectedMother: RCalcNode | undefined,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  if (affectedMother) {
    basis.push("Affected mother — each child has 50% risk (X-linked dominant).");
    mathSteps.push("Mother passes affected XD to child with 50% probability.");
    mathSteps.push("P(son affected) = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (parents.some((p) => p.affected && p.type !== "male")) {
    // An affected parent of unknown sex could be the mother, so report the 50% maternal upper bound.
    basis.push(
      "Affected parent's sex is not recorded — cannot exclude maternal X-linked dominant transmission (a father's X is not passed to sons; if this parent is the mother, up to 50%).",
    );
    mathSteps.push(
      "Affected parent's sex is not recorded (a father's X is not passed to sons) — upper-bound P(son affected) = 0.5 (if this parent is the mother, up to 50%).",
    );
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "inferred", mathSteps };
  }
  const mother = parents.find((p) => p.type === "female");
  if (!mother) {
    basis.push(
      "Mother is not recorded — maternal X-linked dominant transmission cannot be excluded (assumed 1% baseline; a father's X is not passed to sons).",
    );
    mathSteps.push(
      "Mother is not recorded (father passes Y chromosome to sons) — P(son affected) = 0.01 (assumed baseline).",
    );
    return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
  }
  if (isStatusUnknown(mother)) {
    return calcXLDMaleUnknownMother(mother, siblings, safeEdges, byId, basis, mathSteps);
  }
  basis.push("Sons: not at risk (inherit Y from father)");
  mathSteps.push("Father passes Y chromosome. Mother passes normal X.");
  mathSteps.push("P(son affected) = 0");
  return { entries: [entry("Risk individual is affected", 0)], basis, confidence: "strong", mathSteps };
}

function calcXLDFemaleUnknownParent(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  // Check father first: an affected father transmits X to 100% of daughters (higher upper bound than mother's 50%).
  const orderedParents = [
    ...parents.filter((p) => p.type === "male"),
    ...parents.filter((p) => p.type === "female"),
    ...parents.filter((p) => p.type !== "male" && p.type !== "female"),
  ];
  const implicated = findUnknownParentExplainingAffectedSib(orderedParents, siblings, safeEdges, byId);
  if (implicated) {
    if (implicated.type === "male") {
      basis.push(
        "Affected sibling sharing this father and father's affected status is unknown — cannot exclude paternal X-linked dominant transmission (up to 100% if inherited from the father).",
      );
      mathSteps.push(
        "Father's status is not known; affected sibling sharing this father present — upper-bound P(daughter affected) = 1.0 (up to 100% if inherited from the father).",
      );
      return { entries: [entry("Risk individual is affected", 1)], basis, confidence: "inferred", mathSteps };
    }
    if (implicated.type === "female") {
      basis.push(
        "Affected sibling sharing this mother and mother's affected status is unknown — cannot exclude maternal X-linked dominant transmission (up to 50% if inherited from the mother).",
      );
      mathSteps.push(
        "Mother's status is not known; affected sibling sharing this mother present — upper-bound P(daughter affected) = 0.5 (up to 50% if inherited from the mother).",
      );
    } else {
      basis.push(
        "Affected sibling sharing an unknown-status parent — cannot exclude parental X-linked dominant transmission (up to 50% risk).",
      );
      mathSteps.push(
        "Parent affected status is unknown; affected sibling present — upper-bound P(daughter affected) = 0.5.",
      );
    }
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "inferred", mathSteps };
  }
  basis.push("Cannot be reliably estimated: parent's status unknown (assumed 1% baseline).");
  mathSteps.push("Parent status is unknown — P(daughter affected) = 0.01 (assumed baseline).");
  return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
}

function calcXLDFemale(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  affectedFather: RCalcNode | undefined,
  affectedMother: RCalcNode | undefined,
  affectedParents: number,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  if (affectedFather) {
    basis.push("Affected father — daughter has 100% risk (X-linked dominant).");
    mathSteps.push("Father passes affected XD to all daughters.");
    mathSteps.push("P(daughter affected) = 1.0");
    return { entries: [entry("Risk individual is affected", 1)], basis, confidence: "strong", mathSteps };
  }
  if (affectedMother) {
    basis.push("Affected mother — each child has 50% risk (X-linked dominant).");
    mathSteps.push("Mother passes affected XD to child with 50% probability.");
    mathSteps.push("P(daughter affected) = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (affectedParents > 0) {
    basis.push(`${affectedParents} affected parent(s) identified.`);
    mathSteps.push("P(daughter affected) = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (parents.some(isStatusUnknown)) {
    return calcXLDFemaleUnknownParent(parents, siblings, safeEdges, byId, basis, mathSteps);
  }
  basis.push("No affected parents identified — low risk unless de novo.");
  mathSteps.push("P(daughter affected) = 0.01 (baseline population risk)");
  return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
}

function calcXLDUnknownSexUnknownParent(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const orderedParents = [
    ...parents.filter((p) => p.type === "male"),
    ...parents.filter((p) => p.type === "female"),
    ...parents.filter((p) => p.type !== "male" && p.type !== "female"),
  ];
  const implicated = findUnknownParentExplainingAffectedSib(orderedParents, siblings, safeEdges, byId);
  if (implicated) {
    const parentRole = implicated.type === "male" ? "father" : implicated.type === "female" ? "mother" : "parent";
    basis.push(
      `Affected sibling sharing this ${parentRole} and ${parentRole}'s affected status is unknown — cannot exclude X-linked dominant transmission (up to 50% sex-weighted risk).`,
    );
    mathSteps.push(
      `${parentRole[0]!.toUpperCase()}${parentRole.slice(1)}'s status is not known; affected sibling present — sex-weighted upper-bound P(individual affected) = 0.5.`,
    );
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "inferred", mathSteps };
  }
  basis.push("Cannot be reliably estimated: parent's status unknown (assumed 1% baseline).");
  mathSteps.push("Parent status is unknown — P(individual affected) = 0.01 (assumed baseline).");
  return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
}

function calcXLDUnknownSex(
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  affectedFather: RCalcNode | undefined,
  affectedMother: RCalcNode | undefined,
  affectedParents: number,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  basis.push("Sex of individual is unknown — result mathematically weighted (50% male, 50% female).");
  if (affectedFather && affectedMother) {
    mathSteps.push("P(child affected) = 0.5 (if female, affected) * 1.0 + 0.5 (if male, affected) * 0.5 = 0.75");
    return { entries: [entry("Risk individual is affected", 0.75)], basis, confidence: "strong", mathSteps };
  }
  if (affectedFather) {
    mathSteps.push("P(child affected) = 0.5 (if female, affected) * 1.0 + 0.5 (if male, affected) * 0 = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (affectedMother) {
    mathSteps.push("P(child affected) = 0.5 (if female, affected) * 0.5 + 0.5 (if male, affected) * 0.5 = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (affectedParents > 0) {
    basis.push(`${affectedParents} affected parent(s) identified.`);
    mathSteps.push("P(individual affected) = 0.5");
    return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
  }
  if (parents.some(isStatusUnknown)) {
    return calcXLDUnknownSexUnknownParent(parents, siblings, safeEdges, byId, basis, mathSteps);
  }
  basis.push("No affected parents identified — low risk unless de novo.");
  mathSteps.push("P(individual affected) = 0.01 (baseline population risk)");
  return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
}

function calcXLD(
  node: RCalcNode,
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const isMale = node.type === "male";
  const isFemale = node.type === "female";
  const affectedParents = parents.filter((p) => p.affected).length;

  if (node.affected) {
    if (isMale) {
      basis.push("Affected male — hemizygous (X-linked dominant).");
      mathSteps.push("Genotype: XDY (affected male)");
      mathSteps.push("All daughters inherit XD (100% affected)");
      mathSteps.push("All sons inherit Y (not at risk)");
      return {
        entries: [entry("All daughters affected (obligate)", 1), entry("Sons: not at risk (inherit Y)", 0)],
        basis,
        confidence: "strong",
        mathSteps,
      };
    }
    basis.push("Affected female — likely heterozygous (X-linked dominant).");
    mathSteps.push("Genotype: XDX (affected female)");
    mathSteps.push("P(child inherits XD) = 0.5");
    return {
      entries: [entry("Risk each son is affected", 0.5), entry("Risk each daughter is affected", 0.5)],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  const affectedFather = parents.find((p) => p.type === "male" && p.affected);
  const affectedMother = parents.find((p) => p.type === "female" && p.affected);

  if (isFemale) {
    return calcXLDFemale(
      parents,
      siblings,
      safeEdges,
      byId,
      affectedFather,
      affectedMother,
      affectedParents,
      basis,
      mathSteps,
    );
  }

  if (isMale) {
    return calcXLDMale(parents, siblings, safeEdges, byId, affectedMother, basis, mathSteps);
  }

  return calcXLDUnknownSex(
    parents,
    siblings,
    safeEdges,
    byId,
    affectedFather,
    affectedMother,
    affectedParents,
    basis,
    mathSteps,
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

const KNOWN_NODE_TYPES = new Set(["male", "female", "unknown", "pregnancy", "sab"]);

export function computeRisk(
  nodes: {
    id: string;
    type: string;
    affected: boolean;
    carrier: boolean;
    label?: string;
    isPlaceholder?: boolean;
    interview?: { statusUnknown?: boolean };
  }[],
  edges: { type: string; sourceId: string; targetId: string }[],
  nodeId: string,
  mode: InheritanceMode,
  popCarrier?: number,
  options?: ComputeRiskOptions,
): RiskResult {
  const filtered = options?.preStripped ? { nodes, edges } : stripPlaceholders(nodes, edges);
  const safeNodes: RCalcNode[] = [];
  const byId = new Map<string, RCalcNode>();
  for (const rawNode of filtered.nodes) {
    if (KNOWN_NODE_TYPES.has(rawNode.type)) {
      const rn = rawNode as RCalcNode;
      safeNodes.push(rn);
      byId.set(rn.id, rn);
    }
  }
  const safeEdges = filtered.edges as RCalcEdge[];

  const node = byId.get(nodeId);
  if (!node) return { entries: [], basis: ["Node not found."], confidence: "assumed" };

  const parentIds = getParents(nodeId, safeEdges);
  const parents = parentIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];
  const siblingIds = getSiblings(nodeId, safeEdges);
  const siblings = siblingIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];

  const POP_CARRIER = popCarrier !== undefined ? popCarrier : 1 / 50;

  switch (mode) {
    case "AD":
      return calcAD(node, parents, siblings, safeEdges);
    case "AR":
      return calcAR(node, parents, siblings, safeNodes, safeEdges, byId, POP_CARRIER, options?.kinshipEvaluator);
    case "XLR":
      return calcXLR(node, parents, siblings, safeEdges, byId);
    case "XLD":
      return calcXLD(node, parents, siblings, safeEdges, byId);
  }
}
