import type { CanvasData, PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Nodes, edges and annotations copied with Ctrl+C. Kept in memory only. */
export interface NodeClipboardData {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  annotations?: PedigreeAnnotation[];
  expiresAt: number;
}

/**
 * How far to move the copied nodes. Their centre goes to the mouse position.
 * With no mouse position, they go 40 units right and down.
 */
export function pasteOffset(nodes: PedigreeNode[], mouse: { x: number; y: number } | null): { dx: number; dy: number } {
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    dx: mouse ? mouse.x - centerX : 40,
    dy: mouse ? mouse.y - centerY : 40,
  };
}

const randomSuffix = () => Math.random().toString(36).substring(2, 7);

/** Copies the people with new ids, moved by (dx, dy). Also returns the old-to-new id map. */
function copyNodes(nodes: PedigreeNode[], dx: number, dy: number) {
  const idMap = new Map<string, string>();
  const newIds: string[] = [];
  const newNodes: PedigreeNode[] = [];
  nodes.forEach((n) => {
    const newId = `n_${Date.now()}_${randomSuffix()}`;
    idMap.set(n.id, newId);
    newIds.push(newId);
    newNodes.push({ ...n, id: newId, x: n.x + dx, y: n.y + dy });
  });
  return { newNodes, idMap, newIds };
}

// A link is copied only when both of its people are in the paste.
function copyEdges(edges: PedigreeEdge[], idMap: Map<string, string>): PedigreeEdge[] {
  const newEdges: PedigreeEdge[] = [];
  edges.forEach((e) => {
    const sourceId = idMap.get(e.sourceId);
    const targetId = idMap.get(e.targetId);
    if (sourceId && targetId) {
      newEdges.push({ ...e, id: `e_${Date.now()}_${randomSuffix()}`, sourceId, targetId });
    }
  });
  return newEdges;
}

// A note is copied only when its person is in the paste. Its own position moves with the people.
function copyAnnotations(annotations: PedigreeAnnotation[], idMap: Map<string, string>, dx: number, dy: number): PedigreeAnnotation[] {
  const newAnnotations: PedigreeAnnotation[] = [];
  annotations.forEach((a) => {
    const newNodeId = idMap.get(a.nodeId);
    if (newNodeId) {
      newAnnotations.push({
        ...a,
        id: `a_${Date.now()}_${randomSuffix()}`,
        nodeId: newNodeId,
        ...(a.x !== undefined ? { x: a.x + dx } : {}),
        ...(a.y !== undefined ? { y: a.y + dy } : {}),
      });
    }
  });
  return newAnnotations;
}

/**
 * Adds copies of the clipboard nodes, with new ids, moved by (dx, dy).
 * Edges and annotations are copied only when both ends are in the paste.
 * Returns the canvas and the new node ids.
 */
export function pasteClipboardOnto(
  p: CanvasData,
  clip: NodeClipboardData,
  dx: number,
  dy: number,
): { canvas: CanvasData; newIds: string[] } {
  const { nodes, edges, annotations = [] } = clip;
  const { newNodes, idMap, newIds } = copyNodes(nodes, dx, dy);
  const newEdges = copyEdges(edges, idMap);
  const newAnnotations = copyAnnotations(annotations, idMap, dx, dy);

  return {
    canvas: {
      ...p,
      nodes: [...p.nodes, ...newNodes],
      edges: [...p.edges, ...newEdges],
      annotations: [...(p.annotations || []), ...newAnnotations],
    },
    newIds,
  };
}
