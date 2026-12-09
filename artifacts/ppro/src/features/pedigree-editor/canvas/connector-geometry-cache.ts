import type { PedigreeEdge, PedigreeNode } from "./types";
import { GEN_GRID } from "./types";
import { buildAdjacency } from "@/lib/layout-shared";
import { ROW_TOLERANCE } from "@/lib/layout-rows";
import type { SibshipTracks } from "./sibship-tracks";

interface CrossingSegment { left: number; right: number; y: number; edgeId?: string; loop?: boolean }
interface GeometryCache {
  tracks: Map<string, number>;
  maxTracks: Map<number, number>;
  /** Sibling-bar tracks of each child row, keyed by the row's y. */
  sibshipRows: Map<number, SibshipTracks>;
  crossings: Map<string, CrossingSegment[]>;
  horizontal: Map<string, Array<{ x: number; top: number; bottom: number; edgeId?: string }>>;
}
const geometry = new WeakMap<PedigreeNode[], WeakMap<PedigreeEdge[], WeakMap<Map<string, number>, WeakMap<Map<string, number>, GeometryCache>>>>();
const topology = new WeakMap<PedigreeEdge[], { ids: string; adjacency: ReturnType<typeof buildAdjacency> }>();
const nodeIdKeys = new WeakMap<PedigreeNode[], string>();
const NO_OFFSETS = new Map<string, number>();

// Returns the value stored under `key`. If there is none yet, it is made with `create` and stored.
function entryFor<K extends object, V>(map: WeakMap<K, V>, key: K, create: () => V): V {
  let value = map.get(key);
  if (value === undefined) {
    value = create();
    map.set(key, value);
  }
  return value;
}

// Offset maps are never changed after they are built: each change makes a new Map.
// So the Map object itself identifies its contents, and no comparison of entries is needed.
export function connectorGeometry(nodes: PedigreeNode[], edges: PedigreeEdge[], parentOffsets?: Map<string, number>, childOffsets?: Map<string, number>): GeometryCache {
  const byEdges = entryFor(geometry, nodes, () => new WeakMap());
  const byParents = entryFor(byEdges, edges, () => new WeakMap());
  const byChildren = entryFor(byParents, parentOffsets ?? NO_OFFSETS, () => new WeakMap());
  return entryFor(byChildren, childOffsets ?? NO_OFFSETS, () => ({
    tracks: new Map(), maxTracks: new Map(), sibshipRows: new Map(), crossings: new Map(), horizontal: new Map(),
  }));
}

// Each node object gets its own number the first time it is seen. The canvas state
// replaces a person's object when that person moves or changes, so the number changes too.
const nodeTokens = new WeakMap<PedigreeNode, number>();
let nextNodeToken = 0;

function tokenOf(node: PedigreeNode): number {
  let token = nodeTokens.get(node);
  if (token === undefined) {
    token = nextNodeToken++;
    nodeTokens.set(node, token);
  }
  return token;
}

interface RowBand {
  minY: number;
  maxY: number;
  signature: string;
}
interface GeometryIndex {
  bands: RowBand[];
  yById: Map<string, number>;
}
const geometryIndexes = new WeakMap<PedigreeNode[], WeakMap<Map<string, number>, GeometryIndex>>();

// Groups people whose drawn heights are close into "bands" (rows), sorted top to bottom.
function buildGeometryIndex(nodes: PedigreeNode[], offsets: Map<string, number>): GeometryIndex {
  const placed = nodes
    .map((node) => {
      const offset = offsets.get(node.id) ?? 0;
      return { node, part: `${tokenOf(node)}@${node.x},${node.y},${offset}`, y: node.y + offset };
    })
    .sort((a, b) => a.y - b.y);
  const bands: Array<{ minY: number; maxY: number; parts: string[] }> = [];
  for (const { part, y } of placed) {
    const last = bands[bands.length - 1];
    if (last && y - last.maxY <= ROW_TOLERANCE) {
      last.maxY = y;
      last.parts.push(part);
    } else {
      bands.push({ minY: y, maxY: y, parts: [part] });
    }
  }
  const yById = new Map(placed.map(({ node, y }) => [node.id, y]));
  return {
    bands: bands.map(({ minY, maxY, parts }) => ({ minY, maxY, signature: parts.join(",") })),
    yById,
  };
}

function geometryIndexFor(nodes: PedigreeNode[], offsets: Map<string, number>): GeometryIndex {
  let byOffsets = geometryIndexes.get(nodes);
  if (!byOffsets) {
    byOffsets = new WeakMap();
    geometryIndexes.set(nodes, byOffsets);
  }
  let index = byOffsets.get(offsets);
  if (!index) {
    index = buildGeometryIndex(nodes, offsets);
    byOffsets.set(offsets, index);
  }
  return index;
}

// Describes every edge by its values (not its object identity), since the reducer
// rebuilds edge objects on each update. Cached per edges array, so it runs once per render.
const edgeSignatures = new WeakMap<PedigreeEdge[], string>();

function edgeSignatureOf(edges: PedigreeEdge[]): string {
  let signature = edgeSignatures.get(edges);
  if (signature === undefined) {
    signature = edges
      .map((e) => [e.id, e.type, e.sourceId, e.targetId, e.twinGroup ?? "", e.twinType ?? "", e.inverted ? 1 : 0].join("~"))
      .join(";");
    edgeSignatures.set(edges, signature);
  }
  return signature;
}

/**
 * Returns a text key for the connector drawing of one family or edge.
 * The key lists every person (with its object identity and family offset) in the
 * rows the drawing can reach: the rows of its members plus one generation above and
 * below. It also lists every edge by value. Two calls with the same key give the
 * same drawing, so the drawing can be reused.
 * Callers must pass a new nodes array or offsets map when either changes; the index
 * for each pair is cached by object identity and is not rebuilt for in-place edits.
 */
export function connectorGeometryKey(
  nodes: PedigreeNode[],
  offsets: Map<string, number> | undefined,
  memberIds: string[],
  edges: PedigreeEdge[],
): string {
  const index = geometryIndexFor(nodes, offsets ?? NO_OFFSETS);
  let lo = Infinity;
  let hi = -Infinity;
  for (const id of memberIds) {
    const y = index.yById.get(id);
    if (y === undefined) continue;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  const bands = index.bands
    .filter((band) => band.maxY >= lo - GEN_GRID && band.minY <= hi + GEN_GRID)
    .map((band) => band.signature)
    .join("|");
  return `${edgeSignatureOf(edges)}#${bands}`;
}

/**
 * True when two label maps hold the same entries. The auto-label map is rebuilt on every
 * drag frame even when its labels do not change, so comparing identity alone would redraw everything.
 */
export function sameLabelMap(a: Map<string, string> | undefined, b: Map<string, string> | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const [id, label] of a) {
    if (b.get(id) !== label) return false;
  }
  return true;
}

export function connectorAdjacency(nodes: PedigreeNode[], edges: PedigreeEdge[]) {
  // Node ids are read once per node array, not once per family, because the array changes on every drag frame.
  const ids = entryFor(nodeIdKeys, nodes, () => JSON.stringify(nodes.map(node => node.id)));
  let cached = topology.get(edges);
  if (!cached || cached.ids !== ids) {
    cached = { ids, adjacency: buildAdjacency(nodes, edges) };
    topology.set(edges, cached);
  }
  return cached.adjacency;
}
