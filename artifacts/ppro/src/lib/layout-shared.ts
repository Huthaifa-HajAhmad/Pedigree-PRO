import { NODE_GAP, NODE_SIZE, GEN_GRID } from "@/features/pedigree-editor/canvas/types";

export const EPSILON = 0.05;
export const ROW_JITTER_THRESHOLD = 20;

export interface LayoutConfig {
  nodeSize: number;
  nodeGap: number;
  genGrid: number;
  hSpacing: number;
  coupleSpacing: number;
  twinGapMono: number;
  twinGapDizygotic: number;
  groupGap: number;
  canvasCenterX: number;
  rowTolerance: number;
  enableCache?: boolean;
  crossingMinimizationSweeps?: number;
  edgeArcRadius?: number;
}

export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
  nodeSize: NODE_SIZE,
  nodeGap: NODE_GAP,
  genGrid: GEN_GRID,
  hSpacing: Math.round(NODE_GAP * 110 / 96.8), // 110
  coupleSpacing: NODE_GAP, // 96.8
  twinGapMono: NODE_SIZE * 0.55, // 24.2
  twinGapDizygotic: NODE_SIZE * 0.8, // 35.2
  groupGap: Math.round(NODE_GAP * 1.3), // 126
  canvasCenterX: 700,
  rowTolerance: GEN_GRID / 2, // 60
  enableCache: true,
  crossingMinimizationSweeps: 15,
  edgeArcRadius: 6,
};

export interface AdjacencyMaps {
  childrenOf: Map<string, string[]>;
  parentsOf: Map<string, string[]>;
  couplesOf: Map<string, string[]>;
  twinsOf: Map<string, string[]>;
  twinTypeOf: Map<string, "m" | "d" | undefined>;
  twinGroupOf: Map<string, string | undefined>;
}

export type EdgeType = "couple" | "parent-child" | "consanguinity" | "divorced" | "separated";

export interface EdgeSubset {
  id: string;
  sourceId: string;
  targetId: string;
  type: EdgeType;
  twinType?: "m" | "d";
  twinGroup?: string;
  inverted?: boolean;
}

export type NodeType = "male" | "female" | "unknown" | "pregnancy" | "sab";

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  type?: NodeType;
  pinned?: boolean;
  color2?: string;
}

/** A child's twin group and the twin type ("m" monozygotic, "d" dizygotic) from the parent-child edge. */
interface TwinInfo {
  group: string;
  type?: "m" | "d";
}

/**
 * Builds static adjacency maps from a set of nodes and edges.
 */
export function buildAdjacency(nodes: Array<{ id: string }>, edges: EdgeSubset[]): AdjacencyMaps {
  const nodeIds = new Set(nodes.map(n => n.id));
  const adj: AdjacencyMaps = {
    childrenOf: new Map(), parentsOf: new Map(), couplesOf: new Map(), twinsOf: new Map(),
    twinTypeOf: new Map(), twinGroupOf: new Map(),
  };

  for (const n of nodes) {
    adj.childrenOf.set(n.id, []);
    adj.parentsOf.set(n.id, []);
    adj.couplesOf.set(n.id, []);
    adj.twinsOf.set(n.id, []);
  }

  const twinGroupMap = addRelationEdges(edges, nodeIds, adj);
  fillTwinGroups(twinGroupMap, adj);
  return adj;
}

function isCoupleEdgeType(type: EdgeType): boolean {
  return type === "couple" || type === "consanguinity" || type === "divorced" || type === "separated";
}

/** Adds each parent-child and couple edge to the maps. Returns the twin info of each child that has one. */
function addRelationEdges(edges: EdgeSubset[], nodeIds: Set<string>, adj: AdjacencyMaps): Map<string, TwinInfo> {
  const seenEdges = new Set<string>();
  const twinGroupMap = new Map<string, TwinInfo>();

  for (const e of edges) {
    if (!nodeIds.has(e.sourceId) || !nodeIds.has(e.targetId)) continue;
    if (e.sourceId === e.targetId) continue; // Skip self-loops

    const edgeKey = `${e.type}:${e.sourceId}:${e.targetId}`;
    if (seenEdges.has(edgeKey)) continue; // Skip duplicate edges
    seenEdges.add(edgeKey);

    if (e.type === "parent-child") addParentChildEdge(e, adj, twinGroupMap);
    if (isCoupleEdgeType(e.type)) addCoupleEdge(e.sourceId, e.targetId, adj);
  }
  return twinGroupMap;
}

function addParentChildEdge(e: EdgeSubset, adj: AdjacencyMaps, twinGroupMap: Map<string, TwinInfo>): void {
  const kids = adj.childrenOf.get(e.sourceId)!;
  if (!kids.includes(e.targetId)) kids.push(e.targetId);

  const parents = adj.parentsOf.get(e.targetId)!;
  if (!parents.includes(e.sourceId)) parents.push(e.sourceId);

  if (e.twinGroup) {
    twinGroupMap.set(e.targetId, { group: e.twinGroup, type: e.twinType });
  }
}

function addCoupleEdge(personA: string, personB: string, adj: AdjacencyMaps): void {
  const c1 = adj.couplesOf.get(personA)!;
  if (!c1.includes(personB)) c1.push(personB);

  const c2 = adj.couplesOf.get(personB)!;
  if (!c2.includes(personA)) c2.push(personA);
}

/** Fills twinsOf (everyone else in the same twin group) and the twin type and group of each twin. */
function fillTwinGroups(twinGroupMap: Map<string, TwinInfo>, adj: AdjacencyMaps): void {
  const groups = new Map<string, string[]>();
  for (const [nodeId, twinInfo] of twinGroupMap.entries()) {
    if (!groups.has(twinInfo.group)) {
      groups.set(twinInfo.group, []);
    }
    groups.get(twinInfo.group)!.push(nodeId);
    adj.twinTypeOf.set(nodeId, twinInfo.type);
    adj.twinGroupOf.set(nodeId, twinInfo.group);
  }

  for (const [, members] of groups.entries()) {
    for (const m of members) {
      adj.twinsOf.set(m, members.filter(id => id !== m));
    }
  }
}

export interface FamilyGroup {
  parentIds: string[];
  childIds: string[];
}

/**
 * Standardized family grouping helper to avoid duplication.
 */
export function groupFamiliesByParents(parentsMap: Map<string, string[]>): FamilyGroup[] {
  const families = new Map<string, { parentIds: string[]; childIds: string[] }>();
  for (const [childId, pIds] of parentsMap.entries()) {
    if (pIds.length === 0) continue;
    const key = [...pIds].sort().join("_");
    if (!families.has(key)) {
      families.set(key, { parentIds: [...pIds].sort(), childIds: [] });
    }
    families.get(key)!.childIds.push(childId);
  }
  return Array.from(families.values());
}

/**
 * Precomputes descendant node ID sets for all nodes using memoized DFS with cycle detection.
 * This runs in O(N + E) time and is built once at the entry of layout functions.
 */
export function buildDescendantsMap(adj: AdjacencyMaps): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const visiting = new Set<string>();

  function getDescendants(nodeId: string): Set<string> {
    if (map.has(nodeId)) {
      return map.get(nodeId)!;
    }
    if (visiting.has(nodeId)) {
      return new Set(); // Prevent infinite recursion on malformed cyclic data
    }
    visiting.add(nodeId);
    
    const set = new Set<string>();
    const children = adj.childrenOf.get(nodeId) ?? [];
    for (const childId of children) {
      set.add(childId);
      const childDesc = getDescendants(childId);
      for (const d of childDesc) {
        set.add(d);
      }
    }
    
    visiting.delete(nodeId);
    map.set(nodeId, set);
    return set;
  }

  const allNodes = new Set([
    ...adj.childrenOf.keys(),
    ...adj.parentsOf.keys(),
    ...adj.couplesOf.keys()
  ]);
  for (const nodeId of allNodes) {
    getDescendants(nodeId);
  }
  return map;
}

/** Replaces any NaN or infinite coordinate with a rough fallback, so later passes can move the person back into place. */
export function sanitizeNodes<T extends LayoutNode>(nodes: T[], nodeGap: number, genGrid: number): T[] {
  // Sanitize any NaN/Infinite coordinates that may have been passed in or stored in cache
  return nodes.map((n, i) => {
    const x = isFinite(n.x) ? n.x : (i + 1) * nodeGap;
    const y = isFinite(n.y) ? n.y : genGrid;
    return (x !== n.x || y !== n.y) ? { ...n, x, y } as T : n;
  });
}

export function buildNodeMap<T extends { id: string }>(nodes: T[]): Map<string, T> {
  return new Map(nodes.map(n => [n.id, n]));
}

/** True when a person is fixed for this pass: pinned or excluded from moving. */
export function isFixedNode(node: LayoutNode, fixedIds: Set<string>): boolean {
  return !!node.pinned || fixedIds.has(node.id);
}
