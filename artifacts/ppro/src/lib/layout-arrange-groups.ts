import type { LayoutNode } from "./layout-shared";
import { getEffectiveParentXs } from "./layout-arrange-context";

/**
 * Splits one generation's unpinned people into groups. Non-founders are grouped by their parents,
 * counting each parent's spouses as parents. A founder married to a non-founder joins that group.
 * The founders left over are returned as remaining founders.
 */
export function groupUnpinnedByParentage(unpinnedIds: string[], parentsOf: Map<string, string[]>,
  couplesOf: Map<string, string[]>, knownPos: Map<string, { x: number; y: number }>,
  nodeMap: Map<string, LayoutNode>, effectiveCenterX: number): {
  remainingFounders: string[];
  groupsMap: Map<string, string[]>;
  groupCenterX: Map<string, number>;
  nodeToGroupKey: Map<string, string>;
} {
  // Group unpinned nodes by their parentage/spouses
  const groupsMap = new Map<string, string[]>(); // groupKey -> nodeIds
  const groupCenterX = new Map<string, number>(); // groupKey -> centerX
  const nodeToGroupKey = new Map<string, string>();

  const nonFounders = unpinnedIds.filter((id) => (parentsOf.get(id) ?? []).length > 0);
  const founders = unpinnedIds.filter((id) => (parentsOf.get(id) ?? []).length === 0);

  // 1. Group non-founders by their parentKey
  for (const id of nonFounders) {
    const myParents = new Set(parentsOf.get(id) ?? []);
    const effectiveParents = new Set(myParents);
    for (const pid of myParents) {
      for (const partnerId of couplesOf.get(pid) ?? []) {
        effectiveParents.add(partnerId);
      }
    }
    const parentKey = [...effectiveParents].sort().join("_") || `orphan_group_${id}`;

    if (!groupsMap.has(parentKey)) {
      groupsMap.set(parentKey, []);
      const pxs = getEffectiveParentXs(id, parentsOf, couplesOf, knownPos, nodeMap);
      const cx = pxs.length > 0 ? pxs.reduce((a, b) => a + b, 0) / pxs.length : effectiveCenterX;
      groupCenterX.set(parentKey, cx);
    }
    groupsMap.get(parentKey)!.push(id);
    nodeToGroupKey.set(id, parentKey);
  }

  const remainingFounders = attachMarriedInFounders(founders, unpinnedIds, couplesOf, groupsMap, nodeToGroupKey);
  return { remainingFounders, groupsMap, groupCenterX, nodeToGroupKey };
}

/**
 * Adds each founder who is married to a non-founder in the same generation to that spouse's group.
 * Returns the founders who have no such spouse.
 */
function attachMarriedInFounders(founders: string[], unpinnedIds: string[], couplesOf: Map<string, string[]>,
  groupsMap: Map<string, string[]>, nodeToGroupKey: Map<string, string>): string[] {
  const remainingFounders: string[] = [];
  const unpinnedSet = new Set(unpinnedIds);
  for (const id of founders) {
    const partners = (couplesOf.get(id) ?? []).filter((p) => unpinnedSet.has(p));
    const nonFounderPartner = partners.find((p) => nodeToGroupKey.has(p));
    if (nonFounderPartner) {
      const parentKey = nodeToGroupKey.get(nonFounderPartner)!;
      groupsMap.get(parentKey)!.push(id);
      nodeToGroupKey.set(id, parentKey);
    } else {
      remainingFounders.push(id);
    }
  }
  return remainingFounders;
}

/** Merges groups whose members are married to each other. The three maps are updated in place. */
export function mergeMarriageLinkedGroups(unpinnedIds: string[], groupsMap: Map<string, string[]>,
  groupCenterX: Map<string, number>, nodeToGroupKey: Map<string, string>, couplesOf: Map<string, string[]>,
  effectiveCenterX: number): void {
  // 2.5 Union-Find: Merge sibling groups connected by marriage
  const groupKeys = Array.from(groupsMap.keys());
  const parentGroup = new Map<string, string>();
  for (const key of groupKeys) {
    parentGroup.set(key, key);
  }
  for (const id of unpinnedIds) {
    const key1 = nodeToGroupKey.get(id);
    if (!key1) continue;
    for (const partnerId of couplesOf.get(id) ?? []) {
      const key2 = nodeToGroupKey.get(partnerId);
      if (key2 && key1 !== key2) {
        unionGroupKeys(parentGroup, key1, key2);
      }
    }
  }
  rebuildMergedGroups(groupKeys, parentGroup, groupsMap, groupCenterX, nodeToGroupKey, effectiveCenterX);
}

/** Rewrites the three group maps so each union-find set becomes one group, centred on its members' average. */
function rebuildMergedGroups(groupKeys: string[], parentGroup: Map<string, string>, groupsMap: Map<string, string[]>,
  groupCenterX: Map<string, number>, nodeToGroupKey: Map<string, string>, effectiveCenterX: number): void {
  const mergedGroupsMap = new Map<string, string[]>();
  const mergedGroupCenters = new Map<string, number[]>();

  for (const key of groupKeys) {
    const root = findGroupRoot(parentGroup, key);
    if (!mergedGroupsMap.has(root)) {
      mergedGroupsMap.set(root, []);
      mergedGroupCenters.set(root, []);
    }
    mergedGroupsMap.get(root)!.push(...groupsMap.get(key)!);
    mergedGroupCenters.get(root)!.push(groupCenterX.get(key) ?? effectiveCenterX);
  }

  groupsMap.clear();
  groupCenterX.clear();
  nodeToGroupKey.clear();

  for (const [root, ids] of mergedGroupsMap) {
    groupsMap.set(root, ids);
    const centers = mergedGroupCenters.get(root) || [effectiveCenterX];
    const avgCenter = centers.reduce((a, b) => a + b, 0) / centers.length;
    groupCenterX.set(root, avgCenter);
    for (const id of ids) {
      nodeToGroupKey.set(id, root);
    }
  }
}

/** Follows the union-find links to the root key of a group, shortening the path as it goes. */
function findGroupRoot(parentGroup: Map<string, string>, key: string): string {
  let root = key;
  while (parentGroup.get(root) !== root) {
    root = parentGroup.get(root)!;
  }
  let curr = key;
  while (curr !== root) {
    const next = parentGroup.get(curr)!;
    parentGroup.set(curr, root);
    curr = next;
  }
  return root;
}

/** Joins the sets of two groups that are married to each other. */
function unionGroupKeys(parentGroup: Map<string, string>, key1: string, key2: string): void {
  const r1 = findGroupRoot(parentGroup, key1);
  const r2 = findGroupRoot(parentGroup, key2);
  if (r1 !== r2) {
    parentGroup.set(r1, r2);
  }
}
