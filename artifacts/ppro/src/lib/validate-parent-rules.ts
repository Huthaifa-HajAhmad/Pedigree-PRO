import { isCoupleEdge, nodeName } from "./validate-helpers";
import type { ValidationIssue } from "./validate-types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Pregnancies, miscarriages and stillbirths cannot be parents. Unknown-sex people cannot be parents either. */
function isIneligibleParent(node: PedigreeNode): boolean {
  return node.type === "pregnancy" || node.type === "sab" || node.type === "unknown" || !!node.stillbirth;
}

/** Pregnancies, miscarriages and stillbirths cannot have partners. */
function isIneligiblePartner(node: PedigreeNode): boolean {
  return node.type === "pregnancy" || node.type === "sab" || !!node.stillbirth;
}

function invalidParentIssue(nodes: PedigreeNode[], edge: PedigreeEdge, parent: PedigreeNode): ValidationIssue {
  const typeStr = parent.stillbirth ? "stillbirth" : parent.type;
  return {
    id: `invalid-parent-${edge.id}`,
    type: "invalid_parent_type",
    severity: "error",
    message: "Invalid parent type",
    detail: `"${parent.label || parent.id}" is a ${typeStr} but is marked as a parent of "${nodeName(nodes, edge.targetId)}". Pregnancies, stillbirths, spontaneous abortions (SABs), and individuals of unknown sex cannot be biological parents.`,
    nodeIds: [edge.sourceId],
    edgeIds: [edge.id],
  };
}

function invalidPartnerIssue(edge: PedigreeEdge, node: PedigreeNode): ValidationIssue {
  const typeStr = node.stillbirth ? "stillbirth" : node.type;
  return {
    id: `invalid-partner-${edge.id}-${node.id}`,
    type: "invalid_partner_type",
    severity: "error",
    message: "Invalid partner type",
    detail: `"${node.label || node.id}" is a ${typeStr} and cannot have partner or marriage connections.`,
    nodeIds: [node.id],
    edgeIds: [edge.id],
  };
}

/** Issues for one link whose ends both exist: a bad parent, or bad partners. */
function typeIssuesForEdge(nodes: PedigreeNode[], edge: PedigreeEdge): ValidationIssue[] {
  const srcNode = nodes.find((n) => n.id === edge.sourceId);
  const tgtNode = nodes.find((n) => n.id === edge.targetId);
  if (edge.type === "parent-child") {
    return srcNode && isIneligibleParent(srcNode) ? [invalidParentIssue(nodes, edge, srcNode)] : [];
  }
  if (!isCoupleEdge(edge)) return [];
  const issues: ValidationIssue[] = [];
  if (srcNode && isIneligiblePartner(srcNode)) issues.push(invalidPartnerIssue(edge, srcNode));
  if (tgtNode && isIneligiblePartner(tgtNode)) issues.push(invalidPartnerIssue(edge, tgtNode));
  return issues;
}

/** Parents and partners whose type cannot take that role. */
export function invalidTypeIssues(nodes: PedigreeNode[], edges: PedigreeEdge[], nodeSet: Set<string>): ValidationIssue[] {
  return edges
    .filter((e) => nodeSet.has(e.sourceId) && nodeSet.has(e.targetId))
    .flatMap((edge) => typeIssuesForEdge(nodes, edge));
}

function parentCountIssuesForChild(nodes: PedigreeNode[], childId: string, parentIds: string[]): ValidationIssue[] {
  const childName = nodeName(nodes, childId);
  if (parentIds.length > 2) {
    return [
      {
        id: `too-many-parents-${childId}`,
        type: "too_many_parents",
        severity: "error",
        message: "Too many parents",
        detail: `"${childName}" is connected to ${parentIds.length} biological parents. A child can have at most two biological parents.`,
        nodeIds: [childId, ...parentIds],
        edgeIds: [],
      },
    ];
  }
  if (parentIds.length !== 2) return [];
  const p1 = nodes.find((n) => n.id === parentIds[0]);
  const p2 = nodes.find((n) => n.id === parentIds[1]);
  if (!p1 || !p2 || p1.type === "unknown" || p2.type === "unknown" || p1.type !== p2.type) return [];
  return [
    {
      id: `same-sex-parents-${childId}`,
      type: "same_sex_parents",
      severity: "warning",
      message: "Same-sex biological parents",
      detail: `"${childName}" has biological parents of the same sex: two ${p1.type}s ("${p1.label || p1.id}" and "${p2.label || p2.id}"). Biological pedigree charts require male and female roles for genetic inheritance.`,
      nodeIds: [childId, p1.id, p2.id],
      edgeIds: [],
    },
  ];
}

/** Children with too many parents, and children whose two parents are the same sex. */
export function parentCountIssues(nodes: PedigreeNode[], childParentIds: Map<string, string[]>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [childId, parentIds] of childParentIds) {
    issues.push(...parentCountIssuesForChild(nodes, childId, parentIds));
  }
  return issues;
}
