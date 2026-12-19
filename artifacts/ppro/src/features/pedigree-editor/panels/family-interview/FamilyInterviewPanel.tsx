import type React from "react";
import { FamilyBlockList } from "./FamilyBlockList";
import { FamilyPanelHeader } from "./FamilyPanelHeader";
import { SweepCard } from "./SweepCard";
import { computeWantsPropertiesPanelOpen, type WantsPropertiesPanelInput } from "./panel-helpers";
import { useFamilyInterviewState } from "./useFamilyInterviewState";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export { computeWantsPropertiesPanelOpen, type WantsPropertiesPanelInput };

export interface FamilyInterviewPanelProps {
  open: boolean;
  mode: "listen" | "sweep";
  width?: number;
  isOverlay?: boolean;
  onResizeMouseDown?: (e: React.MouseEvent) => void;
  onModeChange: (mode: "listen" | "sweep") => void;
  onClose: () => void;
  onOpenAdvanced: () => void;
  selectedCount: number;
  canvas?: CanvasData;
  nodes?: PedigreeNode[];
  autoLabels?: Map<string, string>;
  selectedIds?: Set<string>;
  onSelectNode?: (nodeId: string) => void;
  onUpdateNode?: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAddSibling?: (sourceId: string, sex: "female" | "male") => void;
  onAddChild?: (sourceId: string, sex?: PedigreeNode["type"], otherPartnerId?: string) => void;
  onAddPartner?: (sourceId: string) => void;
  onAddParents?: (sourceId: string) => void;
  renderFeaturesSlot?: (node: PedigreeNode) => React.ReactNode;
  renderMoreSlot?: (node: PedigreeNode) => React.ReactNode;
  answeredCount?: number;
  totalCount?: number;
  onNextQuestion?: () => void;
  onSwitchToStudio?: () => void;
  skippedQuestionIds?: ReadonlySet<string>;
  onSkipQuestion?: (questionId: string) => void;
  onResetSkipped?: () => void;
  children?: React.ReactNode;
}

function FamilyPanelResizeHandle({ onMouseDown }: { onMouseDown: (e: React.MouseEvent) => void }) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize family interview panel"
      className="w-1.5 h-full cursor-col-resize hover:bg-primary/20 active:bg-primary/40 transition-colors flex items-center justify-center flex-shrink-0 relative group"
      onMouseDown={onMouseDown}
    >
      <div className="w-[2px] h-8 rounded bg-border group-hover:bg-primary/50 group-active:bg-primary" />
    </div>
  );
}

export function FamilyInterviewPanel(props: FamilyInterviewPanelProps) {
  const { open, mode, width = 360, isOverlay = false, onResizeMouseDown, onModeChange, onClose, canvas } = props;
  const st = useFamilyInterviewState({
    open,
    mode,
    isOverlay,
    canvas,
    nodes: props.nodes ?? [],
    selectedIds: props.selectedIds,
    answeredCount: props.answeredCount ?? 0,
    totalCount: props.totalCount ?? 0,
    skippedQuestionIds: props.skippedQuestionIds,
    onSkipQuestion: props.onSkipQuestion,
    onResetSkipped: props.onResetSkipped,
    onSelectNode: props.onSelectNode,
    onClose,
  });

  if (!open) return null;

  const handleNextQuestion = () => {
    if (props.onNextQuestion) return props.onNextQuestion();
    if (mode !== "sweep") onModeChange("sweep");
    if (st.activeQuestion) props.onSelectNode?.(st.activeQuestion.nodeId);
  };

  return (
    <aside
      data-family-panel="true"
      aria-label="Family Interview"
      className="absolute left-0 top-0 bottom-0 z-30 flex h-full select-none"
      style={{ width: props.onSwitchToStudio ? "100%" : isOverlay ? "min(85vw, 360px)" : `${width}px` }}
      onTouchStart={st.handleTouchStart}
      onTouchEnd={st.handleTouchEnd}
    >
      <div className="flex-1 h-full overflow-hidden bg-background border-r border-border shadow-[4px_0_12px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.08)] rounded-r-lg select-text flex flex-col">
        <FamilyPanelHeader
          mode={mode}
          answered={st.effectiveAnswered}
          total={st.effectiveTotal}
          pct={st.pct}
          onClose={onClose}
          onModeChange={onModeChange}
          onNextQuestion={handleNextQuestion}
          onSwitchToStudio={props.onSwitchToStudio}
        />
        {mode === "sweep" && canvas && (
          <div className="shrink-0 px-3 pt-2.5 pb-2 border-b border-border/60 bg-background">
            <SweepCard
              question={st.activeQuestion}
              targetNode={st.targetNode}
              skippedCount={st.skippedCount}
              onUpdateNode={(id, updater) => props.onUpdateNode?.(id, updater)}
              onAddSibling={props.onAddSibling}
              onAddChild={props.onAddChild}
              onSkip={st.skipQuestion}
              onResetSkipped={st.resetSkipped}
            />
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ overscrollBehavior: "contain" }}>
          {props.children}
          <FamilyBlockList {...props} blocks={st.blocks} bindRowRef={st.bindRowRef} />
        </div>
      </div>
      {!isOverlay && onResizeMouseDown && <FamilyPanelResizeHandle onMouseDown={onResizeMouseDown} />}
    </aside>
  );
}
