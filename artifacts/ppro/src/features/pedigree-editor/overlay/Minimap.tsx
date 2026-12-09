import { useMemo } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { MinimapNode } from "./minimap/MinimapNode";
import { MinimapViewportRect } from "./minimap/MinimapViewportRect";
import { computeMinimapEdges } from "./minimap/minimap-edges";
import { minimapBounds, viewportRect } from "./minimap/minimap-geometry";
import { useMinimapDrag } from "./minimap/use-minimap-drag";

export function Minimap({
  nodes, edges, viewBox, vbW, vbH, mmW, mmH, onPan, shifted = false, containerClassName = "",
}: {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  viewBox: { x: number; y: number };
  vbW: number;
  vbH: number;
  mmW: number;
  mmH: number;
  onPan: (cx: number, cy: number) => void;
  shifted?: boolean;
  containerClassName?: string;
}) {
  const { minX, minY, W, H } = minimapBounds(nodes);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const rect = viewportRect(nodes, viewBox, vbW, vbH);
  const drag = useMinimapDrag({
    viewBox, worldWidth: W, mmW, vbW, vbH, onPan,
  });
  const edgeElements = useMemo(() => computeMinimapEdges(edges, nodeById), [edges, nodeById]);

  return (
    <div
      className={`absolute bottom-4 rounded-lg border border-border/50 overflow-hidden select-none bg-popover/95 backdrop-blur-sm shadow-lg ${shifted ? "right-[336px] z-40" : "right-4 z-20"} ${containerClassName}`}
      style={{ width: mmW, height: mmH }}
      title="Click to pan, drag viewport to scroll"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const cx = minX + ((e.clientX - rect.left) / mmW) * W;
        const cy = minY + ((e.clientY - rect.top) / mmH) * H;
        onPan(cx, cy);
      }}
    >
      <svg width={mmW} height={mmH} viewBox={`${minX} ${minY} ${W} ${H}`} className="overflow-hidden w-full h-full">
        {edgeElements}
        {nodes.map((n) => (
          <MinimapNode key={n.id} node={n} />
        ))}
        <MinimapViewportRect rect={rect} drag={drag} />
      </svg>
    </div>
  );
}
