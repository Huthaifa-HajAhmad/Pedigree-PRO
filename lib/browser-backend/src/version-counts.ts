import coupleEdgeTypeList from "./couple-edge-types.json";

/** Edge types that join two people as partners. The desktop build reads the same file. */
const COUPLE_EDGE_TYPES = new Set<string>(coupleEdgeTypeList);

/**
 * Counts the people and partnership edges in a saved canvas.
 * The desktop build (versions.rs) uses the same rule. A canvas that is not valid
 * JSON counts as empty. Only an array of nodes counts as people, and only edges
 * that are objects with a partnership type count as couples.
 */
export function countNodesAndCouples(canvasData: string): { nodes: number; couples: number } {
  const canvas = parseCanvas(canvasData);
  const nodes = Array.isArray(canvas.nodes) ? canvas.nodes.length : 0;
  const edges: unknown[] = Array.isArray(canvas.edges) ? canvas.edges : [];
  const couples = edges.filter((edge) => {
    const type = (edge as { type?: unknown } | null)?.type;
    return typeof type === "string" && COUPLE_EDGE_TYPES.has(type);
  }).length;
  return { nodes, couples };
}

/** Parses a canvas. Text that is not valid JSON gives an empty canvas. */
function parseCanvas(canvasData: string): { nodes?: unknown; edges?: unknown } {
  try {
    return JSON.parse(canvasData) ?? {};
  } catch {
    return {};
  }
}
