import type { useLocation } from "wouter";
import { CanvasFloatingUi } from "./CanvasFloatingUi";
import { CanvasPopovers } from "./CanvasPopovers";
import { CanvasSvg } from "./CanvasSvg";
import { PreviewBanner } from "./PreviewBanner";
import type { useAnnotationPointer } from "./use-annotation-pointer";
import type { useCanvasTouchHandlers } from "./use-canvas-touch-handlers";
import type { useGenerationRailDrag } from "./use-generation-rail-drag";
import type { PreviewDiff, usePreviewDiff } from "./use-preview-diff";
import type { useFamilyOffsets } from "@/features/pedigree-editor/canvas/use-family-offsets";
import type { useLabelShifts } from "@/features/pedigree-editor/canvas/use-label-shifts";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { TabBar } from "@/features/pedigree-editor/panels/TabBar";

/** The amber hint at the top of the canvas while people are picked for a twin pair. */
function TwinSelectBadge() {
  const { state } = usePedigreeEditor();
  const { twinSelectMode, twinCandidateIds } = state;
  if (!twinSelectMode) return null;
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-medium shadow-md pointer-events-none">
      Twin select: {twinCandidateIds.size} node{twinCandidateIds.size !== 1 ? "s" : ""}
    </div>
  );
}

/** The row of open pedigree tabs above the drawing. */
function StageTabBar({ navigate, onCreatePedigree }: { navigate: ReturnType<typeof useLocation>[1]; onCreatePedigree: () => Promise<void> }) {
  const { state, ops, memo, pedigree, dispatch } = usePedigreeEditor();
  return (
    <TabBar
      tabs={memo.tabItems}
      currentId={pedigree?.id ?? 0}
      showTabPicker={state.showTabPicker}
      onToggleTabPicker={() => dispatch({ type: "SET_STATE", patch: { showTabPicker: !state.showTabPicker } })}
      onCloseTabPicker={() => dispatch({ type: "SET_STATE", patch: { showTabPicker: false } })}
      onCloseTab={ops.handleCloseTab}
      onRenameTab={ops.renameTab}
      onNavigate={navigate}
      onOpenTab={(tid, title) => { ops.openTab(tid, title); navigate(`/pedigrees/${tid}`); }}
      onReorderTab={ops.reorderTabs}
      onDeletePedigree={ops.handleDeletePedigree}
      onCreatePedigree={onCreatePedigree}
      saveStatus={state.saveStatus}
    />
  );
}

interface CanvasStageProps {
  isSidePanelOpen: boolean;
  sidePanelWidth: number;
  previewVersion: ReturnType<typeof usePreviewDiff>["previewVersion"];
  diffs: PreviewDiff;
  familyOffsets: ReturnType<typeof useFamilyOffsets>;
  labelShifts: ReturnType<typeof useLabelShifts>;
  nodeIdsWithEdges: Set<string>;
  railHandlers: ReturnType<typeof useGenerationRailDrag>;
  touchHandlers: ReturnType<typeof useCanvasTouchHandlers>;
  annotationHandlers: ReturnType<typeof useAnnotationPointer>;
  handleCreateNewPedigree: () => Promise<void>;
  navigate: ReturnType<typeof useLocation>[1];
}

/** The canvas area: the tab bar, the drawing surface, the banners and the floating panels. */
export function CanvasStage({
  isSidePanelOpen, sidePanelWidth, previewVersion, diffs, familyOffsets, labelShifts, nodeIdsWithEdges,
  railHandlers, touchHandlers, annotationHandlers, handleCreateNewPedigree, navigate,
}: CanvasStageProps) {
  return (
    <div
      className="flex-1 overflow-hidden relative canvas-spared flex items-center justify-center pt-2 pb-4 transition-[padding] duration-300 ease-in-out"
      style={{
        touchAction: "none",
        overscrollBehavior: "none",
        paddingLeft: "16px",
        paddingRight: isSidePanelOpen ? `${sidePanelWidth + 6}px` : "16px"
      }}
    >
      <TwinSelectBadge />
      <PreviewBanner previewVersion={previewVersion} />
      <div
        className="flex flex-col flex-shrink-0 relative overflow-visible"
        style={{ aspectRatio: "14 / 9", width: "100%", height: "100%", maxWidth: "100%", maxHeight: "100%", margin: "auto" }}
      >
        <StageTabBar navigate={navigate} onCreatePedigree={handleCreateNewPedigree} />
        <div
          className="flex-1 relative border border-black/10 rounded-lg overflow-hidden flex flex-col bg-white theme-light-canvas"
        >
          <CanvasSvg
            familyOffsets={familyOffsets}
            labelShifts={labelShifts}
            nodeIdsWithEdges={nodeIdsWithEdges}
            diffs={diffs}
            railHandlers={railHandlers}
            touchHandlers={touchHandlers}
            annotationHandlers={annotationHandlers}
          />
        </div>
      </div>

      <CanvasFloatingUi isSidePanelOpen={isSidePanelOpen} sidePanelWidth={sidePanelWidth} />
      <CanvasPopovers />
    </div>
  );
}
