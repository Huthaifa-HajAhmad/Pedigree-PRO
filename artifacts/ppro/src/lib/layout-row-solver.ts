import { EPSILON, isFixedNode } from "./layout-shared";
import type { AdjacencyMaps, LayoutNode } from "./layout-shared";
import { PinnedBlockConflictError } from "./layout-bounds";
import { acceptExclusiveShifts, collectShiftClaims } from "./layout-shift-claims";

/** Everything one row solve needs. Built once per collision call and shared by every row and sweep. */
export interface RowSolveContext<T extends LayoutNode> {
  adj: AdjacencyMaps;
  nodeMap: Map<string, T>;
  pinnedIds: Set<string>;
  descendantsMap: Map<string, Set<string>>;
  genIndexOf?: Map<string, number>;
  tolerance: number;
  nodeGap: number;
  coupleSpacing: number;
  twinGapMono: number;
  twinGapDizygotic: number;
  /** The starting gap of each couple, keyed by both id orders. */
  initialCoupleGaps: Map<string, number>;
  initialOrderMap?: Map<number, string[]>;
}

/** A run of people that must keep their relative spacing: couples and twins side by side. */
interface RowBlock<T extends LayoutNode> {
  nodes: T[];
  offsets: number[];
  pinnedX: number | null;
}

/** A stack entry while packing blocks: a run of blocks, with a weighted average target or a fixed anchor. */
interface PackEntry {
  start: number;
  end: number;
  weight: number;
  sum: number;
  anchor: number | null;
}

/**
 * Moves the people of one row so that no two neighbours overlap. Couples and twins move as rigid
 * blocks, blocks keep their order, and each block goes as close as possible to its desired x.
 * Shifts are applied to the shared node map in place.
 */
export function solveRow<T extends LayoutNode>(rowNodes: T[], rowY: number, ctx: RowSolveContext<T>): void {
  const order = ctx.initialOrderMap?.get(rowY);
  const orderMap = order ? new Map(order.map((id, idx) => [id, idx])) : null;
  const sortedRowNodes = groupCouplesAndTwins(rowNodes, orderMap, ctx);
  const blocks = buildRowBlocks(sortedRowNodes, ctx);
  const { packed, bases } = packBlocks(blocks, ctx);
  const { shifts, targets } = targetsOfPackedBlocks(blocks, packed, bases);
  applyRowShifts(shifts, targets, ctx);
}

/** Orders the row's people so couples and twins are next to each other, and the groups follow the initial order (or x). */
function groupCouplesAndTwins<T extends LayoutNode>(rowNodes: T[], orderMap: Map<string, number> | null,
  ctx: RowSolveContext<T>): T[] {
  const visitedForSort = new Set<string>();
  const coupleGroups: T[][] = [];

  for (const n of rowNodes) {
    if (visitedForSort.has(n.id)) continue;
    const group = collectSameRowGroup(n, visitedForSort, ctx);

    if (orderMap) {
      group.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
    } else {
      group.sort((a, b) => a.x - b.x);
    }
    coupleGroups.push(group);
  }

  if (orderMap) {
    coupleGroups.sort((a, b) => {
      const minA = Math.min(...a.map(node => orderMap.get(node.id) ?? 0));
      const minB = Math.min(...b.map(node => orderMap.get(node.id) ?? 0));
      return minA - minB;
    });
  } else {
    coupleGroups.sort((a, b) => {
      const avgA = a.reduce((sum, node) => sum + node.x, 0) / a.length;
      const avgB = b.reduce((sum, node) => sum + node.x, 0) / b.length;
      return avgA - avgB;
    });
  }
  return coupleGroups.flat();
}

/**
 * The people linked to `start` by couple or twin links who sit on the same row as it.
 * Marks each one in `visitedForSort`.
 */
function collectSameRowGroup<T extends LayoutNode>(start: T, visitedForSort: Set<string>, ctx: RowSolveContext<T>): T[] {
  const { adj, nodeMap, genIndexOf, tolerance } = ctx;
  const group: T[] = [];
  const queue = [start];
  const groupSet = new Set<string>([start.id]);
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head]!;
    head++;
    group.push(curr);
    visitedForSort.add(curr.id);

    const couples = adj.couplesOf.get(curr.id) ?? [];
    const twins = adj.twinsOf.get(curr.id) ?? [];
    const neighbors = [...couples, ...twins];

    for (const neighId of neighbors) {
      if (groupSet.has(neighId)) continue;
      const neighNode = nodeMap.get(neighId);
      if (!neighNode) continue;
      const sameRow = genIndexOf
        ? (genIndexOf.get(neighId) === genIndexOf.get(start.id))
        : (Math.abs(neighNode.y - start.y) < tolerance);
      if (sameRow) {
        groupSet.add(neighId);
        queue.push(neighNode);
      }
    }
  }
  return group;
}

/** Joins adjacent couples and twins into rigid blocks, and records each block's offsets and any pinned x. */
function buildRowBlocks<T extends LayoutNode>(sortedRowNodes: T[], ctx: RowSolveContext<T>): RowBlock<T>[] {
  const { adj, pinnedIds } = ctx;
  const blocks: RowBlock<T>[] = [];
  let currentBlock: RowBlock<T> = {
    nodes: [sortedRowNodes[0]!],
    offsets: [0],
    pinnedX: isFixedNode(sortedRowNodes[0]!, pinnedIds) ? sortedRowNodes[0]!.x : null,
  };

  for (let i = 1; i < sortedRowNodes.length; i++) {
    const prev = sortedRowNodes[i - 1]!;
    const curr = sortedRowNodes[i]!;

    const isCouple = (adj.couplesOf.get(prev.id) ?? []).includes(curr.id);
    const twinsList = adj.twinsOf.get(prev.id);
    const areTwins = twinsList && twinsList.includes(curr.id);

    if (isCouple || areTwins) {
      appendToBlock(currentBlock, prev, curr, isCouple, ctx);
    } else {
      blocks.push(currentBlock);
      currentBlock = {
        nodes: [curr],
        offsets: [0],
        pinnedX: isFixedNode(curr, pinnedIds) ? curr.x : null,
      };
    }
  }
  blocks.push(currentBlock);
  return blocks;
}

/**
 * Adds `curr` to the end of a block. The gap comes from the couple's starting gap, or from the twin type.
 * A pinned person must keep the block's x; if two pinned people disagree, the row cannot be solved.
 */
function appendToBlock<T extends LayoutNode>(block: RowBlock<T>, prev: T, curr: T, isCouple: boolean,
  ctx: RowSolveContext<T>): void {
  block.nodes.push(curr);
  const gap = isCouple
    ? ctx.initialCoupleGaps.get(`${prev.id}\0${curr.id}`) ?? ctx.coupleSpacing
    : (ctx.adj.twinTypeOf.get(prev.id) === "m" ? ctx.twinGapMono : ctx.twinGapDizygotic);
  const newOffset = block.offsets[block.offsets.length - 1]! + gap;
  block.offsets.push(newOffset);

  if (!isFixedNode(curr, ctx.pinnedIds)) return;
  if (block.pinnedX === null) {
    block.pinnedX = curr.x - newOffset;
  } else if (Math.abs(block.pinnedX - (curr.x - newOffset)) > EPSILON) {
    const anchors = block.nodes.filter(n => isFixedNode(n, ctx.pinnedIds)).map(n => n.id);
    throw new PinnedBlockConflictError(undefined, anchors);
  }
}

/** The average x a block would like, counting each member's offset within the block. */
function getBlockDesiredX<T extends LayoutNode>(b: RowBlock<T>): number {
  let sum = 0;
  for (let i = 0; i < b.nodes.length; i++) {
    sum += b.nodes[i]!.x - b.offsets[i]!;
  }
  return sum / b.nodes.length;
}

/**
 * Packs the blocks left to right in their fixed order. Neighbouring groups that would overlap
 * are merged, so each merged group sits at its weighted average. Returns the groups and each block's base x.
 */
function packBlocks<T extends LayoutNode>(blocks: RowBlock<T>[], ctx: RowSolveContext<T>): {
  packed: PackEntry[];
  bases: number[];
} {
  // Pack blocks in their fixed order using a stack of adjacent constraints.
  // Each stack entry stores a weighted desired position and an optional anchor.
  const packed: PackEntry[] = [];
  const bases: number[] = [];
  let distance = 0;
  for (let i = 0; i < blocks.length; i++) {
    if (i > 0) distance += blocks[i - 1]!.offsets.at(-1)! + ctx.nodeGap;
    bases.push(distance);
    const block = blocks[i]!;
    packed.push({
      start: i, end: i, weight: block.nodes.length,
      sum: (getBlockDesiredX(block) - distance) * block.nodes.length,
      anchor: block.pinnedX === null ? null : block.pinnedX - distance,
    });
    mergeOverlappingGroups(packed, blocks, ctx.pinnedIds);
  }
  return { packed, bases };
}

/** While the last two groups are out of order, merges them. Throws when both groups are anchored to pinned people. */
function mergeOverlappingGroups<T extends LayoutNode>(packed: PackEntry[], blocks: RowBlock<T>[],
  pinnedIds: Set<string>): void {
  while (packed.length > 1) {
    const right = packed[packed.length - 1]!;
    const left = packed[packed.length - 2]!;
    const leftX = left.anchor ?? left.sum / left.weight;
    const rightX = right.anchor ?? right.sum / right.weight;
    if (leftX <= rightX) break;
    if (left.anchor !== null && right.anchor !== null) {
      const anchors = blocks.slice(left.start, right.end + 1).flatMap(block =>
        block.nodes.filter(n => isFixedNode(n, pinnedIds)).map(n => n.id));
      throw new PinnedBlockConflictError(undefined, anchors);
    }
    packed.pop();
    packed.pop();
    packed.push({ start: left.start, end: right.end,
      weight: left.weight + right.weight, sum: left.sum + right.sum,
      anchor: left.anchor ?? right.anchor });
  }
}

/** The x each person should reach, and the shift that takes them there (only shifts above EPSILON are kept). */
function targetsOfPackedBlocks<T extends LayoutNode>(blocks: RowBlock<T>[], packed: PackEntry[], bases: number[]): {
  shifts: Map<string, number>;
  targets: Map<string, number>;
} {
  const shifts = new Map<string, number>();
  const targets = new Map<string, number>();
  for (const group of packed) {
    const origin = group.anchor ?? group.sum / group.weight;
    for (let i = group.start; i <= group.end; i++) {
      const block = blocks[i]!;
      const blockX = origin + bases[i]!;
      for (let j = 0; j < block.nodes.length; j++) {
        const node = block.nodes[j]!;
        const targetX = blockX + block.offsets[j]!;
        targets.set(node.id, targetX);
        const shift = targetX - node.x;
        if (Math.abs(shift) > EPSILON) shifts.set(node.id, shift);
      }
    }
  }
  return { shifts, targets };
}

/** Applies the shifts that the shift-claim rules accept, then puts unshifted row members at their solved targets. */
function applyRowShifts<T extends LayoutNode>(shifts: Map<string, number>, targets: Map<string, number>,
  ctx: RowSolveContext<T>): void {
  const { adj, nodeMap, pinnedIds, descendantsMap, genIndexOf } = ctx;
  const claims = collectShiftClaims(groupShiftsByValue(shifts).values(), adj, nodeMap, pinnedIds, descendantsMap);
  const accepted = acceptExclusiveShifts(claims, shifts, targets, adj, nodeMap, genIndexOf);
  for (const [id, shift] of accepted) {
    nodeMap.get(id)!.x += shift;
  }
  // Subtree propagation can choose a different shift for a row member.
  // Restore the solved row positions after moving its descendants.
  for (const [id, target] of targets) {
    const node = nodeMap.get(id)!;
    if (!node.pinned && !pinnedIds.has(id)) node.x = target;
  }
}

/** Group nodes with equal shifts (to the shared EPSILON grid) so concurrent shift units move together. */
function groupShiftsByValue(shifts: Map<string, number>): Map<number, { shift: number; nodeIds: string[] }> {
  // Each bucket keeps the first shift it saw, so grouping costs O(1) per node.
  const shiftGroups = new Map<number, { shift: number; nodeIds: string[] }>();
  for (const [nodeId, shift] of shifts) {
    const key = Math.round(shift / EPSILON);
    let group = shiftGroups.get(key);
    if (!group) {
      group = { shift, nodeIds: [] };
      shiftGroups.set(key, group);
    }
    group.nodeIds.push(nodeId);
  }
  return shiftGroups;
}
