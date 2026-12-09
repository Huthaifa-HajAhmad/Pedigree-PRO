import { useCallback, useRef, useState, type PointerEvent } from "react";

interface MinimapDragOptions {
  viewBox: { x: number; y: number };
  /** Width of the whole minimap drawing area, in canvas units. */
  worldWidth: number;
  mmW: number;
  vbW: number;
  vbH: number;
  onPan: (cx: number, cy: number) => void;
}

/** Dragging the viewport box on the minimap pans the canvas by the same amount. */
export function useMinimapDrag({ viewBox, worldWidth, mmW, vbW, vbH, onPan }: MinimapDragOptions) {
  const dragRef = useRef<{ startX: number; startY: number; vbX: number; vbY: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = useCallback((e: PointerEvent<SVGRectElement>) => {
    e.stopPropagation();
    (e.target as SVGRectElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, vbX: viewBox.x, vbY: viewBox.y };
    setIsDragging(true);
  }, [viewBox.x, viewBox.y]);

  const onPointerMove = useCallback((e: PointerEvent<SVGRectElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const scale = worldWidth / mmW;
    const newVbX = d.vbX + dx * scale;
    const newVbY = d.vbY + dy * scale;
    onPan(newVbX + vbW / 2, newVbY + vbH / 2);
  }, [worldWidth, mmW, vbW, vbH, onPan]);

  const onPointerUp = useCallback((e: PointerEvent<SVGRectElement>) => {
    (e.target as SVGRectElement).releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setIsDragging(false);
  }, []);

  return { isDragging, onPointerDown, onPointerMove, onPointerUp };
}
