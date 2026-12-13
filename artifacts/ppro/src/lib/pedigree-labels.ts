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
interface LabelNode {
  id: string;
  x: number;
  y: number;
}
interface LabelEdge {
  type: string;
  sourceId: string;
  targetId: string;
}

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
    while (rem >= v) {
      result += s;
      rem -= v;
    }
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

export interface GenerationRailEntry {
  roman: string;
  y: number;
  genIdx: number;
}

export interface GenerationRailFamily {
  id: string;
  minX: number;
  entries: GenerationRailEntry[];
}

function buildConnectedComponents(nodes: LabelNode[], edges: LabelEdge[]): LabelNode[][] {
  const adj = new Map<string, string[]>();
  const nodeMap = new Map<string, LabelNode>();
  for (const n of nodes) {
    adj.set(n.id, []);
    nodeMap.set(n.id, n);
  }
  for (const e of edges) {
    if (adj.has(e.sourceId) && adj.has(e.targetId)) {
      adj.get(e.sourceId)!.push(e.targetId);
      adj.get(e.targetId)!.push(e.sourceId);
    }
  }

  const visited = new Set<string>();
  const components: LabelNode[][] = [];

  for (const n of nodes) {
    if (!visited.has(n.id)) {
      const comp: LabelNode[] = [];
      const queue = [n.id];
      visited.add(n.id);
      let head = 0;
      while (head < queue.length) {
        const curr = queue[head]!;
        head++;
        const currNode = nodeMap.get(curr);
        if (currNode) comp.push(currNode);

        for (const neighbor of adj.get(curr) || []) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
      components.push(comp);
    }
  }

  components.sort((a, b) => {
    const minA = Math.min(...a.map((n) => n.x));
    const minB = Math.min(...b.map((n) => n.x));
    return minA - minB;
  });

  return components;
}

function groupComponentByRenderedYBands(
  comp: LabelNode[],
  renderOffsets?: Map<string, number>,
  tolerance = 60,
): Array<{ y: number; nodes: LabelNode[] }> {
  const getRenderY = (n: LabelNode) => n.y + (renderOffsets?.get(n.id) ?? 0);
  const sortedByY = [...comp].sort((a, b) => getRenderY(a) - getRenderY(b));

  const bandClusters: Array<{ anchorY: number; nodes: LabelNode[] }> = [];
  for (const n of sortedByY) {
    const ry = getRenderY(n);
    const existing = bandClusters.find((b) => Math.abs(b.anchorY - ry) < tolerance);
    if (existing) {
      existing.nodes.push(n);
    } else {
      bandClusters.push({ anchorY: ry, nodes: [n] });
    }
  }

  return bandClusters
    .map((cluster) => {
      const avgY = cluster.nodes.reduce((sum, n) => sum + getRenderY(n), 0) / cluster.nodes.length;
      const sortedNodes = [...cluster.nodes].sort((a, b) => a.x - b.x);
      return { y: avgY, nodes: sortedNodes };
    })
    .sort((a, b) => a.y - b.y);
}

// ── Main export ───────────────────────────────────────────────────────────────
export function computeAutoLabels(
  nodes: LabelNode[],
  edges: LabelEdge[],
  renderOffsets?: Map<string, number>,
): Map<string, string> {
  if (nodes.length === 0) return new Map();

  const components = buildConnectedComponents(nodes, edges);
  const labels = new Map<string, string>();

  // Assign Roman generation + left-to-right index from effective rendered Y bands
  // so auto-labels stay monotonic top-to-bottom even when familyOffsets shift rows.
  for (const comp of components) {
    const bands = groupComponentByRenderedYBands(comp, renderOffsets, 60);
    bands.forEach((band, bandIdx) => {
      const roman = toRoman(bandIdx + 1);
      band.nodes.forEach((node, idx) => labels.set(node.id, `${roman}:${idx + 1}`));
    });
  }

  return labels;
}

/**
 * Computes generation rail Roman-numeral entries aligned to each rendered visual
 * generation row (`node.y + familyOffsets.get(node.id)`), matching `computeAutoLabels`.
 */
export function computeGenerationRailEntries(
  nodes: LabelNode[],
  edges: LabelEdge[],
  renderOffsets?: Map<string, number>,
): GenerationRailFamily[] {
  if (nodes.length === 0) return [];

  const components = buildConnectedComponents(nodes, edges);

  return components.map((comp, famIdx) => {
    const famMinX = Math.min(...comp.map((n) => n.x));
    const bands = groupComponentByRenderedYBands(comp, renderOffsets, 60);

    const entries: GenerationRailEntry[] = bands.map((band, idx) => ({
      roman: toRoman(idx + 1),
      y: band.y,
      genIdx: idx + 1,
    }));

    return {
      id: `fam_${famIdx}`,
      minX: famMinX,
      entries,
    };
  });
}
