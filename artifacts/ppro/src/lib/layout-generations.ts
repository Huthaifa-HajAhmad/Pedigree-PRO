import { buildAdjacency } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset } from "./layout-shared";
import { compactGenerations, settleEdgeGenerations } from "./layout-generation-settle";

/**
 * Builds node-to-generation maps using BFS & generation propagation with cyclic bounds checking.
 */
export function buildGenerations(nodes: Array<{ id: string }>, edges: EdgeSubset[]): Map<string, number> {
  return buildGenerationsWith(nodes, edges, buildAdjacency(nodes, edges));
}

/**
 * Same as buildGenerations, but uses a relationship map the caller already built for these nodes and edges.
 * The arrange path uses this so it builds the relationship map only once.
 */
export function buildGenerationsWith(nodes: Array<{ id: string }>, edges: EdgeSubset[], adj: AdjacencyMaps): Map<string, number> {
  // 1-2. Spouses are kept in one component, so they can share a generation.
  const { componentOf, componentMembers } = findCoupleComponents(nodes, adj);

  // 3. Build a DAG between couple components
  const { compChildren, compParents, compInDegree } = buildComponentDag(nodes, adj.childrenOf, componentOf, componentMembers);

  // 4. Run longest-path generation assignment (DAG BFS / topological order)
  const { compGen, topoOrder } = assignComponentGenerations(componentMembers, compChildren, compParents, compInDegree);
  raiseParentGenerations(topoOrder, compGen, compParents);

  // 5. Map component generations back to individual nodes
  const genOf = new Map<string, number>();
  for (const [compId, members] of componentMembers.entries()) {
    const gen = compGen.get(compId) ?? 0;
    for (const m of members) {
      genOf.set(m, gen);
    }
  }

  // 5.5. Align couple partners and push children below their parents
  settleEdgeGenerations(nodes, edges, genOf);

  // 6. Compact and normalize generations
  compactGenerations(nodes, adj.parentsOf, genOf);
  return genOf;
}

function hasParents(id: string, parentsOf: Map<string, string[]>): boolean {
  return (parentsOf.get(id) ?? []).length > 0;
}

/**
 * Groups people into couple components by a breadth-first walk over couple links.
 * A partner joins only if both or neither of the two people have parents in the pedigree.
 */
function findCoupleComponents(nodes: Array<{ id: string }>, adj: AdjacencyMaps): {
  componentOf: Map<string, string>;
  componentMembers: Map<string, string[]>;
} {
  const { couplesOf, parentsOf } = adj;
  const componentOf = new Map<string, string>(); // nodeId -> componentId
  const componentMembers = new Map<string, string[]>(); // componentId -> nodeIds

  const visitedComponents = new Set<string>();
  for (const n of nodes) {
    if (visitedComponents.has(n.id)) continue;
    // BFS to find all connected couple partners
    const componentId = n.id;
    const members: string[] = [];
    const queue = [n.id];
    visitedComponents.add(n.id);

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head]!;
      head++;
      members.push(curr);
      componentOf.set(curr, componentId);
      const currHasParents = hasParents(curr, parentsOf);
      for (const partner of couplesOf.get(curr) ?? []) {
        if (currHasParents === hasParents(partner, parentsOf) && !visitedComponents.has(partner)) {
          visitedComponents.add(partner);
          queue.push(partner);
        }
      }
    }
    componentMembers.set(componentId, members);
  }
  return { componentOf, componentMembers };
}

/** Links each couple component to the components of its children, and counts how many parents each has. */
function buildComponentDag(nodes: Array<{ id: string }>, childrenOf: Map<string, string[]>,
  componentOf: Map<string, string>, componentMembers: Map<string, string[]>): {
  compChildren: Map<string, Set<string>>;
  compParents: Map<string, Set<string>>;
  compInDegree: Map<string, number>;
} {
  const compChildren = new Map<string, Set<string>>(); // compId -> Set of child compIds
  const compParents = new Map<string, Set<string>>(); // compId -> Set of parent compIds
  const compInDegree = new Map<string, number>();

  for (const compId of componentMembers.keys()) {
    compChildren.set(compId, new Set());
    compParents.set(compId, new Set());
    compInDegree.set(compId, 0);
  }

  for (const n of nodes) {
    const parentComp = componentOf.get(n.id)!;
    for (const childId of childrenOf.get(n.id) ?? []) {
      const childComp = componentOf.get(childId)!;
      if (parentComp !== childComp) {
        if (!compChildren.get(parentComp)!.has(childComp)) {
          compChildren.get(parentComp)!.add(childComp);
          compParents.get(childComp)!.add(parentComp);
        }
      }
    }
  }

  // Calculate in-degrees
  for (const [compId, parents] of compParents.entries()) {
    compInDegree.set(compId, parents.size);
  }
  return { compChildren, compParents, compInDegree };
}

/**
 * Topological sort that gives each component the longest-path generation from the top.
 * If the graph has a cycle, one component is taken out of the cycle at a time.
 * Returns the generation of each component and the order in which they were processed.
 */
function assignComponentGenerations(componentMembers: Map<string, string[]>, compChildren: Map<string, Set<string>>,
  compParents: Map<string, Set<string>>, compInDegree: Map<string, number>): {
  compGen: Map<string, number>;
  topoOrder: string[];
} {
  const compGen = new Map<string, number>();
  for (const compId of componentMembers.keys()) {
    compGen.set(compId, 0);
  }

  // Topological sort queue
  const queue: string[] = [];
  for (const [compId, inDegree] of compInDegree.entries()) {
    if (inDegree === 0) {
      queue.push(compId);
    }
  }

  const topoOrder: string[] = [];
  while (true) {
    drainReadyComponents(queue, topoOrder, compChildren, compGen, compInDegree);
    if (topoOrder.length === componentMembers.size) {
      break;
    }
    if (!breakCycle(queue, topoOrder, compParents, compGen, compInDegree)) {
      break;
    }
  }
  return { compGen, topoOrder };
}

/** Processes queued components in order, pushing each child's generation down and queuing children whose parents are all done. */
function drainReadyComponents(queue: string[], topoOrder: string[], compChildren: Map<string, Set<string>>,
  compGen: Map<string, number>, compInDegree: Map<string, number>): void {
  // Each component taken from the queue is appended to topoOrder, so the next unread one is at topoOrder.length.
  let head = topoOrder.length;
  while (head < queue.length) {
    const u = queue[head]!;
    head++;
    topoOrder.push(u);
    const uGen = compGen.get(u)!;

    for (const v of compChildren.get(u) ?? []) {
      const nextGen = uGen + 1;
      if (nextGen > compGen.get(v)!) {
        compGen.set(v, nextGen);
      }
      const newInDegree = compInDegree.get(v)! - 1;
      compInDegree.set(v, newInDegree);
      if (newInDegree === 0) {
        queue.push(v);
      }
    }
  }
}

/**
 * Breaks a cycle at the unprocessed component with the fewest remaining parents. It is placed one
 * generation below its highest processed parent and queued again. Returns false when nothing is left to break.
 */
function breakCycle(queue: string[], topoOrder: string[], compParents: Map<string, Set<string>>,
  compGen: Map<string, number>, compInDegree: Map<string, number>): boolean {
  // We have a cycle. Find an unprocessed component to break the cycle.
  // We pick the one with the minimum remaining in-degree > 0.
  let bestCompId: string | null = null;
  let minRemainingInDegree = Infinity;
  for (const [compId, inDegree] of compInDegree.entries()) {
    if (inDegree > 0 && inDegree < minRemainingInDegree) {
      minRemainingInDegree = inDegree;
      bestCompId = compId;
    }
  }

  if (!bestCompId) {
    return false;
  }

  let maxParentGen = -1;
  for (const parentCompId of compParents.get(bestCompId) ?? []) {
    if (topoOrder.includes(parentCompId)) {
      maxParentGen = Math.max(maxParentGen, compGen.get(parentCompId)!);
    }
  }
  compGen.set(bestCompId, maxParentGen !== -1 ? maxParentGen + 1 : 0);
  compInDegree.set(bestCompId, 0);
  queue.push(bestCompId);
  return true;
}

/** Upward propagation pass to ensure parentGen >= childGen - 1. */
function raiseParentGenerations(topoOrder: string[], compGen: Map<string, number>,
  compParents: Map<string, Set<string>>): void {
  for (let i = topoOrder.length - 1; i >= 0; i--) {
    const u = topoOrder[i]!;
    const uGen = compGen.get(u)!;
    for (const p of compParents.get(u) ?? []) {
      const minParentGen = uGen - 1;
      if (compGen.get(p)! < minParentGen) {
        compGen.set(p, minParentGen);
      }
    }
  }
}
