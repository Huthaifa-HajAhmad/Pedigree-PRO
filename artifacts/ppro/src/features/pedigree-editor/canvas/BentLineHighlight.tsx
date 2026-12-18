import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";

/** A faint glow over a bent line. It is also the button that opens the fixes. Exports leave it out. */
export function BentLineHighlight({
  d,
  onOpen,
  onDoubleClick,
  onShowHint,
  onHideHint,
}: {
  d: string;
  onOpen: (at: { x: number; y: number }) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onShowHint?: (req: CanvasHoverHintRequest) => void;
  onHideHint?: () => void;
}) {
  return (
    <path
      d={d}
      data-testid="bent-line"
      data-export-exclude="true"
      role="button"
      tabIndex={0}
      aria-label="Bent line. Show ways to straighten it"
      className="cursor-pointer stroke-amber-500 opacity-20 outline-none transition-opacity duration-150 hover:opacity-45 focus-visible:opacity-60"
      fill="none"
      strokeWidth={12}
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents="stroke"
      onClick={(e) => {
        e.stopPropagation();
        if (e.detail > 1) return; // The second click of a double-click, which opens the line settings.
        onHideHint?.();
        onOpen({ x: e.clientX, y: e.clientY });
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        onOpen({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onHideHint?.();
        onDoubleClick?.(e);
      }}
      onMouseEnter={(e) =>
        onShowHint?.({ text: "Bent line. Click to straighten it", clientX: e.clientX, clientY: e.clientY })
      }
      onMouseLeave={() => onHideHint?.()}
    />
  );
}
