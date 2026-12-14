import { calculateKinship } from "./inbreeding";
import { stripPlaceholders } from "./placeholderFilter";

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

function isStatusUnknown(node: Pick<RCalcNode, "affected" | "interview">): boolean {
  return Boolean(node.interview?.statusUnknown) && !node.affected;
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

// Helper to recursively infer parent carrier status in AR
function getARCarrierProbability(
  p: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
  parentRole: string,
): number {
  if (p.affected || p.carrier) {
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (explicitly marked carrier/affected)`);
    return 1.0;
  }

  // Check if they have an affected child (obligate carrier)
  const children = getChildren(p.id, edges)
    .map((id) => byId.get(id))
    .filter(Boolean) as RCalcNode[];
  if (children.some((c) => c.affected)) {
    basis.push(`${parentRole} has affected child — inferred as obligate carrier.`);
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (inferred from affected child)`);
    return 1.0;
  }

  // Check grandparents
  const grandparentIds = getParents(p.id, edges);
  const grandparents = grandparentIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];

  if (grandparents.some((g) => g.affected)) {
    basis.push(`${parentRole}'s parent is affected — ${parentRole} is obligate carrier.`);
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (obligate carrier from affected grandparent)`);
    return 1.0;
  }
  if (grandparents.some((g) => g.carrier)) {
    basis.push(`${parentRole}'s parent is carrier — ${parentRole} has 50% carrier risk.`);
    mathSteps.push(`P(${parentRole} carrier) = 0.5 (inherited risk from carrier grandparent)`);
    return 0.5;
  }

  // Check siblings (uncles/aunts)
  const siblingIds = getSiblings(p.id, edges);
  const siblings = siblingIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];
  if (siblings.some((s) => s.affected)) {
    if (isStatusUnknown(p)) {
      basis.push(`${parentRole}'s sibling is affected and ${parentRole}'s status is unknown — 50% carrier risk.`);
      mathSteps.push(`P(${parentRole} carrier) = 0.5 (affected uncle/aunt; ${parentRole} status unknown)`);
      return 0.5;
    }
    basis.push(`${parentRole}'s sibling is affected — ${parentRole} has 2/3 carrier risk.`);
    mathSteps.push(`P(${parentRole} carrier) = 2/3 (inferred from affected uncle/aunt)`);
    return 2 / 3;
  }

  return 0;
}

// ─── Mode calculators ─────────────────────────────────────────────────────────

function calcAD(node: RCalcNode, parents: RCalcNode[], affectedSiblings: number): RiskResult {
  const basis: string[] = [];
  const mathSteps: string[] = [];
  const affectedParents = parents.filter((p) => p.affected).length;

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
    basis.push(`${affectedSiblings} affected sibling(s) — possible parent carrier with reduced penetrance.`);
    mathSteps.push(
      "P(individual inherits allele | affected sibling, unaffected parents) = 0.25 (reduced penetrance / germline mosaicism estimate)",
    );
    return {
      entries: [entry("Risk individual is affected", 0.25)],
      basis,
      confidence: "inferred",
      mathSteps,
    };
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

function calcAR(
  node: RCalcNode,
  parents: RCalcNode[],
  siblings: RCalcNode[],
  safeNodes: RCalcNode[],
  safeEdges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  POP_CARRIER: number,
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
      partnerF = calculateKinship(node.id, partnerId, safeNodes, safeEdges);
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

  // Traverse grandparents and siblings to infer parent probabilities
  const p0 = parents[0];
  const p1 = parents[1];
  let p0Prob = 0;
  let p1Prob = 0;

  if (p0) p0Prob = getARCarrierProbability(p0, safeEdges, byId, basis, mathSteps, p0.label || "Parent 1");
  if (p1) p1Prob = getARCarrierProbability(p1, safeEdges, byId, basis, mathSteps, p1.label || "Parent 2");

  // If siblings are affected, both shared parents are obligate carriers
  for (const sib of siblings) {
    if (sib.affected) {
      const sibParents = getParents(sib.id, safeEdges);
      const sharedParents = sibParents.filter((id) => p0 && p1 && (id === p0.id || id === p1.id));
      if (sharedParents.length === 2 && p0 && p1) {
        p0Prob = 1.0;
        p1Prob = 1.0;
        if (!basis.some((b) => b.includes("inferred as obligate"))) {
          basis.push(`Sibling (${sib.label || sib.id}) is affected — both parents inferred as obligate carriers.`);
        }
      } else if (sharedParents.length === 1 && p0 && p1) {
        const sharedId = sharedParents[0];
        if (sharedId === p0.id) p0Prob = 1.0;
        if (sharedId === p1.id) p1Prob = 1.0;
        const sharedNode = sharedId === p0.id ? p0 : p1;
        if (!basis.some((b) => b.includes("half-sibling"))) {
          basis.push(
            `Half-sibling (${sib.label || sib.id}) is affected — ${sharedNode.label || "shared parent"} inferred as obligate carrier.`,
          );
        }
      }
    }
  }

  const F = p0 && p1 ? calculateKinship(p0.id, p1.id, safeNodes, safeEdges) : 0;

  const unknown = isStatusUnknown(node);

  if (p0Prob === 1.0 && p1Prob === 1.0) {
    if (!basis.some((b) => b.includes("carrier") || b.includes("obligate"))) {
      basis.push("Both parents are known/obligate carriers.");
    }
    mathSteps.push("P(individual affected) = 1.0 * 1.0 * 0.25 = 0.25");
    if (unknown) {
      basis.push("Individual's affected status is unknown — carrier risk is unconditioned (50%).");
      mathSteps.push("P(individual carrier | status unknown) = 0.5 (no unaffected 2/3 reduction)");
      return {
        entries: [
          entry("Risk individual is affected", 0.25),
          entry("Risk individual is a carrier", 0.5),
          entry("Risk each child is affected (partner pop. rate)", 0.5 * 0.25 * boundedPc),
        ],
        basis,
        confidence: "strong",
        mathSteps,
      };
    }
    mathSteps.push("P(individual carrier | unaffected) = 2/3");
    return {
      entries: [
        entry("Risk individual is affected", 0.25),
        entry("Risk individual is a carrier (given unaffected)", 2 / 3),
        entry("Risk each child is affected (partner pop. rate)", (2 / 3) * 0.25 * boundedPc),
      ],
      basis,
      confidence: "strong",
      mathSteps,
    };
  }

  if (p0Prob > 0 && p1Prob > 0) {
    const affectedRisk = p0Prob * p1Prob * 0.25;
    const priorCarrier = 0.5 * (p0Prob + p1Prob - p0Prob * p1Prob);
    const carrierRisk = arCarrierRisk(priorCarrier, affectedRisk, unknown);
    if (!basis.some((b) => b.includes("carrier") || b.includes("obligate"))) {
      basis.push("Both parents have inferred carrier risk.");
    }
    mathSteps.push(
      `P(individual affected) = P(p1 carrier) * P(p2 carrier) * 0.25 = ${p0Prob.toFixed(3)} * ${p1Prob.toFixed(3)} * 0.25 = ${pct(affectedRisk)}`,
    );
    mathSteps.push(
      unknown
        ? `P(individual carrier | status unknown) = 0.5*(p1 + p2 - p1*p2) = ${pct(carrierRisk)}`
        : `P(individual carrier | unaffected) = 0.5*(p1 + p2 - p1*p2) / (1 - P(affected)) = ${pct(carrierRisk)}`,
    );
    return {
      entries: [
        entry("Risk individual is affected", affectedRisk),
        entry(
          unknown ? "Risk individual is a carrier" : "Risk individual is a carrier (given unaffected)",
          carrierRisk,
        ),
        entry("Risk each child is affected (partner pop. rate)", carrierRisk * 0.25 * boundedPc),
      ],
      basis,
      confidence: p0Prob === 1.0 || p1Prob === 1.0 ? "strong" : "inferred",
      mathSteps,
    };
  }

  if (p0Prob > 0 || p1Prob > 0) {
    const knownProb = p0Prob > 0 ? p0Prob : p1Prob;
    if (knownProb === 1.0 && F === 0) {
      if (!basis.some((b) => b.includes("carrier"))) {
        basis.push("One parent identified as carrier.");
      }
      mathSteps.push(`P(individual carrier) = 0.5; P(individual affected) = 0 (other parent assumed non-carrier)`);
      return {
        entries: [
          entry("Risk individual is a carrier", 0.5),
          entry("Risk individual is affected", 0),
          entry("Risk each child is affected (partner pop. rate)", 0.5 * 0.25 * boundedPc),
        ],
        basis,
        confidence: "strong",
        mathSteps,
      };
    }

    const otherProb = F > 0 ? Math.min(1, 2 * F + Math.max(0, 1 - 2 * F) * boundedPc) : boundedPc;
    const affectedRisk = knownProb * otherProb * 0.25;
    const priorCarrier = 0.5 * (knownProb + otherProb - knownProb * otherProb);
    const carrierRisk = arCarrierRisk(priorCarrier, affectedRisk, unknown);

    if (F > 0) {
      basis.push(`Parents are related (F = ${(F * 100).toFixed(2)}%) — child affected risk is elevated.`);
      mathSteps.push(`Inbreeding Coefficient of individual: F = ${(F * 100).toFixed(2)}%`);
      mathSteps.push(`P(other parent carrier | IBD + pop) = 2F + (1 - 2F)*Pc = ${pct(otherProb)}`);
    } else if (!basis.some((b) => b.includes("carrier"))) {
      basis.push("One parent has inferred carrier risk; other uses population carrier frequency.");
    }
    mathSteps.push(
      `P(individual affected) = ${knownProb.toFixed(3)} * ${otherProb.toFixed(3)} * 0.25 = ${pct(affectedRisk)}`,
    );

    return {
      entries: [
        entry("Risk individual is affected", affectedRisk),
        entry(
          knownProb === 1.0 && !unknown
            ? "Risk individual is a carrier (given unaffected)"
            : "Risk individual is a carrier",
          carrierRisk,
        ),
        entry("Risk each child is affected (partner pop. rate)", carrierRisk * 0.25 * boundedPc),
      ],
      basis,
      confidence: knownProb === 1.0 ? "strong" : "inferred",
      mathSteps,
    };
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

function calcXLD(node: RCalcNode, parents: RCalcNode[]): RiskResult {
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
  }

  if (isMale) {
    if (affectedMother) {
      basis.push("Affected mother — each child has 50% risk (X-linked dominant).");
      mathSteps.push("Mother passes affected XD to child with 50% probability.");
      mathSteps.push("P(son affected) = 0.5");
      return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
    }
    basis.push("Sons: not at risk (inherit Y from father)");
    mathSteps.push("Father passes Y chromosome. Mother passes normal X.");
    mathSteps.push("P(son affected) = 0");
    return { entries: [entry("Risk individual is affected", 0)], basis, confidence: "strong", mathSteps };
  }

  // Unknown sex / pregnancy / sab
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

  if (affectedParents === 0) {
    basis.push("No affected parents identified — low risk unless de novo.");
    mathSteps.push("P(individual affected) = 0.01 (baseline population risk)");
    return { entries: [entry("Risk individual is affected", 0.01)], basis, confidence: "assumed", mathSteps };
  }

  basis.push(`${affectedParents} affected parent(s) identified.`);
  mathSteps.push("P(individual affected) = 0.5");
  return { entries: [entry("Risk individual is affected", 0.5)], basis, confidence: "strong", mathSteps };
}

// ─── Main export ──────────────────────────────────────────────────────────────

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
): RiskResult {
  const filtered = stripPlaceholders(nodes, edges);
  const KNOWN_NODE_TYPES = new Set(["male", "female", "unknown", "pregnancy", "sab"]);
  const safeNodes = filtered.nodes
    .filter((n): n is RCalcNode => KNOWN_NODE_TYPES.has(n.type))
    .map((n) => n as RCalcNode);
  const safeEdges = filtered.edges as RCalcEdge[];

  const byId = new Map(safeNodes.map((n) => [n.id, n]));
  const node = byId.get(nodeId);
  if (!node) return { entries: [], basis: ["Node not found."], confidence: "assumed" };

  const parentIds = getParents(nodeId, safeEdges);
  const parents = parentIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];
  const siblingIds = getSiblings(nodeId, safeEdges);
  const siblings = siblingIds.map((id) => byId.get(id)).filter(Boolean) as RCalcNode[];
  const affectedSiblings = siblings.filter((s) => s.affected).length;

  const POP_CARRIER = popCarrier !== undefined ? popCarrier : 1 / 50;

  switch (mode) {
    case "AD":
      return calcAD(node, parents, affectedSiblings);
    case "AR":
      return calcAR(node, parents, siblings, safeNodes, safeEdges, byId, POP_CARRIER);
    case "XLR":
      return calcXLR(node, parents, siblings, safeEdges, byId);
    case "XLD":
      return calcXLD(node, parents);
  }
}
