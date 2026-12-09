import { AlignGuidesLayer } from "./AlignGuidesLayer";
import { AnnotationLayer } from "./AnnotationLayer";
import { CanvasDefs } from "./CanvasDefs";
import { DevModeOverlay } from "./DevModeOverlay";
import { GenerationRailLayer } from "./GenerationRailLayer";
import { NodesLayer } from "./NodesLayer";
import { SibshipLayer } from "./SibshipLayer";
import type { useAnnotationPointer } from "./use-annotation-pointer";
import type { useCanvasTouchHandlers } from "./use-canvas-touch-handlers";
import type { useGenerationRailDrag } from "./use-generation-rail-drag";
import type { PreviewDiff } from "./use-preview-diff";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { connectorGeometryKey } from "@/features/pedigree-editor/canvas/connector-geometry-cache";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import type { useFamilyOffsets } from "@/features/pedigree-editor/canvas/use-family-offsets";
import type { useLabelShifts } from "@/features/pedigree-editor/canvas/use-label-shifts";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

const EMPTY_SET: Set<string> = new Set();

/** The edges between people, drawn under the nodes. */
function CanvasEdges({ familyOffsets }: { familyOffsets: ReturnType<typeof useFamilyOffsets> }) {
  const { state, memo } = usePedigreeEditor();
  const { canvas, showAutoLabels, showValidation } = state;
  const { autoLabels, validation } = memo;
  return (
    <>
      <g>
        {canvas.edges.filter((e) => e.type !== "parent-child").map((edge) => (
          <EdgeLine key={edge.id} edge={edge} nodes={canvas.nodes}
            invalid={showValidation && validation.invalidEdgeIds.has(edge.id)}
            renderOffsets={familyOffsets}
            geometryKey={connectorGeometryKey(canvas.nodes, familyOffsets, [edge.sourceId, edge.targetId], canvas.edges)}
            annotations={canvas.annotations}
            edges={canvas.edges}
            showAutoLabels={showAutoLabels}
            autoLabels={autoLabels}
          />
        ))}
      </g>
      <SibshipLayer edges={canvas.edges} nodes={canvas.nodes} invalidEdgeIds={showValidation ? validation.invalidEdgeIds : EMPTY_SET} annotations={canvas.annotations} showAutoLabels={showAutoLabels} autoLabels={autoLabels} familyOffsets={familyOffsets} />
    </>
  );
}

/** A ring around every search hit. The current hit gets a solid, thicker ring. */
function SearchHighlights() {
  const { state, memo } = usePedigreeEditor();
  const { canvas, searchMatchIndex } = state;
  const { searchMatches } = memo;
  if (searchMatches.length === 0) return null;
  return (
    <g>
      {canvas.nodes.filter((n) => searchMatches.includes(n.id)).map((n) => {
        const isActive = searchMatches[Math.min(searchMatchIndex, searchMatches.length - 1)] === n.id;
        return (
          <circle key={`search-${n.id}`} cx={n.x} cy={n.y} r={NODE_SIZE / 2 + 11}
            fill="none" stroke={"hsl(var(--primary))"} strokeWidth={isActive ? 2.5 : 1.5}
            strokeDasharray={isActive ? undefined : "5 4"} opacity={isActive ? 1 : 0.45}
          />
        );
      })}
    </g>
  );
}

/** The plain background and, when it is on, the grid pattern over it. */
function CanvasBackground() {
  const { state, memo } = usePedigreeEditor();
  const { viewBox, showGrid } = state;
  const { vbW, vbH } = memo;
  return (
    <>
      <rect x={viewBox.x} y={viewBox.y} width={vbW} height={vbH} fill="transparent" data-canvas-background="true" />
      {showGrid && (
        <rect x={viewBox.x} y={viewBox.y} width={vbW} height={vbH} fill="url(#grid-pattern)" pointerEvents="none" data-grid-rect="true" />
      )}
    </>
  );
}

/** The hint shown on an empty canvas. */
function EmptyCanvasHint() {
  const { state, memo } = usePedigreeEditor();
  const { canvas, viewBox } = state;
  const { vbW, vbH } = memo;
  if (canvas.nodes.length !== 0) return null;
  return (
    <text x={viewBox.x + vbW / 2} y={viewBox.y + vbH / 2} textAnchor="middle"
      fill="rgba(255,255,255,0.12)" fontSize={13}
      style={{ fontFamily: "JetBrains Mono, monospace" }}>
      Use toolbar to add nodes · M F U P keys for quick-add
    </text>
  );
}

/** The notes, and the developer overlay when it is on. */
function NotesLayer({ familyOffsets, annotationHandlers }: {
  familyOffsets: ReturnType<typeof useFamilyOffsets>;
  annotationHandlers: ReturnType<typeof useAnnotationPointer>;
}) {
  const { state, memo, dispatch } = usePedigreeEditor();
  const { canvas, viewBox, showAutoLabels, selectedAnnotationId } = state;
  const { vbW, autoLabels, visibleGenRows } = memo;
  const { config } = useCanvasConfig();
  const { handleAnnotationClick, handleAnnotationDragStart } = annotationHandlers;
  return (
    <>
      <AnnotationLayer
        annotations={canvas.annotations}
        nodes={canvas.nodes}
        selectedAnnotationId={selectedAnnotationId}
        onAnnotationClick={handleAnnotationClick}
        onAnnotationDragStart={handleAnnotationDragStart}
        onAnnotationDoubleClick={(annId) => dispatch({ type: "SET_STATE", patch: { editAnnotationId: annId } })}
        autoLabels={autoLabels}
        showAutoLabels={showAutoLabels}
        familyYOffsetMap={familyOffsets}
      />
      {config.devMode && (
        <DevModeOverlay
          visibleGenRows={visibleGenRows}
          viewBox={viewBox}
          vbW={vbW}
          nodes={canvas.nodes}
          nodeGap={config.nodeGap}
        />
      )}
    </>
  );
}

interface CanvasSvgProps {
  familyOffsets: ReturnType<typeof useFamilyOffsets>;
  labelShifts: ReturnType<typeof useLabelShifts>;
  nodeIdsWithEdges: Set<string>;
  diffs: PreviewDiff;
  railHandlers: ReturnType<typeof useGenerationRailDrag>;
  touchHandlers: ReturnType<typeof useCanvasTouchHandlers>;
  annotationHandlers: ReturnType<typeof useAnnotationPointer>;
}

/** The SVG drawing surface: background, grid, guides, edges, people and notes. */
export function CanvasSvg({ familyOffsets, labelShifts, nodeIdsWithEdges, diffs, railHandlers, touchHandlers, annotationHandlers }: CanvasSvgProps) {
  const { state, ops, memo, refs } = usePedigreeEditor();
  const { viewBox, panning, spaceHeld, lassoVisible } = state;
  const { vbW, vbH } = memo;
  const config = useCanvasConfig().config;

  return (
    <svg
      ref={refs.svgRef}
      data-canvas-svg="true"
      data-pedigree-canvas
      className="w-full h-full"
      viewBox={`${viewBox.x} ${viewBox.y} ${vbW} ${vbH}`}
      onMouseMove={ops.handleMouseMove} onMouseUp={ops.handleMouseUp}
      onMouseDown={ops.handleSVGMouseDown}
      onDoubleClick={annotationHandlers.handleSVGDoubleClick}
      onPointerDown={touchHandlers.onPointerDown} onPointerMove={touchHandlers.onPointerMove} onPointerUp={touchHandlers.onPointerUp}
      style={{ touchAction: "none", cursor: panning ? "grabbing" : spaceHeld ? "grab" : lassoVisible ? "crosshair" : "default" }}
    >
      <CanvasDefs config={config} />
      <CanvasBackground />
      <GenerationRailLayer railHandlers={railHandlers} />
      <AlignGuidesLayer />

      <rect ref={refs.lassoRectRef}
        data-lasso="true"
        fill="hsl(var(--primary) / 0.08)" stroke={"hsl(var(--primary))"} strokeWidth={1.5}
        strokeDasharray="8 4" style={{ display: lassoVisible ? "" : "none", pointerEvents: "none" }}
      />

      <SearchHighlights />
      <CanvasEdges familyOffsets={familyOffsets} />
      <NodesLayer familyOffsets={familyOffsets} labelShifts={labelShifts} nodeIdsWithEdges={nodeIdsWithEdges} diffs={diffs} />
      <NotesLayer familyOffsets={familyOffsets} annotationHandlers={annotationHandlers} />
      <EmptyCanvasHint />
    </svg>
  );
}
