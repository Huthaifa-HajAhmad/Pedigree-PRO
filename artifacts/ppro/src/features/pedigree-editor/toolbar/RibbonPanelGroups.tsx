import { Settings } from "lucide-react";
import { ClinicalGroup } from "@/features/pedigree-editor/toolbar/groups/ClinicalGroup";
import { FileGroup } from "@/features/pedigree-editor/toolbar/groups/FileGroup";
import { ShareGroup } from "@/features/pedigree-editor/toolbar/groups/ShareGroup";
import { HelpGroup } from "@/features/pedigree-editor/toolbar/groups/HelpGroup";
import type { RibbonGroupContext } from "@/features/pedigree-editor/toolbar/ribbon-types";

/** Clinical, file, share and help groups, with the canvas settings button last. */
export function RibbonPanelGroups({ props: p, openConfirm, hideSecondaryLabels }: RibbonGroupContext) {
  return (
    <>
      <ClinicalGroup showTemplates={p.showTemplates} setShowTemplates={p.setShowTemplates}
        showRiskPanel={p.showRiskPanel} setShowRiskPanel={p.setShowRiskPanel}
        showValidation={p.showValidation} setShowValidation={p.setShowValidation}
        showLegend={p.showLegend} setShowLegend={p.setShowLegend}
        validation={p.validation} templates={p.templates}
        buildTemplate={p.buildTemplate} updateCanvas={p.updateCanvas}
        canvasNodes={p.canvasNodes} canvasEdges={p.canvasEdges} openConfirm={openConfirm} labelHidden={hideSecondaryLabels}
        onClearSelection={p.clearSelection}
        runAutoLayout={p.runAutoLayout} />

      <FileGroup handleSaveVersion={p.handleSaveVersion}
        showSaveModal={p.showSaveModal} setShowSaveModal={p.setShowSaveModal}
        sessionLabel={p.sessionLabel} setSessionLabel={p.setSessionLabel}
        commitSaveVersion={p.commitSaveVersion} saveVersion={p.saveVersion}
        showVersions={p.showVersions} setShowVersions={p.setShowVersions}
        canvasNodesLength={p.canvasNodes.length} canvasEdgesLength={p.canvasEdges.length}
        pedigreeTitle={p.pedigreeTitle} onDeletePedigree={p.onDeletePedigree}
        labelHidden={hideSecondaryLabels} />

      <div className="w-px self-stretch bg-border mx-1 flex-shrink-0" />

      <ShareGroup setShowShareModal={p.setShowShareModal}
        showExportMenu={p.showExportMenu} setShowExportMenu={p.setShowExportMenu}
        exportingFormat={p.exportingFormat}
        handleExportReport={p.handleExportReport}
        handleExportPDF={p.handleExportPDF}
        handleExportPPTX={p.handleExportPPTX}
        handleExportPNG={p.handleExportPNG}
        handleExportSVG={p.handleExportSVG}
        handleExportPPRO={p.handleExportPPRO}
        handleExportJSON={p.handleExportJSON}
        handleExportPED={p.handleExportPED}
        pedigreeTitle={p.pedigreeTitle}
        canvasNodes={p.canvasNodes}
        canvasEdges={p.canvasEdges}
        labelHidden={hideSecondaryLabels} />

      <div className="w-px self-stretch bg-border mx-1 flex-shrink-0" />

      <HelpGroup labelHidden={hideSecondaryLabels}>
        <RibbonSettingsButton showSettings={p.showSettings} onToggle={() => p.setShowSettings(!p.showSettings)} />
      </HelpGroup>
    </>
  );
}

/** Opens and closes the canvas settings panel. */
function RibbonSettingsButton({ showSettings, onToggle }: { showSettings: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-testid="button-settings"
      onClick={onToggle}
      title="Canvas settings"
      aria-label="Canvas settings"
      aria-pressed={showSettings}
      className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
        showSettings ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
      }`}
    >
      <Settings className="w-5 h-5" />
      <span className="text-[11px] leading-tight font-medium">Settings</span>
    </button>
  );
}
