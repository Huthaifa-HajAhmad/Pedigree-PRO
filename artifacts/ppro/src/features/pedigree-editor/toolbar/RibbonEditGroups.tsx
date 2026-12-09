import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { NodeGroup } from "@/features/pedigree-editor/toolbar/groups/NodeGroup";
import { ConnectGroup } from "@/features/pedigree-editor/toolbar/groups/ConnectGroup";
import { EditGroup } from "@/features/pedigree-editor/toolbar/groups/EditGroup";
import { ViewGroup } from "@/features/pedigree-editor/toolbar/groups/ViewGroup";
import { ArrangeGroup } from "@/features/pedigree-editor/toolbar/groups/ArrangeGroup";
import type { RibbonGroupContext } from "@/features/pedigree-editor/toolbar/ribbon-types";

/** The back-to-pedigrees button at the start of the ribbon. */
export function RibbonBackLink() {
  return (
    <div className="flex items-center px-2 border-r border-border flex-shrink-0 self-stretch">
      <Link href="/pedigrees">
        <button type="button"
          data-testid="button-back"
          title="Back to pedigrees"
          aria-label="Back to pedigrees"
          className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-accent transition-colors flex-shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
      </Link>
    </div>
  );
}

/** Node, connect, edit, view and arrange groups. */
export function RibbonEditGroups({ props: p, openConfirm, hideLabels, hideSecondaryLabels }: RibbonGroupContext) {
  return (
    <>
      <NodeGroup
        addNode={p.addNode}
        labelHidden={hideLabels}
        updateCanvas={p.updateCanvas}
        canvasNodes={p.canvasNodes}
        openConfirm={openConfirm}
        runAutoLayout={p.runAutoLayout}
      />
      <ConnectGroup
        linkMode={p.linkMode} setLinkMode={p.setLinkMode} setLinkSource={p.setLinkSource}
        selectedIds={p.selectedIds} canvasNodes={p.canvasNodes} canvasEdges={p.canvasEdges}
        createConsanguinityEdge={p.createConsanguinityEdge}
        createCoupleEdge={p.createCoupleEdge}
        twinSelectMode={p.twinSelectMode} twinCandidateIds={p.twinCandidateIds}
        toggleTwinSelectMode={p.toggleTwinSelectMode}
        markAsTwins={p.markAsTwins}
        labelHidden={hideLabels}
      />
      <EditGroup undo={p.undo} redo={p.redo} deleteSelected={p.deleteSelected}
        historyLength={p.historyLength} futureLength={p.futureLength}
        selectedCount={p.selectedCount} anySelected={p.anySelected} labelHidden={hideLabels} />
      <ViewGroup viewBox={p.viewBox} setViewBox={p.setViewBox}
        snapEnabled={p.snapEnabled} setSnapEnabled={p.setSnapEnabled}
        showGrid={p.showGrid} setShowGrid={p.setShowGrid}
        showMinimap={p.showMinimap} setShowMinimap={p.setShowMinimap}
        fitToScreen={p.fitToScreen} W={p.W} H={p.H}
        canvasNodesLength={p.canvasNodes.length} labelHidden={hideSecondaryLabels} />
      <ArrangeGroup showLayoutMenu={p.showLayoutMenu} setShowLayoutMenu={p.setShowLayoutMenu}
        showLabelsMenu={p.showLabelsMenu} setShowLabelsMenu={p.setShowLabelsMenu}
        liveLayout={p.liveLayout} setLiveLayout={p.setLiveLayout}
        showAutoLabels={p.showAutoLabels} setShowAutoLabels={p.setShowAutoLabels}
        runAutoLayout={p.runAutoLayout} bakeEmptyLabels={p.bakeEmptyLabels}
        bakeAllLabels={p.bakeAllLabels} updateCanvas={p.updateCanvas}
        canvasNodesLength={p.canvasNodes.length} labelHidden={hideSecondaryLabels} />
    </>
  );
}
