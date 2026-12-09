import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import type { ArrangeContext } from "./layout-arrange-context";

type FounderGroup = { key: string; ids: string[] };

/** Groups the remaining founders into couples and single founders. Each group gets a key. */
export function groupRemainingFounders(remainingFounders: string[], couplesOf: Map<string, string[]>,
  nodeToGroupKey: Map<string, string>): FounderGroup[] {
  const assignedFounders = new Set<string>();
  let founderGroupIndex = 0;
  const founderGroups: { key: string; ids: string[] }[] = [];
  const remainingFoundersSet = new Set(remainingFounders);
  for (const id of remainingFounders) {
    if (assignedFounders.has(id)) continue;
    const key = `founder_gp_${founderGroupIndex++}`;
    const groupIds = [id];
    assignedFounders.add(id);
    nodeToGroupKey.set(id, key);

    const partners = (couplesOf.get(id) ?? []).filter((p) => remainingFoundersSet.has(p) && !assignedFounders.has(p));
    for (const partner of partners) {
      groupIds.push(partner);
      assignedFounders.add(partner);
      nodeToGroupKey.set(partner, key);
    }
    founderGroups.push({ key, ids: groupIds });
  }
  return founderGroups;
}

/** Links founder groups that share a child. Returns the links as an adjacency set per group key. */
export function connectFounderGroups(founderGroups: FounderGroup[], childrenOf: Map<string, string[]>,
  couplesOf: Map<string, string[]>): Map<string, Set<string>> {
  const childrenOfFg = childrenOfEachGroup(founderGroups, childrenOf);

  const adjFg = new Map<string, Set<string>>();
  for (const fg of founderGroups) {
    adjFg.set(fg.key, new Set());
  }

  const founderGroupsByChild = indexGroupsByChild(founderGroups, childrenOfFg);
  for (let i = 0; i < founderGroups.length; i++) {
    const group = founderGroups[i]!;
    for (const other of laterGroupsLinkedByChildMarriage(i, group.key, childrenOfFg, couplesOf, founderGroupsByChild)) {
      const otherKey = founderGroups[other]!.key;
      adjFg.get(group.key)!.add(otherKey);
      adjFg.get(otherKey)!.add(group.key);
    }
  }
  return adjFg;
}

/** For each founder group, the set of children of any of its members. */
function childrenOfEachGroup(founderGroups: FounderGroup[], childrenOf: Map<string, string[]>): Map<string, Set<string>> {
  const childrenOfFg = new Map<string, Set<string>>();
  for (const fg of founderGroups) {
    const childSet = new Set<string>();
    for (const memberId of fg.ids) {
      for (const childId of childrenOf.get(memberId) ?? []) {
        childSet.add(childId);
      }
    }
    childrenOfFg.set(fg.key, childSet);
  }
  return childrenOfFg;
}

/** Maps each child to the indexes of the founder groups that have that child. */
function indexGroupsByChild(founderGroups: FounderGroup[], childrenOfFg: Map<string, Set<string>>): Map<string, number[]> {
  const founderGroupsByChild = new Map<string, number[]>();
  founderGroups.forEach((group, index) => {
    for (const child of childrenOfFg.get(group.key)!) {
      const groups = founderGroupsByChild.get(child);
      if (groups) groups.push(index);
      else founderGroupsByChild.set(child, [index]);
    }
  });
  return founderGroupsByChild;
}

/**
 * Finds the later founder groups (index above `groupIndex`) linked to group `groupIndex`:
 * a child of this group is married to a child of that group. Returns their indexes in ascending order.
 */
function laterGroupsLinkedByChildMarriage(groupIndex: number, groupKey: string, childrenOfFg: Map<string, Set<string>>,
  couplesOf: Map<string, string[]>, founderGroupsByChild: Map<string, number[]>): number[] {
  const connected = new Set<number>();
  for (const child of childrenOfFg.get(groupKey)!) {
    for (const partner of couplesOf.get(child) ?? []) {
      for (const other of founderGroupsByChild.get(partner) ?? []) {
        if (other > groupIndex) connected.add(other);
      }
    }
  }
  return [...connected].sort((a, b) => a - b);
}

/** Orders the founder groups so that linked groups sit next to each other. */
export function componentOrder(founderGroups: FounderGroup[], adjFg: Map<string, Set<string>>): string[] {
  const orderedFgKeys: string[] = [];
  const visitedFg = new Set<string>();

  for (const fg of founderGroups) {
    if (visitedFg.has(fg.key)) continue;

    const component: string[] = [];
    const queue = [fg.key];
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head]!;
      head++;
      if (visitedFg.has(curr)) continue;
      visitedFg.add(curr);
      component.push(curr);

      for (const neighbor of adjFg.get(curr) ?? []) {
        if (!visitedFg.has(neighbor)) {
          queue.push(neighbor);
        }
      }
    }
    orderedFgKeys.push(...component);
  }
  return orderedFgKeys;
}

/** Adds to `visited` the people reached from one founder through spouses and children. */
function traverseFounderComponent(startId: string, visited: Set<string>, couplesOf: Map<string, string[]>,
  parentsOf: Map<string, string[]>, childrenOf: Map<string, string[]>): void {
  const stack = [startId];
  while (stack.length > 0) {
    const nodeId = stack.pop()!;
    if (visited.has(nodeId)) continue;

    const component = spouseComponent(nodeId, visited, couplesOf, parentsOf);
    for (const pId of component) {
      visited.add(pId);
    }
    pushChildrenOfComponent(component, visited, parentsOf, childrenOf, stack);
  }
}

/**
 * Finds everyone transitively linked to `nodeId` through marriage. A spouse is skipped while one of
 * their parents has not been visited yet, so that spouse is reached from another walk.
 */
function spouseComponent(nodeId: string, visited: Set<string>, couplesOf: Map<string, string[]>,
  parentsOf: Map<string, string[]>): Set<string> {
  const partnersQueue = [nodeId];
  const component = new Set<string>([nodeId]);
  let headIdx = 0;
  while (headIdx < partnersQueue.length) {
    const curr = partnersQueue[headIdx]!;
    headIdx++;
    for (const partnerId of couplesOf.get(curr) ?? []) {
      if (!component.has(partnerId)) {
        const partnerParents = parentsOf.get(partnerId) ?? [];
        const hasOutsideParents = partnerParents.some(p => !visited.has(p));
        if (hasOutsideParents) {
          continue;
        }
        component.add(partnerId);
        partnersQueue.push(partnerId);
      }
    }
  }
  return component;
}

/** Pushes the children whose parents all belong to `component`, so the walk visits them next. */
function pushChildrenOfComponent(component: Set<string>, visited: Set<string>, parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>, stack: string[]): void {
  for (const pId of component) {
    const children = childrenOf.get(pId) ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const childId = children[i]!;
      const childParents = parentsOf.get(childId) ?? [];
      const allParentsInComponent = childParents.every((p) => component.has(p));
      if (allParentsInComponent && !visited.has(childId)) {
        stack.push(childId);
      }
    }
  }
}

/** Everyone in the subtree of a founder group, found with the same walk as before. */
function collectFounderSubtree(fgIds: string[], couplesOf: Map<string, string[]>, parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>): Set<string> {
  const visited = new Set<string>();
  for (const id of fgIds) {
    traverseFounderComponent(id, visited, couplesOf, parentsOf, childrenOf);
  }
  return visited;
}

/** Widest row of a subtree, counting couples as narrower than two separate people. */
function widestRowWidth(visited: Set<string>, ctx: ArrangeContext): number {
  const { genOf, hSpacing, coupleSpacing } = ctx;
  const { couplesOf } = ctx.adj;
  const genNodes = groupByGeneration(visited, genOf);

  let maxRowWidth = 0;
  for (const [, rowNodes] of genNodes.entries()) {
    const rowWidth = rowWidthOf(rowNodes, couplesOf, hSpacing, coupleSpacing);
    if (rowWidth > maxRowWidth) {
      maxRowWidth = rowWidth;
    }
  }
  return maxRowWidth;
}

/** Groups the people in `visited` by generation. */
function groupByGeneration(visited: Set<string>, genOf: Map<string, number>): Map<number, string[]> {
  const genNodes = new Map<number, string[]>();
  for (const id of visited) {
    const g = genOf.get(id) ?? 0;
    if (!genNodes.has(g)) genNodes.set(g, []);
    genNodes.get(g)!.push(id);
  }
  return genNodes;
}

/** Width of one generation row: each person takes one spacing step, and each couple in the row takes less. */
function rowWidthOf(rowNodes: string[], couplesOf: Map<string, string[]>, hSpacing: number, coupleSpacing: number): number {
  const N = rowNodes.length;
  let C = 0;
  const rowNodesSet = new Set(rowNodes);
  const counted = new Set<string>();
  for (const id of rowNodes) {
    if (counted.has(id)) continue;
    for (const partnerId of couplesOf.get(id) ?? []) {
      if (rowNodesSet.has(partnerId)) {
        C++;
        counted.add(id);
        counted.add(partnerId);
        break;
      }
    }
  }
  return N > 0 ? (N - 1) * hSpacing + NODE_SIZE + C * (coupleSpacing - hSpacing) : 0;
}

/** Estimated horizontal width a founder group needs for its subtree. */
function founderSubtreeWidth(fgIds: string[], ctx: ArrangeContext): number {
  const { couplesOf, parentsOf, childrenOf } = ctx.adj;
  const visited = collectFounderSubtree(fgIds, couplesOf, parentsOf, childrenOf);
  return Math.max(ctx.nodeGap * 2.06, widestRowWidth(visited, ctx));
}

/** Places the founder groups side by side around the centre and returns each group's subtree width. */
export function placeFounderGroups(ctx: ArrangeContext, founderGroups: FounderGroup[], orderedFgKeys: string[],
  groupsMap: Map<string, string[]>, groupCenterX: Map<string, number>): Map<string, number> {
  const { nodeGap, effectiveCenterX } = ctx;
  const founderGroupByKey = new Map(founderGroups.map(fg => [fg.key, fg]));
  const defaultWidth = nodeGap * 2.06;
  const groupWidths = new Map<string, number>();
  for (const key of orderedFgKeys) {
    const fg = founderGroupByKey.get(key)!;
    groupWidths.set(key, founderSubtreeWidth(fg.ids, ctx));
  }

  const { relativeX, totalSpan } = spaceGroupsInRow(orderedFgKeys, groupWidths, nodeGap, defaultWidth);
  const firstW = orderedFgKeys.length > 0 ? (groupWidths.get(orderedFgKeys[0]!) ?? defaultWidth) : 0;
  const lastW = orderedFgKeys.length > 0 ? (groupWidths.get(orderedFgKeys[orderedFgKeys.length - 1]!) ?? defaultWidth) : 0;
  const totalWidth = totalSpan + firstW / 2 + lastW / 2;
  const startX = effectiveCenterX - totalWidth / 2 + firstW / 2;

  for (const key of orderedFgKeys) {
    const fg = founderGroupByKey.get(key)!;
    groupsMap.set(fg.key, fg.ids);
    const cx = startX + (relativeX.get(key) ?? 0);
    groupCenterX.set(fg.key, cx);
  }
  return groupWidths;
}

/** Puts the groups in a line, each one a half-width plus the gap away from the previous one. */
function spaceGroupsInRow(orderedFgKeys: string[], groupWidths: Map<string, number>, nodeGap: number,
  defaultWidth: number): { relativeX: Map<string, number>; totalSpan: number } {
  const relativeX = new Map<string, number>();
  let currentX = 0;
  for (let i = 0; i < orderedFgKeys.length; i++) {
    const key = orderedFgKeys[i]!;
    const w = groupWidths.get(key) ?? defaultWidth;
    if (i > 0) {
      const prevKey = orderedFgKeys[i - 1]!;
      const prevW = groupWidths.get(prevKey) ?? defaultWidth;
      currentX += (prevW + w) / 2 + nodeGap;
    }
    relativeX.set(key, currentX);
  }
  return { relativeX, totalSpan: currentX };
}
