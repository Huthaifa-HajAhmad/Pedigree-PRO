import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { autosomalKinship, xLinkedKinship } from "./kinship";

export interface InbreedingResult {
  nodeId: string;
  label: string;
  fValue: number;
}

export function calculateInbreeding(nodes: PedigreeNode[], edges: PedigreeEdge[]): InbreedingResult[] | null {
  const table = autosomalKinship(nodes, edges);
  if (!table) return null;
  return nodes.flatMap(node => {
    const fValue = 2 * table.get(node.id)!.get(node.id)! - 1;
    return fValue > 0 ? [{ nodeId: node.id, label: node.label || node.id, fValue }] : [];
  });
}

// Everyone above `id` in the family tree: its parents, their parents, and so on.
function ancestorIdsOf(id: string, edges: { type: string; sourceId: string; targetId: string }[]): Set<string> {
  const parentsOf = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.type !== "parent-child") continue;
    parentsOf.set(edge.targetId, [...(parentsOf.get(edge.targetId) ?? []), edge.sourceId]);
  }
  const found = new Set<string>();
  const pending = [id];
  while (pending.length) {
    for (const parent of parentsOf.get(pending.pop()!) ?? []) {
      if (found.has(parent)) continue;
      found.add(parent);
      pending.push(parent);
    }
  }
  return found;
}

export function describeXInbreeding(nodes: { id: string; type: string; label?: string }[], edges: { type: string; sourceId: string; targetId: string }[], id: string): string {
  const person = nodes.find(n => n.id === id);
  if (!person || (person.type !== "female" && person.type !== "male")) return "X-linked inbreeding unavailable: sex is unknown.";
  if (person.type === "male") return "X-linked inbreeding is not defined here for a person with one X copy.";
  // Only ancestors pass X copies down to `id`, so only their sex matters.
  const ancestorIds = ancestorIdsOf(id, edges);
  const unknownAncestor = nodes.find(n => ancestorIds.has(n.id) && n.type !== "female" && n.type !== "male");
  if (unknownAncestor) return `X-linked inbreeding unavailable: ancestor "${unknownAncestor.label ?? unknownAncestor.id}" has unknown sex.`;
  const relevantIds = new Set([id, ...ancestorIds]);
  const table = xLinkedKinship(
    nodes.filter(n => relevantIds.has(n.id)),
    edges.filter(e => e.type === "parent-child" && relevantIds.has(e.targetId)),
  );
  if (!table) return "X-linked inbreeding unavailable: sex or parent relationships are insufficient.";
  return `X-linked inbreeding: ${((2 * table.get(id)!.get(id)! - 1) * 100).toFixed(2)}% (missing ancestors assumed unrelated).`;
}
