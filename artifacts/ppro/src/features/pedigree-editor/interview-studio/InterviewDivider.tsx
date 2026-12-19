import { GripVertical } from "lucide-react";
import { useRef } from "react";

export function InterviewDivider({ width, onChange }: { width: number; onChange: (value: number) => void }) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  function resize(value: number) {
    onChange(Math.max(380, Math.min(640, Math.round(value))));
  }
  return (
    <div
      data-family-panel="true"
      role="separator"
      aria-label="Interview panel width"
      aria-orientation="vertical"
      aria-valuemin={380}
      aria-valuemax={640}
      aria-valuenow={width}
      aria-valuetext={width + " pixels"}
      tabIndex={0}
      title="Drag to resize · Double-click to reset"
      className="relative col-start-2 row-start-2 row-span-2 z-20 hidden min-[1180px]:flex w-4 -translate-x-1/2 touch-none cursor-col-resize items-center justify-center text-muted-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, width };
      }}
      onPointerMove={(e) => {
        if (drag.current) resize(drag.current.width + drag.current.x - e.clientX);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onDoubleClick={() => resize(440)}
      onKeyDown={(e) => {
        const keys: Record<string, number> = { ArrowLeft: width + 24, ArrowRight: width - 24, Home: 380, End: 640 };
        const next = keys[e.key];
        if (next !== undefined) {
          e.preventDefault();
          e.stopPropagation();
          resize(next);
        }
      }}
    >
      <GripVertical className="h-12 w-4 rounded-full border border-border bg-card shadow-sm" />
    </div>
  );
}
