import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { stripPlaceholders } from "@/lib/placeholderFilter";

export interface InbreedingResult {
  nodeId: string;
  label: string;
  fValue: number;
}

type KinshipNode = Pick<PedigreeNode, "id" | "isPlaceholder">;
type KinshipEdge = Pick<PedigreeEdge, "type" | "sourceId" | "targetId">;

export interface KinshipEvaluator {
  parentsMap: Map<string, string[]>;
  rankOf: Map<string, number>;
  topoOrder: string[];
  phi: (a: string, b: string) => number;
  inbreedingOf: (id: string) => number;
}

/**
 * Builds a topological kinship evaluator using the standard recursive kinship
 * recurrence phi(a, b) with lazy memoization (polynomial O(N^2) worst case,
 * handles arbitrary multi-generation loops and skips cyclic subgraphs safely).
 */
export function createKinshipEvaluator(
  nodes: readonly KinshipNode[],
  edges: readonly KinshipEdge[],
  options?: { preStripped?: boolean },
): KinshipEvaluator {
  const source = options?.preStripped ? { nodes, edges } : stripPlaceholders(nodes, edges);
  const targetNodes = source.nodes;
  const targetEdges = source.edges;

  const nodeIds = new Set(targetNodes.map((n) => n.id));
  const parentsMap = new Map<string, string[]>();
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const n of targetNodes) {
    parentsMap.set(n.id, []);
    childrenMap.set(n.id, []);
    inDegree.set(n.id, 0);
  }

  for (const e of targetEdges) {
    if (e.type !== "parent-child") continue;
    if (!nodeIds.has(e.sourceId) || !nodeIds.has(e.targetId) || e.sourceId === e.targetId) continue;
    const parents = parentsMap.get(e.targetId)!;
    if (!parents.includes(e.sourceId)) {
      parents.push(e.sourceId);
      childrenMap.get(e.sourceId)!.push(e.targetId);
    }
  }

  for (const [id, parents] of parentsMap) {
    inDegree.set(id, parents.length);
  }

  // Kahn topological sort: parents always precede children, cyclic nodes are never ranked.
  const queue: string[] = [];
  for (const n of targetNodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
    }
  }

  const topoOrder: string[] = [];
  const rankOf = new Map<string, number>();
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++]!;
    rankOf.set(curr, topoOrder.length);
    topoOrder.push(curr);
    for (const c of childrenMap.get(curr) ?? []) {
      const nextDeg = (inDegree.get(c) ?? 0) - 1;
      inDegree.set(c, nextDeg);
      if (nextDeg === 0) {
        queue.push(c);
      }
    }
  }

  const phiMemo = new Map<string, number>();
  const fMemo = new Map<string, number>();

  function inbreedingOf(id: string): number {
    const cached = fMemo.get(id);
    if (cached !== undefined) return cached;
    if (!rankOf.has(id)) {
      fMemo.set(id, 0);
      return 0;
    }
    const parents = parentsMap.get(id) ?? [];
    // Missing parent(s) are treated as unrelated founders.
    const val = parents.length >= 2 ? phi(parents[0]!, parents[1]!) : 0;
    fMemo.set(id, val);
    return val;
  }

  function phi(a: string, b: string): number {
    const rankA = rankOf.get(a);
    const rankB = rankOf.get(b);
    if (rankA === undefined || rankB === undefined) return 0;

    // Canonical ordering guarantees b is never an ancestor of a, so expanding b's
    // parents strictly decreases (rankA + rankB).
    let first = a;
    let second = b;
    if (rankA > rankB) {
      first = b;
      second = a;
    }

    const key = first <= second ? `${first}\0${second}` : `${second}\0${first}`;
    const cached = phiMemo.get(key);
    if (cached !== undefined) return cached;

    let result: number;
    if (first === second) {
      result = 0.5 * (1 + inbreedingOf(first));
    } else {
      const parentsSecond = parentsMap.get(second) ?? [];
      if (parentsSecond.length === 0) {
        result = 0;
      } else {
        const p1 = parentsSecond[0]!;
        const p2 = parentsSecond[1];
        result = 0.5 * (phi(first, p1) + (p2 ? phi(first, p2) : 0));
      }
    }

    phiMemo.set(key, result);
    return result;
  }

  return { parentsMap, rankOf, topoOrder, phi, inbreedingOf };
}

/**
 * Computes the kinship coefficient phi(a, b) between two individuals.
 * The inbreeding coefficient of a hypothetical or actual child of (a, b) equals phi(a, b).
 */
export function calculateKinship(
  nodeAId: string,
  nodeBId: string,
  nodes: readonly KinshipNode[],
  edges: readonly KinshipEdge[],
): number {
  const graph = createKinshipEvaluator(nodes, edges);
  return graph.phi(nodeAId, nodeBId);
}

export function calculateInbreeding(nodes: PedigreeNode[], edges: PedigreeEdge[]): InbreedingResult[] {
  const filtered = stripPlaceholders(nodes, edges);
  const graph = createKinshipEvaluator(filtered.nodes, filtered.edges, { preStripped: true });
  const byId = new Map(filtered.nodes.map((n) => [n.id, n]));
  const results: InbreedingResult[] = [];

  for (const nodeId of graph.topoOrder) {
    const fSum = graph.inbreedingOf(nodeId);
    if (fSum > 0) {
      const nodeObj = byId.get(nodeId);
      results.push({
        nodeId,
        label: nodeObj?.label || nodeId,
        fValue: fSum,
      });
    }
  }

  return results;
}
