import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { LayoutCommandsSection } from "./LayoutCommandsSection";
import { LayoutGapsSection } from "./LayoutGapsSection";
import { LayoutModeRow } from "./LayoutModeRow";

/** The "Layout" button and its auto-arrange menu. */
export function LayoutPopover({
  open, setOpen, liveLayout, setLiveLayout, runAutoLayout, updateCanvas,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  liveLayout: boolean;
  setLiveLayout: Dispatch<SetStateAction<boolean>>;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
}) {
  const { state } = usePedigreeEditor();
  const selectedCount = state.selectedIds.size;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="button-layout"
          title="Auto-arrange nodes"
          aria-label="Auto-arrange nodes"
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded transition-colors ${
            open ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <div className="flex items-center gap-0.5">
            <LayoutGrid className="w-5 h-5" />
            <ChevronDown className="w-2.5 h-2.5" />
          </div>
          <span className="text-[11px] leading-tight font-medium">Layout</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-80 p-0 bg-popover border border-border shadow-xl rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
      >
        <LayoutMenuContent
          liveLayout={liveLayout}
          setLiveLayout={setLiveLayout}
          runAutoLayout={runAutoLayout}
          updateCanvas={updateCanvas}
          setOpen={setOpen}
          selectedCount={selectedCount}
        />
      </PopoverContent>
    </Popover>
  );
}

/** What the open layout menu shows: a header, the mode row, the gap sliders and the commands. */
function LayoutMenuContent({
  liveLayout, setLiveLayout, runAutoLayout, updateCanvas, setOpen, selectedCount,
}: {
  liveLayout: boolean;
  setLiveLayout: Dispatch<SetStateAction<boolean>>;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  setOpen: (v: boolean) => void;
  selectedCount: number;
}) {
  return (
    <>
      {/* Header */}
      <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground uppercase tracking-widest font-semibold">
        Auto Layout
      </div>

      <LayoutModeRow liveLayout={liveLayout} setLiveLayout={setLiveLayout} runAutoLayout={runAutoLayout} />
      <LayoutGapsSection />
      <LayoutCommandsSection
        selectedCount={selectedCount}
        runAutoLayout={runAutoLayout}
        updateCanvas={updateCanvas}
        setOpen={setOpen}
      />
    </>
  );
}
