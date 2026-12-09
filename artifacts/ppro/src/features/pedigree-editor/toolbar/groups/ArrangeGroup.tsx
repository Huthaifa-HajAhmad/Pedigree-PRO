import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { LabelsPopover } from "./arrange/LabelsPopover";
import { LayoutPopover } from "./arrange/LayoutPopover";

interface ArrangeGroupProps {
  showLayoutMenu: boolean;
  setShowLayoutMenu: (v: boolean) => void;
  showLabelsMenu: boolean;
  setShowLabelsMenu: (v: boolean) => void;
  liveLayout: boolean;
  setLiveLayout: React.Dispatch<React.SetStateAction<boolean>>;
  showAutoLabels: boolean;
  setShowAutoLabels: React.Dispatch<React.SetStateAction<boolean>>;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  bakeEmptyLabels: () => void;
  bakeAllLabels: () => void;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  canvasNodesLength: number;
  labelHidden?: boolean;
}

export function ArrangeGroup({
  showLayoutMenu, setShowLayoutMenu, showLabelsMenu, setShowLabelsMenu,
  liveLayout, setLiveLayout, showAutoLabels, setShowAutoLabels,
  runAutoLayout, bakeEmptyLabels, bakeAllLabels, updateCanvas, canvasNodesLength, labelHidden = false,
}: ArrangeGroupProps) {
  return (
    <div className="flex flex-col justify-between h-full border-r border-border flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-1">
        <LayoutPopover
          open={showLayoutMenu}
          setOpen={setShowLayoutMenu}
          liveLayout={liveLayout}
          setLiveLayout={setLiveLayout}
          runAutoLayout={runAutoLayout}
          updateCanvas={updateCanvas}
        />
        <LabelsPopover
          open={showLabelsMenu}
          setOpen={setShowLabelsMenu}
          showAutoLabels={showAutoLabels}
          setShowAutoLabels={setShowAutoLabels}
          canvasNodesLength={canvasNodesLength}
          updateCanvas={updateCanvas}
          bakeEmptyLabels={bakeEmptyLabels}
          bakeAllLabels={bakeAllLabels}
        />
      </div>
      {!labelHidden && (
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">
          Arrange
        </div>
      )}
    </div>
  );
}
