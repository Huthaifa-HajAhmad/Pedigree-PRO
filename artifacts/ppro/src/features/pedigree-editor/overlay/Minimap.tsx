import { Maximize2 } from "lucide-react";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const SHAPE_R = 8;
const WORLD_PADDING = 80;
const MIN_CONTENT_W = 200;
const MIN_CONTENT_H = 140;
const DRAG_THRESHOLD_PX = 2;

export interface MinimapProjection {
  mapMinX: number;
  mapMinY: number;
  mapW: number;
  mapH: number;
  scale: number;
}

export function computeMinimapProjection(nodes: PedigreeNode[], mmW: number, mmH: number): MinimapProjection {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 1400;
    minY = 0;
    maxY = 900;
  } else {
    minX -= WORLD_PADDING;
    maxX += WORLD_PADDING;
    minY -= WORLD_PADDING;
    maxY += WORLD_PADDING;
  }

  const contentW = Math.max(maxX - minX, MIN_CONTENT_W);
  const contentH = Math.max(maxY - minY, MIN_CONTENT_H);
  const safeMmW = Math.max(mmW, 1);
  const safeMmH = Math.max(mmH, 1);
  const scale = Math.max(contentW / safeMmW, contentH / safeMmH);
  const mapW = safeMmW * scale;
  const mapH = safeMmH * scale;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    mapMinX: centerX - mapW / 2,
    mapMinY: centerY - mapH / 2,
    mapW,
    mapH,
    scale,
  };
}

const MinimapNode = memo(function MinimapNode({ node }: { node: PedigreeNode }) {
  const fill = node.affected
    ? "hsl(var(--foreground))"
    : node.carrier
      ? "hsl(var(--primary) / 0.16)"
      : "hsl(var(--card))";
  const stroke = node.affected ? "hsl(var(--foreground))" : "hsl(var(--foreground) / 0.55)";
  const sw = 1.25;

  let shape: React.ReactNode;
  switch (node.type) {
    case "male":
      shape = (
        <rect
          x={node.x - SHAPE_R}
          y={node.y - SHAPE_R}
          width={SHAPE_R * 2}
          height={SHAPE_R * 2}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
          rx={1.5}
        />
      );
      break;
    case "female":
      shape = (
        <circle
          cx={node.x}
          cy={node.y}
          r={SHAPE_R}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />
      );
      break;
    case "sab":
      shape = (
        <polygon
          points={`${node.x},${node.y - SHAPE_R} ${node.x + SHAPE_R},${node.y + SHAPE_R} ${node.x - SHAPE_R},${node.y + SHAPE_R}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />
      );
      break;
    case "pregnancy":
    case "unknown":
      shape = (
        <polygon
          points={`${node.x},${node.y - SHAPE_R} ${node.x + SHAPE_R},${node.y} ${node.x},${node.y + SHAPE_R} ${node.x - SHAPE_R},${node.y}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />
      );
      break;
  }

  return (
    <g>
      {shape}
      {node.carrier && !node.affected && <circle cx={node.x} cy={node.y} r={3} fill="hsl(var(--primary))" />}
      {node.deceased && (
        <line
          x1={node.x - SHAPE_R}
          y1={node.y - SHAPE_R}
          x2={node.x + SHAPE_R}
          y2={node.y + SHAPE_R}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {node.proband && (
        <polygon
          points={`${node.x + SHAPE_R + 3},${node.y} ${node.x + SHAPE_R + 9},${node.y - 4} ${node.x + SHAPE_R + 9},${node.y + 4}`}
          fill="hsl(var(--primary))"
        />
      )}
    </g>
  );
});

function canonicalPairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function computeMinimapEdges(edges: PedigreeEdge[], nodeById: Map<string, PedigreeNode>): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  const stroke = "hsl(var(--foreground) / 0.3)";
  const sw = 1;

  const childToParents = new Map<string, Set<string>>();
  const couplePairKeys = new Set<string>();

  for (const e of edges) {
    if (e.type === "parent-child") {
      if (!nodeById.has(e.sourceId) || !nodeById.has(e.targetId)) continue;
      let parentSet = childToParents.get(e.targetId);
      if (!parentSet) {
        parentSet = new Set<string>();
        childToParents.set(e.targetId, parentSet);
      }
      parentSet.add(e.sourceId);
      continue;
    }

    if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      const a = nodeById.get(e.sourceId);
      const b = nodeById.get(e.targetId);
      if (!a || !b) continue;

      const pairKey = canonicalPairKey(a.id, b.id);
      if (couplePairKeys.has(pairKey)) continue;
      couplePairKeys.add(pairKey);

      const left = a.x <= b.x ? a : b;
      const right = a.x <= b.x ? b : a;
      const x1 = right.x - left.x > SHAPE_R * 2 ? left.x + SHAPE_R : left.x;
      const x2 = right.x - left.x > SHAPE_R * 2 ? right.x - SHAPE_R : right.x;

      if (e.type === "consanguinity") {
        const dx = x2 - x1;
        const dy = right.y - left.y;
        const len = Math.hypot(dx, dy) || 1;
        const ox = (-dy / len) * 3;
        const oy = (dx / len) * 3;
        result.push(
          <g key={e.id} stroke={stroke} strokeWidth={sw} fill="none">
            <line x1={x1 + ox} y1={left.y + oy} x2={x2 + ox} y2={right.y + oy} vectorEffect="non-scaling-stroke" />
            <line x1={x1 - ox} y1={left.y - oy} x2={x2 - ox} y2={right.y - oy} vectorEffect="non-scaling-stroke" />
          </g>,
        );
      } else {
        result.push(
          <line
            key={e.id}
            x1={x1}
            y1={left.y}
            x2={x2}
            y2={right.y}
            stroke={stroke}
            strokeWidth={sw}
            vectorEffect="non-scaling-stroke"
          />,
        );
      }
    }
  }

  // Group children by their exact sorted parent set so remarried parents produce separate family drops
  const familyMap = new Map<string, { parentIds: string[]; childIds: string[] }>();
  for (const [childId, parentSet] of childToParents) {
    const sortedParents = Array.from(parentSet).sort();
    const familyKey = sortedParents.join("|");
    let family = familyMap.get(familyKey);
    if (!family) {
      family = { parentIds: sortedParents, childIds: [] };
      familyMap.set(familyKey, family);
    }
    family.childIds.push(childId);
  }

  for (const [familyKey, family] of familyMap) {
    const children = family.childIds.map((id) => nodeById.get(id)).filter((n): n is PedigreeNode => !!n);
    if (children.length === 0) continue;

    let minChildTop = Infinity;
    let barLeft = Infinity;
    let barRight = -Infinity;
    for (const c of children) {
      const top = c.y - SHAPE_R;
      if (top < minChildTop) minChildTop = top;
      if (c.x < barLeft) barLeft = c.x;
      if (c.x > barRight) barRight = c.x;
    }
    const barY = minChildTop - 30;

    if (family.parentIds.length === 1) {
      const p = nodeById.get(family.parentIds[0]!);
      if (!p) continue;
      result.push(
        <path
          key={`pc-drop-${familyKey}`}
          d={`M ${p.x} ${p.y + SHAPE_R} L ${p.x} ${barY}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />,
      );
    } else {
      const p1 = nodeById.get(family.parentIds[0]!);
      const p2 = nodeById.get(family.parentIds[1]!);
      if (!p1 || !p2) continue;
      const dropX = (p1.x + p2.x) / 2;
      const dropY = (p1.y + p2.y) / 2;
      result.push(
        <path
          key={`pc-drop-${familyKey}`}
          d={`M ${dropX} ${dropY} L ${dropX} ${barY}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }

    if (barRight > barLeft) {
      result.push(
        <line
          key={`pc-bar-${familyKey}`}
          x1={barLeft}
          y1={barY}
          x2={barRight}
          y2={barY}
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }

    for (const child of children) {
      result.push(
        <path
          key={`pc-child-${child.id}`}
          d={`M ${child.x} ${barY} L ${child.x} ${child.y - SHAPE_R}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }
  }

  return result;
}

const MinimapGraph = memo(function MinimapGraph({ nodes, edges }: { nodes: PedigreeNode[]; edges: PedigreeEdge[] }) {
  const edgeElements = useMemo(() => {
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    return computeMinimapEdges(edges, nodeById);
  }, [nodes, edges]);

  return (
    <g>
      {edgeElements}
      {nodes.map((n) => (
        <MinimapNode key={n.id} node={n} />
      ))}
    </g>
  );
});

export interface MinimapProps {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  viewBox: { x: number; y: number };
  vbW: number;
  vbH: number;
  mmW: number;
  mmH: number;
  zoom?: number;
  onPan: (cx: number, cy: number) => void;
  onFitToScreen?: () => void;
}

export const Minimap = memo(function Minimap({
  nodes,
  edges,
  viewBox,
  vbW,
  vbH,
  mmW,
  mmH,
  zoom,
  onPan,
  onFitToScreen,
}: MinimapProps) {
  const projection = useMemo(() => computeMinimapProjection(nodes, mmW, mmH), [nodes, mmW, mmH]);
  const { mapMinX, mapMinY, mapW, mapH, scale } = projection;

  const inset = scale * 2;
  const minRectSize = scale * 12;
  const clampedLeft = Math.max(mapMinX + inset, Math.min(viewBox.x, mapMinX + mapW - inset - minRectSize));
  const clampedTop = Math.max(mapMinY + inset, Math.min(viewBox.y, mapMinY + mapH - inset - minRectSize));
  const clampedRight = Math.min(mapMinX + mapW - inset, Math.max(viewBox.x + vbW, clampedLeft + minRectSize));
  const clampedBottom = Math.min(mapMinY + mapH - inset, Math.max(viewBox.y + vbH, clampedTop + minRectSize));
  const rectW = Math.max(minRectSize, clampedRight - clampedLeft);
  const rectH = Math.max(minRectSize, clampedBottom - clampedTop);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; vbX: number; vbY: number; moved: boolean } | null>(null);
  const suppressNextClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleViewportPointerDown = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      e.stopPropagation();
      suppressNextClickRef.current = false;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      dragRef.current = { startX: e.clientX, startY: e.clientY, vbX: viewBox.x, vbY: viewBox.y, moved: false };
      setIsDragging(true);
    },
    [viewBox.x, viewBox.y],
  );

  const handleViewportPointerMove = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        d.moved = true;
      }
      if (!d.moved) return;
      const newVbX = d.vbX + dx * scale;
      const newVbY = d.vbY + dy * scale;
      onPan(newVbX + vbW / 2, newVbY + vbH / 2);
    },
    [scale, vbW, vbH, onPan],
  );

  const handleViewportPointerUp = useCallback((e: React.PointerEvent<SVGRectElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.moved) {
      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
    }
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    setIsDragging(false);
  }, []);

  const handleViewportPointerCancel = useCallback((e: React.PointerEvent<SVGRectElement>) => {
    if (!dragRef.current) return;
    suppressNextClickRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    setIsDragging(false);
  }, []);

  const handleSvgClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      onPan(mapMinX + rx * mapW, mapMinY + ry * mapH);
    },
    [mapMinX, mapMinY, mapW, mapH, onPan],
  );

  const zoomPercent = zoom && zoom > 0 ? Math.round((1 / zoom) * 100) : Math.round((1400 / Math.max(vbW, 1)) * 100);

  return (
    <div
      role="region"
      aria-label="Pedigree minimap"
      className="rounded-xl border border-border bg-card p-1 shadow-md select-none"
      style={{ width: mmW + 8 }}
    >
      <div className="rounded-lg overflow-hidden bg-muted/35" style={{ width: mmW, height: mmH }}>
        <svg
          ref={svgRef}
          width={mmW}
          height={mmH}
          viewBox={`${mapMinX} ${mapMinY} ${mapW} ${mapH}`}
          className="block w-full h-full cursor-crosshair"
          style={{ touchAction: "none" }}
          onClick={handleSvgClick}
        >
          <MinimapGraph nodes={nodes} edges={edges} />
          <rect
            data-testid="minimap-viewport"
            x={clampedLeft}
            y={clampedTop}
            width={rectW}
            height={rectH}
            fill="hsl(var(--primary) / 0.12)"
            stroke="hsl(var(--primary))"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            rx={scale * 6}
            style={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none" }}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerCancel}
          />
        </svg>
      </div>
      <div className="flex items-center justify-between h-6 px-1.5 pt-1">
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground" data-testid="minimap-zoom">
          {zoomPercent}%
        </span>
        {onFitToScreen && (
          <button
            type="button"
            onClick={onFitToScreen}
            title="Fit pedigree to screen"
            aria-label="Fit pedigree to screen"
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Maximize2 className="w-2.5 h-2.5" aria-hidden="true" />
            <span>Fit</span>
          </button>
        )}
      </div>
    </div>
  );
});
