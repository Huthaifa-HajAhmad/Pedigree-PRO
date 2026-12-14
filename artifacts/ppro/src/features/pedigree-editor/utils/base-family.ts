import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLayout } from "@/lib/auto-layout";

function makeBaseNode(
  id: string,
  type: PedigreeNode["type"],
  label: string,
  opts: Partial<PedigreeNode> = {},
): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label,
    age: "",
    x: 0,
    y: 0,
    ...opts,
  };
}

/**
 * Seeds the 7-node clinical interview base family (confirmed proband plus
 * 2 parents and 4 grandparents marked as unasked placeholders).
 */
export function seedBaseFamily(): { canvas: CanvasData; probandId: string } {
  const unasked = { isPlaceholder: true, interview: { statusUnknown: true } };
  const nodes: PedigreeNode[] = [
    makeBaseNode("pgf", "male", "Paternal GF", unasked),
    makeBaseNode("pgm", "female", "Paternal GM", unasked),
    makeBaseNode("mgf", "male", "Maternal GF", unasked),
    makeBaseNode("mgm", "female", "Maternal GM", unasked),
    makeBaseNode("father", "male", "Father", unasked),
    makeBaseNode("mother", "female", "Mother", unasked),
    makeBaseNode("proband", "unknown", "Proband", { proband: true, isPlaceholder: false }),
  ];

  const edges: PedigreeEdge[] = [
    { id: "base_c_pg", type: "couple", sourceId: "pgf", targetId: "pgm" },
    { id: "base_c_mg", type: "couple", sourceId: "mgf", targetId: "mgm" },
    { id: "base_pc_pgf_f", type: "parent-child", sourceId: "pgf", targetId: "father" },
    { id: "base_pc_pgm_f", type: "parent-child", sourceId: "pgm", targetId: "father" },
    { id: "base_pc_mgf_m", type: "parent-child", sourceId: "mgf", targetId: "mother" },
    { id: "base_pc_mgm_m", type: "parent-child", sourceId: "mgm", targetId: "mother" },
    { id: "base_c_pf", type: "couple", sourceId: "father", targetId: "mother" },
    { id: "base_pc_f_p", type: "parent-child", sourceId: "father", targetId: "proband" },
    { id: "base_pc_m_p", type: "parent-child", sourceId: "mother", targetId: "proband" },
  ];

  const laidOut = computeAutoLayout(nodes, edges, false);
  return {
    probandId: "proband",
    canvas: {
      nodes: laidOut,
      edges,
      annotations: [],
    },
  };
}

function buildAdjacency(edges: readonly PedigreeEdge[]): {
  parentsOf: Map<string, string[]>;
  childrenOf: Map<string, string[]>;
} {
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.type !== "parent-child") continue;
    const pList = parentsOf.get(edge.targetId) ?? [];
    pList.push(edge.sourceId);
    parentsOf.set(edge.targetId, pList);
    const cList = childrenOf.get(edge.sourceId) ?? [];
    cList.push(edge.targetId);
    childrenOf.set(edge.sourceId, cList);
  }
  return { parentsOf, childrenOf };
}

function collectAncestors(seeds: readonly string[], parentsOf: ReadonlyMap<string, string[]>): Set<string> {
  const visited = new Set<string>(seeds);
  const queue = [...seeds];
  for (let i = 0; i < queue.length; i++) {
    for (const parentId of parentsOf.get(queue[i]!) ?? []) {
      if (!visited.has(parentId)) {
        visited.add(parentId);
        queue.push(parentId);
      }
    }
  }
  return visited;
}

/**
 * Promotes `nodeId` and every placeholder along its directed parent-child path(s)
 * down to the proband (`isPlaceholder = false`), leaving unasked branches untouched.
 */
export function promoteNodeAndPathToProband(canvas: CanvasData, nodeId: string): CanvasData {
  if (!canvas.nodes.some((n) => n.id === nodeId)) return canvas;

  const { parentsOf, childrenOf } = buildAdjacency(canvas.edges);
  const probandIds = canvas.nodes.filter((n) => n.proband).map((n) => n.id);
  const ancestorsOfProband = probandIds.length > 0 ? collectAncestors(probandIds, parentsOf) : new Set<string>();

  const toPromote = new Set<string>([nodeId]);
  const queue = [nodeId];
  for (let i = 0; i < queue.length; i++) {
    for (const childId of childrenOf.get(queue[i]!) ?? []) {
      if (!toPromote.has(childId) && ancestorsOfProband.has(childId)) {
        toPromote.add(childId);
        queue.push(childId);
      }
    }
  }

  let changed = false;
  const nextNodes = canvas.nodes.map((node) => {
    if (toPromote.has(node.id) && node.isPlaceholder) {
      changed = true;
      return { ...node, isPlaceholder: false };
    }
    return node;
  });

  return changed ? { ...canvas, nodes: nextNodes } : canvas;
}

/**
 * Returns an updated `viewBox` centered on `node` only if `(node.x, node.y)`
 * lies outside the current visible SVG viewport; otherwise returns `null`.
 */
export function panViewBoxToNode(
  viewBox: { x: number; y: number; zoom: number },
  node: { x: number; y: number },
  vbW: number,
  vbH: number,
): { x: number; y: number; zoom: number } | null {
  const margin = 40;
  const insideX = node.x >= viewBox.x + margin && node.x <= viewBox.x + vbW - margin;
  const insideY = node.y >= viewBox.y + margin && node.y <= viewBox.y + vbH - margin;
  if (insideX && insideY) return null;

  return {
    ...viewBox,
    x: node.x - vbW / 2,
    y: node.y - vbH / 2,
  };
}
