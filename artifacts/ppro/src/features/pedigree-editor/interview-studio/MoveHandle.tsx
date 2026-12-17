import { GripHorizontal } from "lucide-react";
import { useRef } from "react";

export function MoveHandle({ label }: { label: string }) {
  const origin = useRef<{ x: number; y: number } | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  function move(button: HTMLButtonElement, x: number, y: number) {
    const panel = button.parentElement!;
    const r = panel.getBoundingClientRect();
    const dx = Math.max(6 - r.left, Math.min(x, window.innerWidth - 6 - r.right));
    const dy = Math.max(6 - r.top, Math.min(y, window.innerHeight - 6 - r.bottom));
    offset.current.x += dx;
    offset.current.y += dy;
    panel.style.transform = "translate(" + offset.current.x + "px," + offset.current.y + "px)";
  }
  return (
    <button
      type="button"
      data-move-handle="true"
      aria-label={"Move " + label}
      title="Drag or use arrow keys to move"
      className="sticky top-0 z-10 flex h-11 w-full cursor-grab touch-none select-none items-center justify-center rounded-md bg-popover text-muted-foreground hover:bg-accent hover:text-primary active:cursor-grabbing"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const start = origin.current;
        if (!start) return;
        move(e.currentTarget, e.clientX - start.x, e.clientY - start.y);
        start.x = e.clientX;
        start.y = e.clientY;
      }}
      onLostPointerCapture={() => {
        origin.current = null;
      }}
      onKeyDown={(e) => {
        const direction: Record<string, [number, number]> = {
          ArrowLeft: [-16, 0],
          ArrowRight: [16, 0],
          ArrowUp: [0, -16],
          ArrowDown: [0, 16],
        };
        const delta = direction[e.key];
        if (delta) {
          e.preventDefault();
          e.stopPropagation();
          move(e.currentTarget, ...delta);
        }
      }}
    >
      <GripHorizontal size={20} />
    </button>
  );
}
