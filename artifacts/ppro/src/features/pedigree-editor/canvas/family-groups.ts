import { groupFamiliesByParents } from "@/lib/layout-shared";
import type { PedigreeEdge } from "./types";

export type FamilyEdgeType = "couple" | "consanguinity" | "divorced" | "separated";

/** One family: its parents, its children, and the couple edge type that joins the parents (default "couple"). */
export interface FamilyGroup {
  key: string;
  parentIds: string[];
  childIds: string[];
  /** The parent-child edges that feed this family's children. */
  parentEdgeIds: string[];
  edgeType: FamilyEdgeType;
}

const COUPLE_EDGE_TYPES = new Set<string>(["couple", "consanguinity", "divorced", "separated"]);

/** The edge that joins two partners (a couple, consanguinity, divorced or separated line), if there is one. */
export function findCoupleEdge(edges: PedigreeEdge[], parentIds: string[]): PedigreeEdge | undefined {
  return edges.find(
    (e) => COUPLE_EDGE_TYPES.has(e.type) && parentIds.includes(e.sourceId) && parentIds.includes(e.targetId)
  );
}

/** Groups the parent-child edges into families, one per distinct set of parents. Pure: no React. */
export function familyGroups(edges: PedigreeEdge[]): FamilyGroup[] {
  const pcEdges = edges.filter((e) => e.type === "parent-child");
  const childParents = new Map<string, string[]>();
  for (const e of pcEdges) {
    if (!childParents.has(e.targetId)) childParents.set(e.targetId, []);
    childParents.get(e.targetId)!.push(e.sourceId);
  }
  return groupFamiliesByParents(childParents).map(({ parentIds, childIds }) => {
    const coupleEdge = findCoupleEdge(edges, parentIds);
    return {
      key: `family-${[...parentIds].sort().join("|")}`,
      parentIds,
      childIds,
      parentEdgeIds: pcEdges
        .filter((e) => parentIds.includes(e.sourceId) && childIds.includes(e.targetId))
        .map((e) => e.id),
      edgeType: (coupleEdge?.type as FamilyEdgeType | undefined) ?? "couple",
    };
  });
}
