import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLayout } from "@/lib/auto-layout";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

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

/**
 * Aligns stored `isPlaceholder` flags with `getEffectivePlaceholderIds` by promoting
 * any placeholder that the read-time rule treats as real.
 */
export function syncPlaceholderFlags(canvas: CanvasData): CanvasData {
  const effective = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  let changed = false;
  const nextNodes = canvas.nodes.map((node) => {
    if (node.isPlaceholder && !effective.has(node.id)) {
      changed = true;
      return { ...node, isPlaceholder: false };
    }
    return node;
  });
  return changed ? { ...canvas, nodes: nextNodes } : canvas;
}

/**
 * Promotes `nodeId` and every placeholder along its directed parent-child path(s)
 * down to confirmed relatives (`isPlaceholder = false`), leaving unasked branches untouched.
 */
export function promoteNodeAndPathToProband(canvas: CanvasData, nodeId: string): CanvasData {
  if (!canvas.nodes.some((n) => n.id === nodeId)) return canvas;

  let changed = false;
  const nextNodes = canvas.nodes.map((node) => {
    if (node.id === nodeId && node.isPlaceholder) {
      changed = true;
      return { ...node, isPlaceholder: false };
    }
    return node;
  });

  return syncPlaceholderFlags(changed ? { ...canvas, nodes: nextNodes } : canvas);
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
