// Finds ways to straighten one bent drop line. Every fix is tried on a copy of the chart first, and
// only fixes that really straighten the line without bending another one are returned.

import { buildGenerations, resolveAndRecenter } from "./layout-engine";
import type { EdgeSubset, FamilyGroup, LayoutNode } from "./layout-shared";
import { buildChart, findStraightening, hasDamagedPosition, isBent, spouseToFlipAround } from "./straighten-drops";
import type { Chart } from "./straighten-drops";
import { widenToStraighten } from "./widen-chart";

const VISIBLE_MOVE = 0.5;

export interface LayoutSpacing {
  nodeGap: number;
  genGrid: number;
  twinGapMono: number;
  twinGapDizygotic: number;
  crossingMinimizationSweeps?: number;
}

export interface BentLineFix {
  /** shift: move the children into line. flip: a partner changes side. widen: move people apart. tidy: full layout. */
  kind: "shift" | "flip" | "widen" | "tidy";
  /** New x position of everyone who moves. */
  positions: Map<string, number>;
  flipped: Array<{ partnerId: string; spouseId: string }>;
}

/** The full layout numbers unrelated families separately, so it can place them on top of each other. */
function putsPeopleOnTopOfEachOther(chart: Chart, before: Chart): boolean {
  const tooClose = chart.options.nodeGap / 2;
  return chart.rows.some((row) => {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    return sorted.some((right, i) => {
      const left = sorted[i - 1];
      if (!left || chart.adj.twinsOf.get(right.id)!.includes(left.id)) return false;
      const distanceBefore = Math.abs(before.nodeMap.get(right.id)!.x - before.nodeMap.get(left.id)!.x);
      return right.x - left.x < Math.min(tooClose, distanceBefore);
    });
  });
}

const countBends = (chart: Chart) => chart.families.filter((f) => isBent(f, chart)).length;

export function findBentLineFixes(
  nodes: LayoutNode[],
  edges: EdgeSubset[],
  parentIds: string[],
  spacing: LayoutSpacing,
): BentLineFix[] {
  if (hasDamagedPosition(nodes)) return [];
  const copyChart = (source: LayoutNode[] = nodes) =>
    buildChart(
      source.map((n) => ({ ...n })),
      edges,
      { nodeGap: spacing.nodeGap, genGrid: spacing.genGrid },
    );
  const familyKey = [...parentIds].sort().join();
  const familyIn = (chart: Chart): FamilyGroup | undefined =>
    chart.families.find((f) => f.parentIds.join() === familyKey);

  const original = copyChart();
  const family = familyIn(original);
  if (!family || !isBent(family, original)) return [];
  const bendsBefore = countBends(original);

  const fixes: BentLineFix[] = [];
  const offer = (kind: BentLineFix["kind"], chart: Chart, flipped: BentLineFix["flipped"] = []) => {
    if (isBent(familyIn(chart)!, chart) || countBends(chart) >= bendsBefore) return;
    if (putsPeopleOnTopOfEachOther(chart, original)) return;
    const moved = nodes.filter((n) => Math.abs(chart.nodeMap.get(n.id)!.x - n.x) > VISIBLE_MOVE);
    fixes.push({ kind, positions: new Map(moved.map((n) => [n.id, chart.nodeMap.get(n.id)!.x])), flipped });
  };

  const found = findStraightening(family, original);
  if (found) {
    const chart = copyChart();
    for (const [id, dx] of found.moves) chart.nodeMap.get(id)!.x += dx;
    const flipped = found.flippedIds.map((id) => ({ partnerId: id, spouseId: spouseToFlipAround(id, chart)! }));
    offer(flipped.length > 0 ? "flip" : "shift", chart, flipped);
  }

  // With free space there is no reason to move other people apart.
  if (fixes[0]?.kind !== "shift") {
    const chart = copyChart();
    if (widenToStraighten(familyIn(chart)!, chart)) offer("widen", chart);
  }

  const tidied = resolveAndRecenter(
    nodes,
    edges,
    undefined,
    buildGenerations(nodes, edges),
    undefined,
    undefined,
    spacing.nodeGap,
    spacing.genGrid,
    spacing.twinGapMono,
    spacing.twinGapDizygotic,
    spacing.crossingMinimizationSweeps,
  );
  offer("tidy", copyChart(tidied));
  return fixes;
}
