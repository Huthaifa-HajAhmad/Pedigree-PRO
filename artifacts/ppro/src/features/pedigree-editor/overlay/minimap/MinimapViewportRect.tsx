import type { viewportRect } from "./minimap-geometry";
import type { useMinimapDrag } from "./use-minimap-drag";

/** The highlighted box showing which part of the canvas is on screen. Dragging it scrolls the canvas. */
export function MinimapViewportRect({ rect, drag }: {
  rect: ReturnType<typeof viewportRect>;
  drag: ReturnType<typeof useMinimapDrag>;
}) {
  return (
    <g>
      <rect
        x={rect.x}
        y={rect.y}
        width={rect.w}
        height={rect.h}
        fill="hsl(var(--primary) / 0.14)"
        stroke="hsl(var(--primary))"
        strokeWidth={1.5}
        rx={4}
        style={{ cursor: drag.isDragging ? "grabbing" : "grab" }}
        onPointerDown={drag.onPointerDown}
        onPointerMove={drag.onPointerMove}
        onPointerUp={drag.onPointerUp}
      />
    </g>
  );
}
