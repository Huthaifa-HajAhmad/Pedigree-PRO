import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

type TwinType = "m" | "d";

/** Removes the twin group and twin type from a parent-child edge. */
function withoutTwin(e: PedigreeEdge): PedigreeEdge {
  const { twinGroup: _group, twinType: _type, ...rest } = e;
  return rest as PedigreeEdge;
}

/**
 * Returns the twin groups that have fewer than two children left.
 * When `only` is given, just those groups are checked.
 */
function findSingleChildTwinGroups(edges: PedigreeEdge[], only?: Set<string>): Set<string> {
  const childrenByGroup = new Map<string, Set<string>>();
  for (const e of edges) {
    if (e.type !== "parent-child" || !e.twinGroup) continue;
    if (only && !only.has(e.twinGroup)) continue;
    const children = childrenByGroup.get(e.twinGroup) ?? new Set<string>();
    children.add(e.targetId);
    childrenByGroup.set(e.twinGroup, children);
  }
  const single = new Set<string>();
  for (const [group, children] of childrenByGroup) {
    if (children.size < 2) single.add(group);
  }
  return single;
}

/**
 * Marks the given people as twins of one new group. Any twin group left with
 * a single child is cleared.
 */
export function markTwinEdges(edges: PedigreeEdge[], nodeIds: string[], group: string, twinType: TwinType): PedigreeEdge[] {
  const nodeSet = new Set(nodeIds);
  const stripped = edges.map(e =>
    e.type === "parent-child" && nodeSet.has(e.targetId) && e.twinGroup ? withoutTwin(e) : e,
  );
  const singleGroups = findSingleChildTwinGroups(stripped);
  return stripped.map(e => {
    if (e.type !== "parent-child") return e;
    if (nodeSet.has(e.targetId)) return { ...e, twinGroup: group, twinType };
    if (e.twinGroup && singleGroups.has(e.twinGroup)) return withoutTwin(e);
    return e;
  });
}

/**
 * Removes the twin marks from the given people's groups. A group left with a
 * single child is cleared as well.
 */
export function unmarkTwinEdges(edges: PedigreeEdge[], nodeIds: string[]): PedigreeEdge[] {
  const nodeSet = new Set(nodeIds);
  const groupsToStrip = new Set<string>();
  for (const e of edges) {
    if (e.type === "parent-child" && nodeSet.has(e.targetId) && e.twinGroup) groupsToStrip.add(e.twinGroup);
  }
  const stripped = edges.map(e =>
    e.type === "parent-child" && nodeSet.has(e.targetId) && e.twinGroup && groupsToStrip.has(e.twinGroup)
      ? withoutTwin(e)
      : e,
  );
  const singleGroups = findSingleChildTwinGroups(stripped, groupsToStrip);
  if (singleGroups.size === 0) return stripped;
  return stripped.map(e =>
    e.type === "parent-child" && e.twinGroup && singleGroups.has(e.twinGroup) ? withoutTwin(e) : e,
  );
}
