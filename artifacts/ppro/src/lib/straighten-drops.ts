// Straightens drop lines (the vertical line from a couple down to their children) that the layout
// had to bend because somebody else on the children's row was in the way.
//
// For every bent drop line it tries, in this order:
//   1. moving the children under the middle of their parents, if that space is free;
//   2. the same, after moving a married-in partner who is in the way to the other side of their
//      spouse. Only partners without parents on the chart are moved: no line from above ends at
//      them, so changing their side cannot bend or cross anything else.
// A change is kept only when nobody overlaps and the chart as a whole has less bending.

import { buildAdjacency, buildNodeMap, groupFamiliesByParents } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, FamilyGroup, LayoutNode } from "./layout-shared";

export const BEND_TOLERANCE = 1;
const GAP_TOLERANCE = 0.05;
const MAX_ROUNDS = 3;

export interface StraightenOptions {
  excludeIds?: ReadonlySet<string>;
  nodeGap: number;
  genGrid: number;
  canvasWidth?: number;
}

export interface Chart {
  nodeMap: Map<string, LayoutNode>;
  adj: AdjacencyMaps;
  families: FamilyGroup[];
  /** For each person, everyone who stands in the same row, in no special order. */
  rowOf: Map<string, LayoutNode[]>;
  rows: LayoutNode[][];
  options: StraightenOptions;
}

/** How far each person moves sideways. People who stay are not in the map. */
type Moves = Map<string, number>;

export interface Straightening {
  moves: Moves;
  /** Married-in partners who change to the other side of their spouse. */
  flippedIds: string[];
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * Groups people by their height on the page, not by generation number. People who are not related
 * are counted from generation one again, so their numbers do not tell who stands next to whom.
 */
function groupRows(nodes: LayoutNode[], genGrid: number): LayoutNode[][] {
  const rows: LayoutNode[][] = [];
  let previousY = -Infinity;
  for (const n of [...nodes].sort((a, b) => a.y - b.y)) {
    if (n.y - previousY < genGrid / 2) rows[rows.length - 1]!.push(n);
    else rows.push([n]);
    previousY = n.y;
  }
  return rows;
}

export function buildChart(nodes: LayoutNode[], edges: EdgeSubset[], options: StraightenOptions): Chart {
  const adj = buildAdjacency(nodes, edges);
  const rows = groupRows(nodes, options.genGrid);
  const rowOf = new Map(rows.flatMap((row) => row.map((n) => [n.id, row] as const)));
  return { nodeMap: buildNodeMap(nodes), adj, families: groupFamiliesByParents(adj.parentsOf), rowOf, rows, options };
}

export const hasDamagedPosition = (nodes: LayoutNode[]) =>
  nodes.some((n) => !Number.isFinite(n.x) || !Number.isFinite(n.y));

function xsOf(ids: string[], chart: Chart, moves?: Moves): number[] {
  return ids.map((id) => chart.nodeMap.get(id)!.x + (moves?.get(id) ?? 0));
}

/** Distance from the middle of the children to the middle of their parents. */
export function offset(family: FamilyGroup, chart: Chart, moves?: Moves): number {
  return average(xsOf(family.parentIds, chart, moves)) - average(xsOf(family.childIds, chart, moves));
}

/** Where the line reaches each child. Twins share one point in the middle between them. */
function dropXs(family: FamilyGroup, chart: Chart, moves?: Moves): number[] {
  const groups = new Map<string, string[]>();
  for (const id of family.childIds) {
    const key = chart.adj.twinGroupOf.get(id) ?? id;
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }
  return [...groups.values()].map((ids) => average(xsOf(ids, chart, moves)));
}

/** The line is drawn with a bend only when the parents' middle is outside the span of the children. */
export function isBent(family: FamilyGroup, chart: Chart, moves?: Moves): boolean {
  const middle = average(xsOf(family.parentIds, chart, moves));
  const childXs = dropXs(family, chart, moves);
  return isOutsideBar(middle, Math.min(...childXs), Math.max(...childXs));
}

/**
 * The given children, their married-in partners, and every descendant whose parents all move too.
 * A descendant with a parent outside the group stays, so that other family is not pulled apart.
 */
function collectBranch(childIds: string[], { adj }: Chart): Set<string> {
  const branch = new Set(childIds);
  for (const id of branch) {
    for (const partner of adj.couplesOf.get(id) ?? []) {
      if (adj.parentsOf.get(partner)!.length === 0) branch.add(partner);
    }
    for (const child of adj.childrenOf.get(id) ?? []) {
      if (adj.parentsOf.get(child)!.every((p) => branch.has(p))) branch.add(child);
    }
  }
  return branch;
}

function addMoves(moves: Moves, ids: Iterable<string>, dx: number) {
  for (const id of ids) moves.set(id, (moves.get(id) ?? 0) + dx);
}

/** The spouse of a married-in person who can change side, or undefined if that person must stay. */
export function spouseToFlipAround(id: string, { adj }: Chart): string | undefined {
  const partners = adj.couplesOf.get(id)!;
  const spouse = partners[0];
  if (partners.length !== 1 || spouse === undefined || adj.parentsOf.get(id)!.length > 0) return undefined;
  const spouseBelongsHere = adj.couplesOf.get(spouse)!.length === 1 && adj.parentsOf.get(spouse)!.length > 0;
  return spouseBelongsHere ? spouse : undefined;
}

/** Moves a married-in partner to the other side of their spouse, and keeps their children centred. */
function addFlip(moves: Moves, id: string, chart: Chart) {
  const spouse = spouseToFlipAround(id, chart)!;
  const dx = chart.nodeMap.get(spouse)!.x - chart.nodeMap.get(id)!.x;
  addMoves(moves, [id], 2 * dx);
  const shared = chart.adj.childrenOf.get(id)!.filter((c) => chart.adj.parentsOf.get(c)!.includes(spouse));
  addMoves(moves, collectBranch(shared, chart), dx);
}

/** A person may not move if pinned, kept still by the caller, or pushed off the canvas. */
function canMove(node: LayoutNode, dx: number, { options }: Chart): boolean {
  const x = node.x + dx;
  const insideCanvas = x >= options.genGrid && x <= (options.canvasWidth ?? Infinity) - options.genGrid;
  return insideCanvas && !node.pinned && !options.excludeIds?.has(node.id);
}

/**
 * People who would stand too close to each other, or pass each other, if these moves were made.
 * Only a partner who changes side on purpose may pass their spouse.
 */
function findConflicts({ moves, flippedIds }: Straightening, chart: Chart): Set<string> {
  const conflicts = new Set<string>();
  for (const [id, dx] of moves) {
    const node = chart.nodeMap.get(id)!;
    for (const other of chart.rowOf.get(id)!) {
      const otherDx = moves.get(other.id) ?? 0;
      if (other.id === id || Math.abs(dx - otherDx) < GAP_TOLERANCE) continue;
      const before = node.x - other.x;
      const after = before + dx - otherDx;
      const changesSide =
        chart.adj.couplesOf.get(id)!.includes(other.id) && (flippedIds.includes(id) || flippedIds.includes(other.id));
      const passed = !changesSide && before * after < 0;
      // People the user placed close together may stay that close, but not come closer.
      const minGap = Math.min(chart.options.nodeGap, Math.abs(before)) - GAP_TOLERANCE;
      if (passed || Math.abs(after) < minGap) conflicts.add(id).add(other.id);
    }
  }
  return conflicts;
}

function isImprovement(straightening: Straightening, chart: Chart): boolean {
  const { moves } = straightening;
  for (const [id, dx] of moves) {
    if (Math.abs(dx) >= GAP_TOLERANCE && !canMove(chart.nodeMap.get(id)!, dx, chart)) return false;
  }
  if (findConflicts(straightening, chart).size > 0) return false;
  if (chart.families.some((f) => isBent(f, chart, moves) && !isBent(f, chart))) return false;
  const change = chart.families.reduce(
    (sum, f) => sum + Math.abs(offset(f, chart, moves)) - Math.abs(offset(f, chart)),
    0,
  );
  return change < -BEND_TOLERANCE;
}

export function findStraightening(family: FamilyGroup, chart: Chart): Straightening | undefined {
  const shift: Moves = new Map();
  addMoves(shift, collectBranch(family.childIds, chart), offset(family, chart));
  const shiftOnly: Straightening = { moves: shift, flippedIds: [] };
  if (isImprovement(shiftOnly, chart)) return shiftOnly;

  const inTheWay = [...findConflicts(shiftOnly, chart)].filter((id) => spouseToFlipAround(id, chart) !== undefined);
  const attempts = inTheWay.map((id) => [id]);
  if (inTheWay.length > 1) attempts.push(inTheWay);
  for (const flippedIds of attempts) {
    const moves: Moves = new Map(shift);
    for (const id of flippedIds) addFlip(moves, id, chart);
    const attempt: Straightening = { moves, flippedIds };
    if (isImprovement(attempt, chart)) return attempt;
  }
  return undefined;
}

/**
 * Whether the canvas should mark a line as bent. `middle` is where the line leaves the parents, and
 * the bar is the horizontal line above the children.
 */
export function isOutsideBar(middle: number, barLeft: number, barRight: number): boolean {
  return middle < barLeft - BEND_TOLERANCE || middle > barRight + BEND_TOLERANCE;
}

export function straightenDrops<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  options: StraightenOptions,
): T[] {
  if (hasDamagedPosition(nodes)) return nodes;
  const result = nodes.map((n) => ({ ...n }));
  const chart = buildChart(result, edges, options);
  // Straightening one family can free space for another, so look again until nothing changes.
  for (let round = 0, changed = true; changed && round < MAX_ROUNDS; round++) {
    changed = false;
    for (const family of chart.families) {
      const found = isBent(family, chart) ? findStraightening(family, chart) : undefined;
      if (!found) continue;
      for (const [id, dx] of found.moves) chart.nodeMap.get(id)!.x += dx;
      changed = true;
    }
  }
  return result;
}
