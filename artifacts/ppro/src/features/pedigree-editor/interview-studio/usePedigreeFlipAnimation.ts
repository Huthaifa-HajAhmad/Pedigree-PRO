import { useLayoutEffect, useRef } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface UsePedigreeFlipAnimationParams {
  svgRef: React.RefObject<SVGSVGElement | null>;
  nodes: readonly PedigreeNode[];
  familyOffsets: ReadonlyMap<string, number>;
  enabled: boolean;
  isDragging: boolean;
}

/**
 * Triggers 60fps WAAPI FLIP transform glides on existing pedigree nodes whenever
 * interview layout mutations shift their coordinates, respecting `prefers-reduced-motion`.
 */
export function usePedigreeFlipAnimation({
  svgRef,
  nodes,
  familyOffsets,
  enabled,
  isDragging,
}: UsePedigreeFlipAnimationParams): void {
  const prevPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  useLayoutEffect(() => {
    const nextPositions = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      nextPositions.set(n.id, { x: n.x, y: n.y + (familyOffsets.get(n.id) ?? 0) });
    }

    const svgEl = svgRef.current;
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (enabled && !isDragging && !reducedMotion && svgEl && prevPositionsRef.current.size > 0) {
      for (const n of nodes) {
        const prev = prevPositionsRef.current.get(n.id);
        const cur = nextPositions.get(n.id);
        if (!prev || !cur) continue;
        if (Math.abs(prev.x - cur.x) < 0.5 && Math.abs(prev.y - cur.y) < 0.5) continue;

        const groupEl = document.getElementById(`node-shape-${n.id}`) as SVGGElement | null;
        if (groupEl && svgEl.contains(groupEl) && typeof groupEl.animate === "function") {
          groupEl.getAnimations?.().forEach((anim) => anim.cancel());
          groupEl.animate(
            [{ transform: `translate(${prev.x}px, ${prev.y}px)` }, { transform: `translate(${cur.x}px, ${cur.y}px)` }],
            { duration: 190, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
          );
        }
      }
    }

    prevPositionsRef.current = nextPositions;
  }, [svgRef, nodes, familyOffsets, enabled, isDragging]);
}
