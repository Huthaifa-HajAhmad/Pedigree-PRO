import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE, NODE_GAP, GEN_GRID } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { buildGenerations } from "@/lib/layout-generations";
import { resolveAndRecenterChecked } from "@/lib/layout-engine";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { EPSILON } from "@/lib/layout-shared";
import { liftMovableToTop } from "@/lib/layout-top-edge";

type SavedConfig = NonNullable<NonNullable<CanvasData["settings"]>["config"]>;

// The canvas's own value wins, then the app-wide value, then the built-in one.
function pickSetting(local: number | undefined, base: number | undefined, fallback: number): number {
  return local ?? base ?? fallback;
}

// Font sizes above 12 widen the spacing by 5% per point.
function editFontScale(local: SavedConfig | undefined, base: CanvasConfig): number {
  const annFs = pickSetting(local?.annFontSize, base.annFontSize, 12);
  const genoFs = pickSetting(local?.genotypeFontSize, base.genotypeFontSize, 12);
  return 1.0 + Math.max(0, Math.max(annFs, genoFs) - 12) * 0.05;
}

/**
 * Layout settings for one edit. A canvas can carry its own config, which
 * overrides the app-wide config. Font sizes above 12 widen the spacing.
 */
export function resolveEditLayoutConfig(canvas: CanvasData, base: CanvasConfig) {
  const local = canvas.settings?.config;
  const fontScale = editFontScale(local, base);
  return {
    nodeGap: pickSetting(local?.nodeGap, base.nodeGap, NODE_GAP) * fontScale,
    genGrid: pickSetting(local?.genGrid, base.genGrid, GEN_GRID),
    twinGapMono: pickSetting(local?.twinGapMono, base.twinGapMono, NODE_SIZE * 0.55) * fontScale,
    twinGapDizygotic: pickSetting(local?.twinGapDizygotic, base.twinGapDizygotic, NODE_SIZE * 0.8) * fontScale,
    coupleSpacing: local?.coupleSpacing ?? base.coupleSpacing,
    documentBounds: local?.documentBounds ?? base.documentBounds,
  };
}

export type EditLayoutConfig = ReturnType<typeof resolveEditLayoutConfig>;

/** Re-lays out the whole canvas after an edit. Returns the new nodes or the reason it failed. */
export function layoutAfterEdit(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  excludeIds: Set<string> | undefined,
  cfg: EditLayoutConfig,
  crossingSweeps: number | undefined,
): { ok: true; nodes: PedigreeNode[] } | LayoutConflict {
  const genIndexOf = buildGenerations(nodes, edges);
  return resolveAndRecenterChecked(
    nodes, edges, excludeIds, genIndexOf, undefined, undefined,
    cfg.nodeGap, cfg.genGrid, cfg.twinGapMono, cfg.twinGapDizygotic,
    crossingSweeps, cfg.coupleSpacing, cfg.documentBounds,
  );
}

/** Moves unpinned people above the top edge down onto it. Fails if a pinned person is above it. */
export function liftUnpinnedToTop(
  nodes: PedigreeNode[],
  genGrid: number,
): { ok: true; nodes: PedigreeNode[] } | LayoutConflict {
  const lifted = liftMovableToTop(nodes, node => !!node.pinned, genGrid);
  const stuck = lifted.filter(node => node.pinned && node.y < genGrid - EPSILON).map(node => node.id);
  if (stuck.length > 0) return { ok: false, reason: "pinned_conflict", nodeIds: stuck };
  return { ok: true, nodes: lifted };
}

/** Fails when a pinned person sits at or to the right of `x`, because a new person would have to push past it. */
export function pinnedConflictAtX(nodes: PedigreeNode[], x: number): LayoutConflict | null {
  const nodeIds = nodes.filter(node => node.pinned && node.x >= x - 0.05).map(node => node.id);
  return nodeIds.length > 0 ? { ok: false, reason: "pinned_conflict", nodeIds } : null;
}

/**
 * Finds the first x where a pair of new people (two spaces wide) fits in a row
 * without touching any person already in it.
 */
export function firstOpenPairX(rowNodes: Array<{ x: number }>, startX: number, gap: number): number {
  let testX = startX;
  let collision = true;
  while (collision) {
    collision = false;
    for (const n of rowNodes) {
      if (Math.abs(n.x - testX) < gap - 0.05 || Math.abs(n.x - (testX + gap)) < gap - 0.05) {
        collision = true;
        testX += gap;
        break;
      }
    }
  }
  return testX;
}
