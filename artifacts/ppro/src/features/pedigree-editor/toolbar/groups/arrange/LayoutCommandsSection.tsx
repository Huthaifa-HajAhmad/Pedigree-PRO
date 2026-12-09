import { LayoutGrid, PinOff } from "lucide-react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { CommandItem } from "./CommandItem";

/** The "Commands" list at the bottom of the layout menu. Each action closes the menu. */
export function LayoutCommandsSection({
  selectedCount, runAutoLayout, updateCanvas, setOpen,
}: {
  selectedCount: number;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  setOpen: (v: boolean) => void;
}) {
  const closeMenu = () => setOpen(false);
  return (
    <div className="flex flex-col pb-2">
      <div className="px-4 py-2 text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
        Commands
      </div>

      <ArrangeCommandItems selectedCount={selectedCount} runAutoLayout={runAutoLayout} closeMenu={closeMenu} />

      {/* Unlock & Unpin All */}
      <CommandItem
        icon={<PinOff className="w-4 h-4 mt-0.5 flex-shrink-0 text-muted-foreground" />}
        title="Unpin all"
        description="Remove all manual pin locks"
        onClick={() => {
          updateCanvas((prev) => ({ ...prev, nodes: prev.nodes.map((n) => ({ ...n, pinned: false })) }));
          closeMenu();
        }}
        className="w-full flex items-start gap-3 px-4 py-2 hover:bg-accent transition-colors text-left border-t border-border/50"
      />
    </div>
  );
}

/** The three arrange commands: arrange the selection, arrange unpinned nodes, and force a full layout. */
function ArrangeCommandItems({ selectedCount, runAutoLayout, closeMenu }: {
  selectedCount: number;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  closeMenu: () => void;
}) {
  return (
    <>
      {/* Arrange Selected */}
      <CommandItem
        icon={<LayoutGrid className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary" />}
        title="Arrange Selected"
        description={selectedCount > 0
          ? `Rearrange the ${selectedCount} selected node(s)`
          : "Select nodes to arrange only that branch"}
        onClick={() => {
          runAutoLayout(true, true, true);
          closeMenu();
        }}
        disabled={selectedCount === 0}
        className="w-full flex items-start gap-3 px-4 py-2 hover:bg-accent transition-colors text-left disabled:opacity-40 disabled:hover:bg-transparent"
      />

      {/* Arrange Unpinned */}
      <CommandItem
        icon={<LayoutGrid className="w-4 h-4 mt-0.5 flex-shrink-0 text-muted-foreground" />}
        title={<>Arrange unpinned <span className="text-muted-foreground font-normal">(L)</span></>}
        description="Arrange unpinned nodes; pinned stay"
        onClick={() => {
          runAutoLayout(true, true);
          closeMenu();
        }}
        className="w-full flex items-start gap-3 px-4 py-2 hover:bg-accent transition-colors text-left border-t border-border/50"
      />

      {/* Force Rearrange All */}
      <CommandItem
        icon={<LayoutGrid className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-500" />}
        title="Force layout all"
        description="Ignore pinning — rearrange everything"
        onClick={() => {
          runAutoLayout(false, true);
          closeMenu();
        }}
        className="w-full flex items-start gap-3 px-4 py-2 hover:bg-accent transition-colors text-left border-t border-border/50"
      />
    </>
  );
}
