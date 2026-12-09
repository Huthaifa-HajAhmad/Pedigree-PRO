// ─── Pedigree auto-labeling ───────────────────────────────────────────────────
//
// Assigns standard clinical pedigree identifiers: generation (Roman numeral)
// and individual position within that generation (left-to-right integer).
// e.g.  I-1, I-2, II-1, II-2, II-3 …
//
// Algorithm
//   1. Build parent→children and child→parents maps from parent-child edges.
//   2. BFS from root nodes (no known parents), taking the DEEPEST generation
//      when a node is reachable via multiple paths (consanguinity-safe).
//   3. Disconnected nodes (no edges) or nodes in disconnected sub-graphs are
//      grouped by y-coordinate band (±40 px) and appended as further generations.
//   4. Normalise generation indices to 0, 1, 2 … (contiguous).
//   5. Within each generation sort nodes left-to-right by x, then assign 1, 2, 3 …
//
// The function never mutates the input; it returns a new Map<nodeId, label>.

// Minimal node/edge shape — keeps this module free of canvas-page imports.
interface LabelNode { id: string; x: number; y: number; }
interface LabelEdge { type: string; sourceId: string; targetId: string; }

// ── Roman-numeral converter ───────────────────────────────────────────────────
export function toRoman(n: number): string {
  if (n <= 0 || !Number.isFinite(n)) return String(n);
  const vals = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const syms = ["M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"];
  let result = "";
  let rem = n;
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    const s = syms[i];
    if (v === undefined || s === undefined) break;
    while (rem >= v) { result += s; rem -= v; }
  }
  return result;
}

export function romanToInt(s: string): number {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const curr = map[s[i]!] ?? 0;
    const next = map[s[i + 1]!] ?? 0;
    if (curr < next) total -= curr;
    else total += curr;
  }
  return total;
}

// People closer than this in y share a generation row.
const GENERATION_TOLERANCE = 60;

// Adjacency list of the graph. Edge types and direction are ignored, so the graph is undirected.
function adjacencyOf(nodes: LabelNode[], edges: LabelEdge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (adj.has(e.sourceId) && adj.has(e.targetId)) {
      adj.get(e.sourceId)!.push(e.targetId);
      adj.get(e.targetId)!.push(e.sourceId);
    }
  }
  return adj;
}

// Collects everyone reachable from one person, breadth first, and marks them as visited.
function collectFamily(startId: string, nodes: LabelNode[], adj: Map<string, string[]>, visited: Set<string>): LabelNode[] {
  const family: LabelNode[] = [];
  const queue = [startId];
  visited.add(startId);
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head]!;
    head++;
    const currNode = nodes.find(node => node.id === curr);
    if (currNode) family.push(currNode);
    for (const neighbor of adj.get(curr) || []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return family;
}

// Splits the people into connected families.
function familiesOf(nodes: LabelNode[], edges: LabelEdge[]): LabelNode[][] {
  const adj = adjacencyOf(nodes, edges);
  const visited = new Set<string>();
  const families: LabelNode[][] = [];
  for (const n of nodes) {
    if (!visited.has(n.id)) families.push(collectFamily(n.id, nodes, adj, visited));
  }
  return families;
}

// The y-positions of the generation rows in one family, top to bottom.
function generationRows(family: LabelNode[]): number[] {
  const rows: number[] = [];
  for (const n of [...family].sort((a, b) => a.y - b.y)) {
    if (!rows.some(y => Math.abs(y - n.y) < GENERATION_TOLERANCE)) rows.push(n.y);
  }
  return rows.sort((a, b) => a - b);
}

// Labels one family: its generation row sets the Roman numeral, and the x-order within the row sets the number.
function labelFamily(family: LabelNode[], labels: Map<string, string>): void {
  const rows = generationRows(family);
  const groups = new Map<number, LabelNode[]>();
  for (const node of family) {
    const normGen = rows.findIndex(y => Math.abs(y - node.y) < GENERATION_TOLERANCE);
    const genKey = normGen < 0 ? 0 : normGen;
    const group = groups.get(genKey) ?? [];
    group.push(node);
    groups.set(genKey, group);
  }
  for (const [normGen, group] of groups) {
    group.sort((a, b) => a.x - b.x);
    const roman = toRoman(normGen + 1);
    group.forEach((node, idx) => labels.set(node.id, `${roman}:${idx + 1}`));
  }
}

// ── Main export ───────────────────────────────────────────────────────────────
export function computeAutoLabels(
  nodes: LabelNode[],
  edges: LabelEdge[],
): Map<string, string> {
  const labels = new Map<string, string>();
  if (nodes.length === 0) return labels;

  // Families are ordered by their leftmost person's x-coordinate.
  const families = familiesOf(nodes, edges);
  families.sort((a, b) => Math.min(...a.map(n => n.x)) - Math.min(...b.map(n => n.x)));
  for (const family of families) labelFamily(family, labels);
  return labels;
}
