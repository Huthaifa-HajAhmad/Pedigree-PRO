import { useCallback, useEffect, useMemo, useState } from "react";
import { GEN_GRID, NODE_GAP, NODE_SIZE, type CanvasData } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig, type CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { findBentLineFixes, type BentLineFix, type LayoutSpacing } from "@/lib/bent-line-fixes";

export interface BentLineTarget {
  parentIds: string[];
  childIds: string[];
  x: number;
  y: number;
}

/** The same spacing as the Layout command, which adds room when the text on the chart is large. */
function layoutSpacing(config: CanvasConfig): LayoutSpacing {
  const largestText = Math.max(config.annFontSize ?? 12, config.genotypeFontSize ?? 12);
  const scale = 1 + Math.max(0, largestText - 12) * 0.05;
  return {
    nodeGap: (config.nodeGap ?? NODE_GAP) * scale,
    genGrid: config.genGrid ?? GEN_GRID,
    twinGapMono: (config.twinGapMono ?? NODE_SIZE * 0.55) * scale,
    twinGapDizygotic: (config.twinGapDizygotic ?? NODE_SIZE * 0.8) * scale,
    crossingMinimizationSweeps: config.crossingMinimizationSweeps,
  };
}

export function useBentLineFixes(
  canvas: CanvasData,
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void,
  isPreviewMode: boolean,
) {
  const { config } = useCanvasConfig();
  const [target, setTarget] = useState<BentLineTarget | null>(null);

  // The fixes belong to one exact chart. Close them after an undo, another edit or a change of tab.
  useEffect(() => setTarget(null), [canvas, isPreviewMode]);

  const fixes = useMemo(
    () =>
      target
        ? findBentLineFixes(
            canvas.nodes,
            canvas.edges,
            target.parentIds,
            layoutSpacing({ ...config, ...canvas.settings?.config }),
          )
        : [],
    [target, canvas, config],
  );

  const close = useCallback(() => setTarget(null), []);
  const apply = useCallback(
    (fix: BentLineFix) => {
      updateCanvas((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => {
          const x = fix.positions.get(n.id);
          return x === undefined ? n : { ...n, x };
        }),
      }));
      setTarget(null);
    },
    [updateCanvas],
  );

  return { target, fixes, open: setTarget, close, apply };
}
