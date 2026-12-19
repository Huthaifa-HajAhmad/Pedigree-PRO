import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { deriveFamilyBlocks } from "@/features/pedigree-editor/utils/family-blocks";
import {
  isAgeAnswered,
  isAskFieldAnswered,
  isStatusAnswered,
} from "@/features/pedigree-editor/utils/sweep-queue-extended";

export type InterviewClinicalStatus = "not_asked" | "unaffected" | "affected" | "unknown";

export interface NodeCoverageSummary {
  answered: number;
  total: number;
  ratio: number;
  isComplete: boolean;
}

/**
 * Resolves a node's true clinical interview status without conflating
 * unasked placeholders or newly created founders with explicit `"unknown"`.
 */
export function getInterviewClinicalStatus(node: PedigreeNode): InterviewClinicalStatus {
  if (!isStatusAnswered(node)) return "not_asked";
  if (node.affected) return "affected";
  if (node.interview?.statusUnknown) return "unknown";
  return "unaffected";
}

/**
 * Applies an explicit clinician clinical-status choice (`unaffected`, `affected`,
 * or `unknown`), promoting the node and marking `statusAsked: true`.
 */
export function applyInterviewClinicalStatus(
  node: PedigreeNode,
  next: Exclude<InterviewClinicalStatus, "not_asked">,
): PedigreeNode {
  return {
    ...node,
    isPlaceholder: false,
    affected: next === "affected",
    ...(next === "unknown" ? { carrier: false } : {}),
    interview: {
      ...node.interview,
      statusUnknown: next === "unknown",
      statusAsked: true,
    },
  };
}

/**
 * Computes per-node question coverage for radial SVG rings (`[0..1]`).
 */
export function computeNodeInterviewCoverage(node: PedigreeNode): NodeCoverageSummary {
  if (node.isPlaceholder) {
    return { answered: 0, total: 3, ratio: 0, isComplete: false };
  }
  const statusDone = isStatusAnswered(node);
  const ageDone = isAgeAnswered(node);
  const checks = [true, statusDone, ageDone];
  if (node.proband) {
    checks.push(node.type !== "unknown" || Boolean(node.interview?.sexUnknown));
    checks.push(isAskFieldAnswered(node.interview?.sibsAsked));
  }
  const answered = checks.filter(Boolean).length;
  const total = checks.length;
  return {
    answered,
    total,
    ratio: total > 0 ? answered / total : 0,
    isComplete: statusDone && ageDone,
  };
}

const COUPLE_EDGE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function roleBySex(type: PedigreeNode["type"], f: string, m: string, u: string): string {
  if (type === "female") return f;
  if (type === "male") return m;
  return u;
}

function classifyExtendedRelatives(canvas: CanvasData, proband: PedigreeNode, map: Map<string, string>): void {
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();

  for (const e of canvas.edges) {
    if (e.type === "parent-child") {
      const ps = parentsOf.get(e.targetId) ?? [];
      if (!ps.includes(e.sourceId)) ps.push(e.sourceId);
      parentsOf.set(e.targetId, ps);

      const cs = childrenOf.get(e.sourceId) ?? [];
      if (!cs.includes(e.targetId)) cs.push(e.targetId);
      childrenOf.set(e.sourceId, cs);
    } else if (COUPLE_EDGE_TYPES.has(e.type)) {
      const a = partnersOf.get(e.sourceId) ?? [];
      if (!a.includes(e.targetId)) a.push(e.targetId);
      partnersOf.set(e.sourceId, a);
      const b = partnersOf.get(e.targetId) ?? [];
      if (!b.includes(e.sourceId)) b.push(e.sourceId);
      partnersOf.set(e.targetId, b);
    }
  }

  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const probandParents = parentsOf.get(proband.id) ?? [];

  const setIfUnset = (id: string, role: string) => {
    const node = byId.get(id);
    if (!node) return;
    if (!map.has(id) || map.get(id) === "Relative") {
      map.set(id, node.label?.trim() || role);
    }
  };

  for (const pid of probandParents) {
    for (const gpId of parentsOf.get(pid) ?? []) {
      for (const ggpId of parentsOf.get(gpId) ?? []) {
        const ggp = byId.get(ggpId);
        if (ggp) setIfUnset(ggpId, roleBySex(ggp.type, "Great-GM", "Great-GF", "Great-GP"));
      }
    }
    for (const gpId of parentsOf.get(pid) ?? []) {
      for (const auId of childrenOf.get(gpId) ?? []) {
        if (auId === pid) continue;
        for (const cousinId of childrenOf.get(auId) ?? []) {
          setIfUnset(cousinId, "Cousin");
        }
      }
    }
  }

  for (const partnerId of partnersOf.get(proband.id) ?? []) {
    for (const pParentId of parentsOf.get(partnerId) ?? []) {
      const pp = byId.get(pParentId);
      if (pp) setIfUnset(pParentId, roleBySex(pp.type, "Partner's Mother", "Partner's Father", "Partner's Parent"));
    }
  }

  for (const childId of childrenOf.get(proband.id) ?? []) {
    for (const gcId of childrenOf.get(childId) ?? []) {
      const gc = byId.get(gcId);
      if (gc) setIfUnset(gcId, roleBySex(gc.type, "Granddaughter", "Grandson", "Grandchild"));
    }
  }

  for (const pid of probandParents) {
    for (const sibId of childrenOf.get(pid) ?? []) {
      if (sibId === proband.id) continue;
      for (const nnId of childrenOf.get(sibId) ?? []) {
        const nn = byId.get(nnId);
        if (nn) setIfUnset(nnId, roleBySex(nn.type, "Niece", "Nephew", "Niece/Nephew"));
      }
    }
  }
}

/**
 * Maps every node ID in a pedigree to a human-readable clinical role label
 * (never leaking internal generated IDs such as `fi_sib_...`).
 */
export function deriveRoleLabelMap(canvas: CanvasData): Map<string, string> {
  const map = new Map<string, string>();
  if (canvas.nodes.length === 0) return map;

  const blocks = deriveFamilyBlocks(canvas);
  for (const block of blocks) {
    for (const item of block.items) {
      map.set(item.node.id, item.node.label?.trim() || item.roleLabel);
    }
  }

  const proband = canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0]!;
  classifyExtendedRelatives(canvas, proband, map);

  for (const node of canvas.nodes) {
    if (!map.has(node.id)) {
      map.set(node.id, node.label?.trim() || "Relative");
    }
  }
  return map;
}
