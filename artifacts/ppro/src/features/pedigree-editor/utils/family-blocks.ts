import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type FamilyBlockKey =
  "proband_siblings" | "parents_sibships" | "grandparents" | "partners_children" | "extended";

export interface FamilyBlockItem {
  node: PedigreeNode;
  roleLabel: string;
}

export interface FamilyBlock {
  key: FamilyBlockKey;
  title: string;
  items: FamilyBlockItem[];
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function buildMaps(edges: readonly PedigreeEdge[]) {
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();

  for (const edge of edges) {
    if (edge.type === "parent-child") {
      const pList = parentsOf.get(edge.targetId) ?? [];
      if (!pList.includes(edge.sourceId)) pList.push(edge.sourceId);
      parentsOf.set(edge.targetId, pList);

      const cList = childrenOf.get(edge.sourceId) ?? [];
      if (!cList.includes(edge.targetId)) cList.push(edge.targetId);
      childrenOf.set(edge.sourceId, cList);
    } else if (COUPLE_TYPES.has(edge.type)) {
      const aList = partnersOf.get(edge.sourceId) ?? [];
      if (!aList.includes(edge.targetId)) aList.push(edge.targetId);
      partnersOf.set(edge.sourceId, aList);

      const bList = partnersOf.get(edge.targetId) ?? [];
      if (!bList.includes(edge.sourceId)) bList.push(edge.sourceId);
      partnersOf.set(edge.targetId, bList);
    }
  }
  return { parentsOf, childrenOf, partnersOf };
}

function getSiblings(id: string, parentsOf: ReadonlyMap<string, string[]>, childrenOf: ReadonlyMap<string, string[]>) {
  const result: string[] = [];
  for (const parentId of parentsOf.get(id) ?? []) {
    for (const childId of childrenOf.get(parentId) ?? []) {
      if (childId !== id && !result.includes(childId)) {
        result.push(childId);
      }
    }
  }
  return result;
}

function roleForSex(sex: PedigreeNode["type"], female: string, male: string, neutral: string): string {
  if (sex === "female") return female;
  if (sex === "male") return male;
  return neutral;
}

function pushUnique(
  list: FamilyBlockItem[],
  assigned: Set<string>,
  node: PedigreeNode | undefined,
  roleLabel: string,
): void {
  if (!node || assigned.has(node.id)) return;
  assigned.add(node.id);
  list.push({ node, roleLabel });
}

/**
 * Groups pedigree nodes into clinical outline blocks anchored on the proband.
 */
export function deriveFamilyBlocks(canvas: CanvasData): FamilyBlock[] {
  if (canvas.nodes.length === 0) return [];
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const proband = canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0]!;
  const { parentsOf, childrenOf, partnersOf } = buildMaps(canvas.edges);
  const assigned = new Set<string>();

  const probandSibs: FamilyBlockItem[] = [];
  pushUnique(probandSibs, assigned, proband, "Proband");
  for (const sibId of getSiblings(proband.id, parentsOf, childrenOf)) {
    const sib = byId.get(sibId);
    if (sib) pushUnique(probandSibs, assigned, sib, roleForSex(sib.type, "Sister", "Brother", "Sibling"));
  }

  const parentsSibships: FamilyBlockItem[] = [];
  const parentIds = parentsOf.get(proband.id) ?? [];
  for (const pid of parentIds) {
    const parent = byId.get(pid);
    if (parent) pushUnique(parentsSibships, assigned, parent, roleForSex(parent.type, "Mother", "Father", "Parent"));
  }
  for (const pid of parentIds) {
    for (const auncleId of getSiblings(pid, parentsOf, childrenOf)) {
      const auncle = byId.get(auncleId);
      if (auncle) pushUnique(parentsSibships, assigned, auncle, roleForSex(auncle.type, "Aunt", "Uncle", "Aunt/Uncle"));
    }
  }

  const grandparents: FamilyBlockItem[] = [];
  for (const pid of parentIds) {
    const sidePrefix =
      byId.get(pid)?.type === "female" ? "Maternal " : byId.get(pid)?.type === "male" ? "Paternal " : "";
    for (const gpId of parentsOf.get(pid) ?? []) {
      const gp = byId.get(gpId);
      if (gp) {
        pushUnique(
          grandparents,
          assigned,
          gp,
          `${sidePrefix}${roleForSex(gp.type, "Grandmother", "Grandfather", "Grandparent")}`,
        );
      }
    }
  }

  const partnersChildren: FamilyBlockItem[] = [];
  for (const partnerId of partnersOf.get(proband.id) ?? []) {
    pushUnique(partnersChildren, assigned, byId.get(partnerId), "Partner");
  }
  for (const childId of childrenOf.get(proband.id) ?? []) {
    const child = byId.get(childId);
    if (child) pushUnique(partnersChildren, assigned, child, roleForSex(child.type, "Daughter", "Son", "Child"));
  }

  const extended: FamilyBlockItem[] = [];
  for (const node of canvas.nodes) {
    if (!assigned.has(node.id)) {
      pushUnique(extended, assigned, node, node.label || "Relative");
    }
  }

  const allBlocks: FamilyBlock[] = [
    { key: "proband_siblings", title: "Proband & Siblings", items: probandSibs },
    { key: "parents_sibships", title: "Parents & Parental Sibships", items: parentsSibships },
    { key: "grandparents", title: "Grandparents", items: grandparents },
    { key: "partners_children", title: "Partner(s) & Children", items: partnersChildren },
    { key: "extended", title: "Extended / Linked Branches", items: extended },
  ];

  return allBlocks.filter((b) => b.items.length > 0);
}
