import { useRef } from "react";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { LegendPanel } from "@/features/pedigree-editor/overlay/LegendPanel";
import { Minimap } from "@/features/pedigree-editor/overlay/Minimap";

export function CanvasOverlayManager({
  showMinimap,
  minimapNodes,
  minimapEdges,
  viewBox,
  vbW,
  vbH,
  mmW,
  mmH,
  zoom,
  nodeCount,
  onMinimapPan,
  onFitToScreen,
  showLegend,
  legendEntries,
  panelOpen,
  sidePanelWidth,
}: {
  showMinimap: boolean;
  minimapNodes: PedigreeNode[];
  minimapEdges: PedigreeEdge[];
  viewBox: { x: number; y: number };
  vbW: number;
  vbH: number;
  mmW: number;
  mmH: number;
  zoom?: number;
  nodeCount: number;
  onMinimapPan: (cx: number, cy: number) => void;
  onFitToScreen?: () => void;
  showLegend: boolean;
  legendEntries: Array<{ key: string; label: string }>;
  panelOpen: boolean;
  sidePanelWidth: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const minimapVisible = showMinimap && nodeCount > 0;

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none">
      {/* Stacked overlay container: legend above minimap on the right side */}
      {(minimapVisible || showLegend) && (
        <div
          className="absolute bottom-4 z-20 flex flex-col-reverse items-end gap-2 pointer-events-auto transition-[right] duration-150"
          style={{ right: panelOpen ? `${sidePanelWidth + 16}px` : "16px" }}
        >
          {minimapVisible && (
            <Minimap
              nodes={minimapNodes}
              edges={minimapEdges}
              viewBox={viewBox}
              vbW={vbW}
              vbH={vbH}
              mmW={mmW}
              mmH={mmH}
              zoom={zoom}
              onPan={onMinimapPan}
              onFitToScreen={onFitToScreen}
            />
          )}
          {showLegend && (
            <LegendPanel
              entries={legendEntries}
              expanded={true}
              onToggle={() => {}}
              className="!relative !bottom-0 !right-0 !left-auto"
            />
          )}
        </div>
      )}
    </div>
  );
}
