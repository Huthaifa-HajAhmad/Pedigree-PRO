import { useCallback, type Dispatch, type RefObject } from "react";
import { GEN_GRID, NODE_GAP, NODE_SIZE, type CanvasData, type PedigreeNode } from "../canvas/types";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction, PedigreeEditorContextValue, PedigreeEditorState } from "../context/types";
import { computeAutoLayoutChecked } from "@/lib/auto-layout";
import { resolveAndRecenterChecked } from "@/lib/layout-engine";
import { buildGenerations } from "@/lib/layout-generations";

function fitArrangedNodes(nodes: PedigreeNode[], width: number, height: number) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const { x, y } of nodes) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const zoom = Math.max(0.7, Math.min(4, Math.max(
    (maxX - minX + 80) / (width * 0.88),
    (maxY - minY + 80) / (height * 0.88),
  )));
  return { x: (minX + maxX + 40 - width * zoom) / 2, y: (minY + maxY + 40 - height * zoom) / 2, zoom };
}

/** A manual arrange zooms to fit the people, unless the caller skips it or the setting is off. */
function shouldFitAfterLayout(isManual: boolean, skipFit: boolean, config: CanvasConfig): boolean {
  return isManual && !skipFit && config.autoFitLayout !== false;
}

/**
 * Works out new positions. With `preservePositions` or a partial selection, people
 * keep their spot where possible and only the selection is re-placed. Otherwise the
 * whole pedigree gets a fresh auto-layout.
 */
function layoutNodes(
  canvas: CanvasData,
  selectedIds: ReadonlySet<string>,
  preservePositions: boolean,
  selectedOnly: boolean,
  config: CanvasConfig,
) {
  if (!(preservePositions || selectedOnly)) {
    // Both runtimes pan and zoom the same SVG. The viewport size only controls fitting.
    return computeAutoLayoutChecked(canvas.nodes, canvas.edges, false, config, undefined, config.documentBounds);
  }
  const fixed = selectedOnly ? new Set(canvas.nodes.filter(node => !selectedIds.has(node.id)).map(node => node.id)) : undefined;
  const fontScale = 1 + Math.max(0, Math.max(config.annFontSize, config.genotypeFontSize) - 12) * 0.05;
  return resolveAndRecenterChecked(
    canvas.nodes, canvas.edges, fixed, buildGenerations(canvas.nodes, canvas.edges), undefined, undefined,
    (config.nodeGap ?? NODE_GAP) * fontScale, config.genGrid ?? GEN_GRID,
    (config.twinGapMono ?? NODE_SIZE * 0.55) * fontScale,
    (config.twinGapDizygotic ?? NODE_SIZE * 0.8) * fontScale,
    config.crossingMinimizationSweeps,
    config.coupleSpacing,
    config.documentBounds,
  );
}

export function useArrangePedigree(
  stateRef: RefObject<PedigreeEditorState>,
  configRef: RefObject<CanvasConfig>,
  dispatch: Dispatch<PedigreeEditorAction>,
  width: number,
  height: number,
): PedigreeEditorContextValue["ops"]["runAutoLayout"] {
  return useCallback((preservePositions, isManual = false, selectedOnly = false, skipFit = false, spacingOverrides) => {
    const { canvas, selectedIds } = stateRef.current;
    if (canvas.nodes.length === 0 || (selectedOnly && selectedIds.size === 0)) return;

    const config = { ...configRef.current, ...canvas.settings?.config, ...spacingOverrides };
    const layout = layoutNodes(canvas, selectedIds, preservePositions, selectedOnly, config);

    if (!layout.ok) {
      dispatch({ type: "UPDATE_CANVAS", updater: () => layout });
      return;
    }
    dispatch({ type: "UPDATE_CANVAS", updater: previous => ({ ...previous, nodes: layout.nodes }) });
    if (shouldFitAfterLayout(isManual, skipFit, config)) {
      dispatch({ type: "SET_STATE", patch: { viewBox: fitArrangedNodes(layout.nodes, width, height) } });
    }
  }, [stateRef, configRef, dispatch, width, height]);
}
