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

function addAdjacencyEntry(map: Map<string, string[]>, key: string, value: string): void {
  const list = map.get(key) ?? [];
  if (!list.includes(value)) list.push(value);
  map.set(key, list);
}

function buildMaps(edges: readonly PedigreeEdge[]) {
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();

  for (const edge of edges) {
    if (edge.type === "parent-child") {
      addAdjacencyEntry(parentsOf, edge.targetId, edge.sourceId);
      addAdjacencyEntry(childrenOf, edge.sourceId, edge.targetId);
    } else if (COUPLE_TYPES.has(edge.type)) {
      addAdjacencyEntry(partnersOf, edge.sourceId, edge.targetId);
      addAdjacencyEntry(partnersOf, edge.targetId, edge.sourceId);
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

function collectProbandSiblingsBlock(
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
  assigned: Set<string>,
): FamilyBlockItem[] {
  const items: FamilyBlockItem[] = [];
  pushUnique(items, assigned, proband, "Proband");
  for (const sibId of getSiblings(proband.id, parentsOf, childrenOf)) {
    const sib = byId.get(sibId);
    if (sib) pushUnique(items, assigned, sib, roleForSex(sib.type, "Sister", "Brother", "Sibling"));
  }
  return items;
}

function collectParentsSibshipsBlock(
  parentIds: readonly string[],
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
  assigned: Set<string>,
): FamilyBlockItem[] {
  const items: FamilyBlockItem[] = [];
  for (const pid of parentIds) {
    const parent = byId.get(pid);
    if (parent) pushUnique(items, assigned, parent, roleForSex(parent.type, "Mother", "Father", "Parent"));
  }
  for (const pid of parentIds) {
    for (const auncleId of getSiblings(pid, parentsOf, childrenOf)) {
      const auncle = byId.get(auncleId);
      if (auncle) pushUnique(items, assigned, auncle, roleForSex(auncle.type, "Aunt", "Uncle", "Aunt/Uncle"));
    }
  }
  return items;
}

function collectGrandparentsBlock(
  parentIds: readonly string[],
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  assigned: Set<string>,
): FamilyBlockItem[] {
  const items: FamilyBlockItem[] = [];
  for (const pid of parentIds) {
    const pType = byId.get(pid)?.type;
    const sidePrefix = pType === "female" ? "Maternal " : pType === "male" ? "Paternal " : "";
    for (const gpId of parentsOf.get(pid) ?? []) {
      const gp = byId.get(gpId);
      if (gp) {
        pushUnique(
          items,
          assigned,
          gp,
          `${sidePrefix}${roleForSex(gp.type, "Grandmother", "Grandfather", "Grandparent")}`,
        );
      }
    }
  }
  return items;
}

function collectPartnersChildrenBlock(
  probandId: string,
  byId: ReadonlyMap<string, PedigreeNode>,
  partnersOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
  assigned: Set<string>,
): FamilyBlockItem[] {
  const items: FamilyBlockItem[] = [];
  for (const partnerId of partnersOf.get(probandId) ?? []) {
    pushUnique(items, assigned, byId.get(partnerId), "Partner");
  }
  for (const childId of childrenOf.get(probandId) ?? []) {
    const child = byId.get(childId);
    if (child) pushUnique(items, assigned, child, roleForSex(child.type, "Daughter", "Son", "Child"));
  }
  return items;
}

function collectExtendedBlock(nodes: readonly PedigreeNode[], assigned: Set<string>): FamilyBlockItem[] {
  const items: FamilyBlockItem[] = [];
  for (const node of nodes) {
    if (!assigned.has(node.id)) {
      pushUnique(items, assigned, node, node.label || "Relative");
    }
  }
  return items;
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
  const parentIds = parentsOf.get(proband.id) ?? [];

  const allBlocks: FamilyBlock[] = [
    {
      key: "proband_siblings",
      title: "Proband & Siblings",
      items: collectProbandSiblingsBlock(proband, byId, parentsOf, childrenOf, assigned),
    },
    {
      key: "parents_sibships",
      title: "Parents & Parental Sibships",
      items: collectParentsSibshipsBlock(parentIds, byId, parentsOf, childrenOf, assigned),
    },
    {
      key: "grandparents",
      title: "Grandparents",
      items: collectGrandparentsBlock(parentIds, byId, parentsOf, assigned),
    },
    {
      key: "partners_children",
      title: "Partner(s) & Children",
      items: collectPartnersChildrenBlock(proband.id, byId, partnersOf, childrenOf, assigned),
    },
    {
      key: "extended",
      title: "Extended / Linked Branches",
      items: collectExtendedBlock(canvas.nodes, assigned),
    },
  ];

  return allBlocks.filter((b) => b.items.length > 0);
}
