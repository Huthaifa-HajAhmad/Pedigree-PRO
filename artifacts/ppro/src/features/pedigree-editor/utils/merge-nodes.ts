import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter, ROW_TOLERANCE } from "@/lib/layout-engine";
import { buildMergedCanvas } from "./merge-metadata";
import { validateNodeMerge } from "./merge-validation";

function didGenerationsShift(
  prevCanvas: CanvasData,
  nextCanvas: CanvasData,
  nextGenOf: ReadonlyMap<string, number>,
): boolean {
  const prevGenOf = buildGenerations(prevCanvas.nodes, prevCanvas.edges);
  const rowYByGen = new Map<number, number>();
  for (const node of nextCanvas.nodes) {
    const gen = nextGenOf.get(node.id);
    if (gen === undefined) continue;
    if (prevGenOf.get(node.id) !== gen) return true;
    const prevY = rowYByGen.get(gen);
    if (prevY !== undefined && Math.abs(prevY - node.y) > ROW_TOLERANCE) return true;
    rowYByGen.set(gen, node.y);
  }
  const byId = new Map(nextCanvas.nodes.map((n) => [n.id, n]));
  return nextCanvas.edges.some((e) => {
    if (e.type !== "parent-child") return false;
    const parent = byId.get(e.sourceId);
    const child = byId.get(e.targetId);
    return Boolean(parent && child && child.y <= parent.y + ROW_TOLERANCE);
  });
}

/**
 * Atomically merges `duplicateId` into `targetId`, rewriting edges and annotations,
 * combining metadata, deduplicating edges, and re-running layout.
 */
export function mergeNodes(canvas: CanvasData, duplicateId: string, targetId: string): CanvasData {
  if (!validateNodeMerge(canvas, duplicateId, targetId).valid) return canvas;

  const merged = buildMergedCanvas(canvas, duplicateId, targetId);
  const promoted = promoteNodeAndPathToProband(merged, targetId);
  const nextGenOf = buildGenerations(promoted.nodes, promoted.edges);

  if (didGenerationsShift(canvas, promoted, nextGenOf)) {
    return { ...promoted, nodes: computeAutoLayout(promoted.nodes, promoted.edges, true) };
  }

  const pinnedIds = new Set(promoted.nodes.filter((n) => n.pinned).map((n) => n.id));
  const resolved = resolveAndRecenter(
    promoted.nodes,
    promoted.edges,
    pinnedIds.size > 0 ? pinnedIds : undefined,
    nextGenOf,
    undefined,
    undefined,
    NODE_GAP,
    GEN_GRID,
  );
  return { ...promoted, nodes: resolved };
}
