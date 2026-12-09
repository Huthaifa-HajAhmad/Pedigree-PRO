interface ParentEdge {
  type: string;
  sourceId: string;
  targetId: string;
}

/** True when the selected people all share at least one parent. Needs at least two people. */
export function areSelectedNodesSiblings(selectedIds: Set<string>, canvasEdges: ParentEdge[]): boolean {
  if (selectedIds.size < 2) return false;
  const parentSets = [...selectedIds].map((id) => {
    const parents = new Set<string>();
    for (const e of canvasEdges) {
      if (e.type === "parent-child" && e.targetId === id) {
        parents.add(e.sourceId);
      }
    }
    return parents;
  });
  // Every selected person must share a parent with the first one.
  const firstParents = parentSets[0];
  if (!firstParents || firstParents.size === 0) return false;
  return parentSets.every((ps) => {
    for (const p of firstParents) {
      if (ps.has(p)) return true;
    }
    return false;
  });
}
