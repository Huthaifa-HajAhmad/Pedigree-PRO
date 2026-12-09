import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, Hash } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { LabelsMenuContent } from "./LabelsMenuContent";

/** The "Labels" button and its generation-label menu. */
export function LabelsPopover({
  open, setOpen, showAutoLabels, setShowAutoLabels, canvasNodesLength, updateCanvas, bakeEmptyLabels, bakeAllLabels,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  showAutoLabels: boolean;
  setShowAutoLabels: Dispatch<SetStateAction<boolean>>;
  canvasNodesLength: number;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  bakeEmptyLabels: () => void;
  bakeAllLabels: () => void;
}) {
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="button-labels"
          title="Generation labels"
          aria-label="Generation labels"
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded transition-colors ${
            open || showAutoLabels ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <div className="flex items-center gap-0.5">
            <Hash className="w-5 h-5" />
            <ChevronDown className="w-2.5 h-2.5" />
          </div>
          <span className="text-[11px] leading-tight font-medium">Labels</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="min-w-[220px] p-0 bg-popover border border-border shadow-xl rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
      >
        <LabelsMenuContent
          showAutoLabels={showAutoLabels}
          canvasNodesLength={canvasNodesLength}
          closeMenu={() => setOpen(false)}
          setShowAutoLabels={setShowAutoLabels}
          updateCanvas={updateCanvas}
          bakeEmptyLabels={bakeEmptyLabels}
          bakeAllLabels={bakeAllLabels}
        />
      </PopoverContent>
    </Popover>
  );
}
