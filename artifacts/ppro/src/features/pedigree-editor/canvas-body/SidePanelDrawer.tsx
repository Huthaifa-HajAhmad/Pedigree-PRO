import React, { lazy, Suspense } from "react";
import type { PedigreeNode, PedigreeEdge, PedigreeAnnotation, CanvasData } from "@/features/pedigree-editor/canvas/types";
import { PropertiesPanel } from "@/features/pedigree-editor/panels/PropertiesPanel";
import { SettingsPanel } from "@/features/pedigree-editor/panels/SettingsPanel";
import { ValidationPanelWrapper } from "@/features/pedigree-editor/panels/ValidationPanelWrapper";

// The risk calculator loads the first time it is opened.
const RiskPanelSidebar = lazy(() =>
  import("@/features/pedigree-editor/panels/RiskCalculatorPanel").then((m) => ({ default: m.RiskPanelSidebar })),
);

// The version history panel, with its virtual list, loads the first time it is opened.
const VersionHistoryPanel = lazy(() =>
  import("@/features/pedigree-editor/panels/VersionHistoryPanel").then((m) => ({ default: m.VersionHistoryPanel })),
);

interface SidePanelDrawerProps {
  sidePanelWidth: number;
  onResizeMouseDown: (e: React.MouseEvent) => void;
  isPropertiesPanelOpen: boolean;
  showSettings: boolean;
  showRiskPanel: boolean;
  showValidation: boolean;
  showVersions: boolean;
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  canvasAnnotations: PedigreeAnnotation[];
  selectedAnnotationId: string | null;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
  onDeleteSelected: () => void;
  onAddAnnotation: (nodeId: string) => void;
  onUpdateAnnotation: (annId: string, updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: (annId: string) => void;
  onSelectAnnotation: (annId: string | null) => void;
  onReorderAnnotations?: (annId: string, direction: "up" | "down") => void;
  onAlignSelected: (axis: "x" | "y") => void;
  onDistributeSelected: (axis: "x" | "y") => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onRemoveEdges?: (edgeIds: string[]) => void;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
  onToggleCoupleInverted?: (edgeId: string) => void;
  onCreateCoupleEdge?: (sourceId: string, targetId: string) => void;
  onCreateConsanguinityEdge?: (sourceId: string, targetId: string) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
  onCreateParentsForGroup?: (nodeIds: string[]) => void;
  onCloseSettings: () => void;
  canvas: CanvasData;
  riskMode: any;
  onRiskModeChange: (mode: any) => void;
  onCloseRiskPanel: () => void;
  validation: any;
  expandedIssueId: string | null;
  onToggleIssue: (id: string) => void;
  onFocusIssue: (nodeIds: string[]) => void;
  onCloseValidation: () => void;
  onCloseVersions: () => void;
}

/** The properties panel for the selected people, or for the selected note. */
function PropertiesSection(props: SidePanelDrawerProps) {
  return (
    <PropertiesPanel
      selectedIds={props.selectedIds}
      canvasNodes={props.canvasNodes}
      canvasEdges={props.canvasEdges}
      canvasAnnotations={props.canvasAnnotations}
      selectedAnnotationId={props.selectedAnnotationId}
      onUpdateSelectedNode={props.onUpdateSelectedNode}
      onBulkUpdate={props.onBulkUpdate}
      onDeleteSelected={props.onDeleteSelected}
      onAddAnnotation={props.onAddAnnotation}
      onUpdateAnnotation={props.onUpdateAnnotation}
      onDeleteAnnotation={props.onDeleteAnnotation}
      onSelectAnnotation={props.onSelectAnnotation}
      onReorderAnnotations={props.onReorderAnnotations}
      onAlignSelected={props.onAlignSelected}
      onDistributeSelected={props.onDistributeSelected}
      onMarkAsTwins={props.onMarkAsTwins}
      onUnmarkTwins={props.onUnmarkTwins}
      onRemoveEdges={props.onRemoveEdges}
      onUpdateEdgeType={props.onUpdateEdgeType}
      onToggleCoupleInverted={props.onToggleCoupleInverted}
      onCreateCoupleEdge={props.onCreateCoupleEdge}
      onCreateConsanguinityEdge={props.onCreateConsanguinityEdge}
      onCreateCoupleAndChild={props.onCreateCoupleAndChild}
      onCreateParentsForGroup={props.onCreateParentsForGroup}
    />
  );
}

/** The risk calculator. It is loaded on first use, with a short loading message until then. */
function RiskSection(props: SidePanelDrawerProps) {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-muted-foreground">Loading risk calculator…</div>}>
      <RiskPanelSidebar
        canvas={props.canvas}
        mode={props.riskMode}
        onModeChange={props.onRiskModeChange}
        onClose={props.onCloseRiskPanel}
        width="w-full"
      />
    </Suspense>
  );
}

/** The right-hand drawer. It shows one panel at a time, depending on which flags are set. */
export function SidePanelDrawer(props: SidePanelDrawerProps) {
  return (
    <div
      className="absolute right-0 top-0 bottom-0 z-30 flex h-full select-none"
      style={{ width: `${props.sidePanelWidth}px` }}
    >
      {/* Resize Handler / Drag Handle */}
      <div
        className="w-1.5 h-full cursor-col-resize hover:bg-primary/20 active:bg-primary/40 transition-colors flex items-center justify-center flex-shrink-0 relative group"
        onMouseDown={props.onResizeMouseDown}
      >
        <div className="w-[2px] h-8 rounded bg-border group-hover:bg-primary/50 group-active:bg-primary" />
      </div>

      {/* Panel Container */}
      <div className="flex-1 h-full overflow-hidden bg-background shadow-[-4px_0_12px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.08)] rounded-l-lg select-text flex flex-col">
        {props.isPropertiesPanelOpen && <PropertiesSection {...props} />}

        {props.showSettings && (
          <SettingsPanel onClose={props.onCloseSettings} />
        )}

        {props.showRiskPanel && <RiskSection {...props} />}

        {props.showValidation && (
          <ValidationPanelWrapper
            validation={props.validation}
            expandedIssueId={props.expandedIssueId}
            onToggleIssue={props.onToggleIssue}
            onFocusIssue={props.onFocusIssue}
            nodes={props.canvasNodes}
            onClose={props.onCloseValidation}
          />
        )}

        {props.showVersions && (
          <Suspense fallback={<div className="p-4 text-xs text-muted-foreground">Loading version history…</div>}>
            <VersionHistoryPanel onClose={props.onCloseVersions} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
