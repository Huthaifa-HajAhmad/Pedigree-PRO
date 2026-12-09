import type { AdjacencyMaps, LayoutNode } from "./layout-shared";

/** One couple's parents and the children they share. */
export interface Family {
  parentIds: string[];
  childIds: string[];
}

/** Groups the people who have parents by their parent set. Each family lists its parents and children. */
export function familiesOf(adj: AdjacencyMaps): Family[] {
  const families = new Map<string, Family>();
  for (const [childId, pIds] of adj.parentsOf.entries()) {
    if (pIds.length === 0) continue;
    const key = [...pIds].sort().join("_");
    if (!families.has(key)) families.set(key, { parentIds: pIds, childIds: [] });
    families.get(key)!.childIds.push(childId);
  }
  return Array.from(families.values());
}

/** The rows (generation index or snapped y) that hold each family's first child. Not sorted. */
export function childRowsOf(familyList: Family[], nodeMap: Map<string, LayoutNode>,
  rowKeyOf: (node: LayoutNode) => number): number[] {
  const childRows = new Set<number>();
  for (const f of familyList) {
    const childId = f.childIds[0];
    if (childId) {
      const child = nodeMap.get(childId);
      if (child) {
        childRows.add(rowKeyOf(child));
      }
    }
  }
  return Array.from(childRows);
}

/** True when the family's first child is on row `rowY`. */
export function isFamilyOnRow(f: Family, rowY: number, nodeMap: Map<string, LayoutNode>, tol: number,
  genIndexOf: Map<string, number> | undefined): boolean {
  const childId = f.childIds[0];
  if (!childId) return false;
  const child = nodeMap.get(childId);
  if (!child) return false;
  if (genIndexOf) {
    return genIndexOf.get(child.id) === rowY;
  }
  return Math.abs(child.y - rowY) < tol;
}
