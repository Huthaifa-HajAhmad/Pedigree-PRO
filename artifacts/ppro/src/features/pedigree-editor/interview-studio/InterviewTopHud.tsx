import { Undo2, Redo2, Eye, EyeOff, X } from "lucide-react";
import { PersonFinder } from "./PersonFinder";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

export interface InterviewTopHudProps {
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  canvas: CanvasData;
  autoLabels: Map<string, string>;
  selectedId?: string;
  spotlightOn: boolean;
  liveAnnouncement: string;
  onSelectNode: (nodeId: string) => void;
  onToggleSpotlight: () => void;
  onClose: () => void;
}

export function InterviewTopHud({
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  canvas,
  autoLabels,
  selectedId,
  spotlightOn,
  liveAnnouncement,
  onSelectNode,
  onToggleSpotlight,
  onClose,
}: InterviewTopHudProps) {
  return (
    <div
      data-family-panel="true"
      data-testid="interview-top-hud"
      className="order-first col-span-full flex shrink-0 items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-1 mb-2"
    >
      <h2 className="max-sm:sr-only shrink-0 text-base font-semibold tracking-tight">Family interview</h2>
      <PersonFinder canvas={canvas} autoLabels={autoLabels} selectedId={selectedId} onSelectNode={onSelectNode} />
      <div style={{ touchAction: "auto" }} className="pointer-events-auto flex shrink-0 items-center gap-1.5 ">
        <button
          type="button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={onUndo}
          className="grid size-11 place-items-center rounded-full transition-colors hover:bg-accent disabled:opacity-35"
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          aria-label="Redo"
          title="Redo (Ctrl+Y)"
          disabled={!canRedo}
          onClick={onRedo}
          className="grid size-11 place-items-center rounded-full transition-colors hover:bg-accent disabled:opacity-35"
        >
          <Redo2 size={17} />
        </button>
        <button
          type="button"
          data-testid="button-interview-spotlight"
          aria-pressed={spotlightOn}
          onClick={onToggleSpotlight}
          className={`min-h-[44px] min-w-[44px] px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-[0.97] ${
            spotlightOn ? "bg-primary/10 text-primary" : "bg-transparent text-foreground hover:bg-accent"
          }`}
        >
          {spotlightOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Spotlight</span>
        </button>

        <button
          type="button"
          data-testid="button-close-family-panel"
          aria-label="Exit family interview"
          title="Exit Family Interview"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors active:scale-[0.97]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <span className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </span>
    </div>
  );
}
