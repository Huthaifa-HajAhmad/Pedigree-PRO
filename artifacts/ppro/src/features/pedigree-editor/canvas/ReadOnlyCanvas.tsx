import { useMemo, type ReactElement } from "react";
import {
  ANNOTATION_PAD_X,
  ANNOTATION_PAD_Y,
  annotationBoxSize,
  annotationText,
  getAnnotationBaseOffset,
} from "./AnnotationShape";
import { EdgeLine } from "./EdgeLine";
import { NodeShape } from "./NodeShape";
import { connectorGeometryKey } from "./connector-geometry-cache";
import type { CanvasData, PedigreeAnnotation, PedigreeNode } from "./types";
import { NODE_SIZE } from "./types";
import { useFamilyOffsets } from "./use-family-offsets";
import { useLabelShifts } from "./use-label-shifts";
import { SibshipLayer } from "@/features/pedigree-editor/canvas-body/SibshipLayer";
import { useCanvasConfig, type CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

const NOOP_EVENT = (_e: React.MouseEvent) => {};
const EMPTY_LABELS = new Map<string, string>();
const NO_INVALID_EDGES = new Set<string>();

interface ReadOnlyCanvasProps {
  canvas: CanvasData;
  showGrid?: boolean;
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
}

function computeViewBox(nodes: PedigreeNode[], familyOffsets: Map<string, number>): { x: number; y: number; w: number; h: number } {
  if (nodes.length === 0) return { x: 0, y: 0, w: 800, h: 500 };
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y + (familyOffsets.get(n.id) ?? 0));
  const labelMaxW = Math.max(...nodes.map((n) => (n.label?.length ?? 0) * 7));
  const padX = Math.max(120, labelMaxW + 40);
  const padY = 100;
  const minX = Math.min(...xs) - padX;
  const minY = Math.min(...ys) - padY;
  const maxX = Math.max(...xs) + padX;
  const maxY = Math.max(...ys) + padY;
  const w = Math.max(maxX - minX, 800);
  const h = Math.max(maxY - minY, 500);
  return { x: minX, y: minY, w, h };
}

// The pattern behind the canvas when the grid is on. Its look (dots, crosses or lines) comes from the settings.
function gridPattern(config: CanvasConfig): ReactElement {
  return (
    <pattern id="grid-pattern-readonly" width="40" height="40" patternUnits="userSpaceOnUse">
      {config.gridStyle === "dots" ? (
        <circle cx="0" cy="0" r="1.5" fill="currentColor" opacity={config.gridOpacity ?? 0.10} />
      ) : config.gridStyle === "crosses" ? (
        <path d="M -4 0 L 4 0 M 0 -4 L 0 4" fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={config.gridOpacity ?? 0.10} />
      ) : (
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={config.gridOpacity ?? 0.10} />
      )}
    </pattern>
  );
}

// Extra space under a person's symbol for the label, age and condition lines written below it.
function labelBelowHeightOf(node: PedigreeNode): number {
  let height = 0;
  if (node.label) height = 14;
  if (node.age) height += 11;
  if (node.condition) height += 11;
  return height;
}

// The top-left corner of an annotation's box. A free annotation (no person) is centred on its own x and y.
function annotationOrigin(
  ann: PedigreeAnnotation,
  node: PedigreeNode | null,
  familyOffsets: Map<string, number>,
  stackIndex: number,
  boxW: number,
  boxH: number,
): { bx: number; by: number } {
  if (!node) return { bx: (ann.x ?? 0) - boxW / 2, by: (ann.y ?? 0) - boxH / 2 };
  const offset = getAnnotationBaseOffset(ann.position, boxW, boxH, NODE_SIZE, stackIndex, labelBelowHeightOf(node));
  return {
    bx: node.x + offset.dx + (ann.offsetX ?? 0),
    by: node.y + (familyOffsets.get(node.id) ?? 0) + offset.dy + (ann.offsetY ?? 0),
  };
}

function AnnotationReadOnly({ canvas, familyOffsets }: { canvas: CanvasData; familyOffsets: Map<string, number> }) {
  const cfg = useCanvasConfig();
  const nodeById = useMemo(() => {
    const map = new Map<string, PedigreeNode>();
    for (const n of canvas.nodes) map.set(n.id, n);
    return map;
  }, [canvas.nodes]);

  const stackIndexById = useMemo(() => {
    const map = new Map<string, number>();
    const grouped = new Map<string, string[]>();
    for (const a of canvas.annotations) {
      if (!a.nodeId) continue;
      const key = `${a.nodeId}|${a.position}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(a.id);
    }
    for (const ids of grouped.values()) {
      ids.forEach((id, idx) => map.set(id, idx));
    }
    return map;
  }, [canvas.annotations]);

  return (
    <g>
      {canvas.annotations.map((ann) => {
        if (ann.hidden) return null;
        const isFree = !ann.nodeId;
        const node = isFree ? null : (nodeById.get(ann.nodeId) ?? null);
        if (!isFree && !node) return null;

        const { boxW, boxH } = annotationBoxSize(ann);
        const { bx, by } = annotationOrigin(ann, node, familyOffsets, stackIndexById.get(ann.id) ?? 0, boxW, boxH);
        const { text, style } = annotationText(ann, cfg.config);

        return (
          <g key={ann.id}>
            <rect x={bx} y={by} width={boxW} height={boxH} rx={3} fill="transparent" stroke="none" />
            <text x={bx + ANNOTATION_PAD_X} y={by + ANNOTATION_PAD_Y + ann.fontSize * 0.78} fontSize={ann.fontSize} fill={ann.color} style={style}>
              {text}
            </text>
          </g>
        );
      })}
    </g>
  );
}

// Couples and sibships drawn as lines. Parent-child links are drawn by the sibship layer instead.
function connectorLayer(canvas: CanvasData, familyOffsets: Map<string, number>, showAutoLabels: boolean, autoLabels: Map<string, string>): ReactElement {
  return (
    <g>
      {canvas.edges.filter((e) => e.type !== "parent-child").map((edge) => (
        <EdgeLine key={edge.id} edge={edge} nodes={canvas.nodes} invalid={false} annotations={canvas.annotations} renderOffsets={familyOffsets} edges={canvas.edges} showAutoLabels={showAutoLabels} autoLabels={autoLabels}
          geometryKey={connectorGeometryKey(canvas.nodes, familyOffsets, [edge.sourceId, edge.targetId], canvas.edges)} />
      ))}
    </g>
  );
}

function symbolLayer(
  canvas: CanvasData,
  familyOffsets: Map<string, number>,
  labelShifts: Map<string, number>,
  nodeIdsWithEdges: Set<string>,
  showAutoLabels: boolean,
  autoLabels: Map<string, string>,
): ReactElement {
  return (
    <g>
      {canvas.nodes.map((node) => (
        <NodeShape
          key={node.id}
          node={node}
          selected={false}
          isLinkSource={false}
          invalid={false}
          autoLabel={showAutoLabels ? autoLabels.get(node.id) : undefined}
          hasEdges={nodeIdsWithEdges.has(node.id)}
          renderOffsetY={familyOffsets.get(node.id) ?? 0}
          labelDx={labelShifts.get(node.id) ?? 0}
          onClick={NOOP_EVENT}
          onDragStart={NOOP_EVENT}
          onContextMenu={NOOP_EVENT}
          onDoubleClick={NOOP_EVENT}
        />
      ))}
    </g>
  );
}

export function ReadOnlyCanvas({ canvas, showGrid = false, showAutoLabels = false, autoLabels = EMPTY_LABELS }: ReadOnlyCanvasProps) {
  const { config } = useCanvasConfig();
  const nodeIdsWithEdges = useMemo(() => {
    const ids = new Set<string>();
    for (const e of canvas.edges) { ids.add(e.sourceId); ids.add(e.targetId); }
    return ids;
  }, [canvas.edges]);

  const familyOffsets = useFamilyOffsets(canvas, config, showAutoLabels, autoLabels);
  const labelShifts = useLabelShifts(canvas, familyOffsets, showAutoLabels, autoLabels);
  const { x, y, w, h } = computeViewBox(canvas.nodes, familyOffsets);

  return (
    <div className="flex-1 overflow-hidden relative canvas-spared flex items-center justify-center p-4">
      <div
        className="relative bg-white shadow-md border border-border/75 rounded-lg overflow-hidden flex-shrink-0 theme-light-canvas"
        style={{ aspectRatio: `${w} / ${h}`, width: "100%", height: "100%", maxWidth: "100%", maxHeight: "100%", margin: "auto" }}
      >
        <svg className="w-full h-full" viewBox={`${x} ${y} ${w} ${h}`}>
          <defs>{gridPattern(config)}</defs>
          <rect x={x} y={y} width={w} height={h} fill="white" />
          {showGrid && (
            <rect x={x} y={y} width={w} height={h} fill="url(#grid-pattern-readonly)" pointerEvents="none" />
          )}
          {connectorLayer(canvas, familyOffsets, showAutoLabels, autoLabels)}

          <SibshipLayer edges={canvas.edges} nodes={canvas.nodes} invalidEdgeIds={NO_INVALID_EDGES} annotations={canvas.annotations} showAutoLabels={showAutoLabels} autoLabels={autoLabels} familyOffsets={familyOffsets} />

          {symbolLayer(canvas, familyOffsets, labelShifts, nodeIdsWithEdges, showAutoLabels, autoLabels)}

          <AnnotationReadOnly canvas={canvas} familyOffsets={familyOffsets} />
        </svg>
      </div>
    </div>
  );
}
