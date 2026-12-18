import { Languages, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BranchLegend, type BranchMap } from "./InterviewBranchOverlay";
import { InterviewListenDeck } from "./InterviewListenDeck";
import { InterviewPairDeck } from "./InterviewPairDeck";
import { InterviewReview } from "./InterviewReview";
import { InterviewSummaryFinale } from "./InterviewSummaryFinale";
import { QuestionTranslation } from "./QuestionTranslation";
import { RelationsTab } from "./RelationsTab";
import type { UnionStatus } from "./pair-actions";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { SweepCard } from "@/features/pedigree-editor/panels/family-interview/SweepCard";
import type { SweepQuestion } from "@/features/pedigree-editor/utils/sweep-queue";

const STUDIO_MODES = ["listen", "sweep", "relations", "summary"] as const;

export interface InterviewFlightDeckProps {
  sideBySide?: boolean;
  branchMap?: BranchMap;
  onTrace?: (people: PedigreeNode[]) => void;
  canvas: CanvasData;
  mode: (typeof STUDIO_MODES)[number];
  selectedNode: PedigreeNode | null;
  /** Exactly two selected people, in selection order. */
  selectedPair?: readonly [PedigreeNode, PedigreeNode] | null;
  onLinkCouple?: (aId: string, bId: string) => void;
  onSelectPair?: (aId: string, bId: string) => void;
  onSetUnionStatus?: (aId: string, bId: string, status: UnionStatus) => void;
  onOpenLoom?: (aId: string, bId: string) => void;
  onAddPairChild?: (sourceId: string, sex: PedigreeNode["type"], otherPartnerId: string) => void;
  onClearSelection?: () => void;
  autoLabels: Map<string, string>;
  answeredCount: number;
  totalCount: number;
  activeQuestion: SweepQuestion | null;
  sweepTargetNode: PedigreeNode | null;
  skippedCount: number;
  undoNotice: string | null;
  canUndo: boolean;
  onModeChange: (mode: (typeof STUDIO_MODES)[number]) => void;
  onNextQuestion: () => void;
  onUndo: () => void;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (
    nodeId: string,
    updater: (node: PedigreeNode) => PedigreeNode,
    opts?: { skipHistory?: boolean },
  ) => void;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onClearUnaskedSiblings: (sourceId: string) => void;
  onAddSibling: (sourceId: string, sex: "female" | "male") => void;
  onAddChild: (sourceId: string, sex?: PedigreeNode["type"]) => void;
  onSkipQuestion: (questionId: string) => void;
  onResetSkipped: () => void;
  onOpenAdvanced: () => void;
  onOpenRiskPanel?: () => void;
  onOpenExportModal?: () => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
}

/**
 * Fixed bottom-center Studio Flight Deck: keeps WAI-ARIA mode switching,
 * progress, active Listen controls, capture-phase Sweep 1-4/S hotkeys,
 * and the Clinical Summary Finale inside permanent thumb reach.
 */
export function InterviewFlightDeck({
  sideBySide = true,
  branchMap,
  onTrace,
  canvas,
  mode,
  selectedNode,
  selectedPair = null,
  onLinkCouple,
  onSelectPair,
  onSetUnionStatus,
  onOpenLoom,
  onAddPairChild,
  onClearSelection,
  autoLabels,
  answeredCount,
  totalCount,
  activeQuestion,
  sweepTargetNode,
  skippedCount,
  undoNotice,
  canUndo,
  onModeChange,
  onNextQuestion,
  onUndo,
  onSelectNode,
  onUpdateNode,
  onUpdateCanvas,
  onClearUnaskedSiblings,
  onAddSibling,
  onAddChild,
  onSkipQuestion,
  onResetSkipped,
  onOpenAdvanced,
  onOpenRiskPanel,
  onOpenExportModal,
  onMarkAsTwins,
  onUnmarkTwins,
}: InterviewFlightDeckProps) {
  useEffect(() => {
    if (deckRef.current) deckRef.current.scrollTop = 0;
  }, [mode, selectedNode?.id]);
  const [arabic, setArabic] = useState(false);
  const deckRef = useRef<HTMLDivElement>(null);
  const pct = totalCount > 0 ? Math.min(100, Math.round((answeredCount / totalCount) * 100)) : 0;

  useEffect(() => {
    if (mode !== "sweep" || !activeQuestion || !sweepTargetNode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) {
        return;
      }
      if (t && typeof t.closest === "function" && t.closest('[role="dialog"], [data-radix-popper-content-wrapper]')) {
        return;
      }

      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        e.stopPropagation();
        onSkipQuestion(activeQuestion.id);
        return;
      }
      const idx = ["1", "2", "3", "4", "5"].indexOf(e.key);
      if (idx === -1) return;

      const sweepCard = deckRef.current?.querySelector('[data-testid="sweep-card"]');
      if (!sweepCard) return;
      const answerButtons = Array.from(sweepCard.querySelectorAll("button")).filter(
        (btn) => btn.getAttribute("data-testid") !== "sweep-action-skip",
      );
      const targetBtn = answerButtons[idx];
      if (targetBtn) {
        e.preventDefault();
        e.stopPropagation();
        targetBtn.click();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mode, activeQuestion, sweepTargetNode, onSkipQuestion]);

  const showSweepFinale = mode === "sweep" && !activeQuestion && skippedCount === 0;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let nextMode: (typeof STUDIO_MODES)[number] | null = null;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const curIdx = STUDIO_MODES.indexOf(mode);
      const delta = e.key === "ArrowRight" ? 1 : -1;
      nextMode = STUDIO_MODES[(curIdx + delta + STUDIO_MODES.length) % STUDIO_MODES.length]!;
    } else if (e.key === "Home") {
      nextMode = STUDIO_MODES[0];
    } else if (e.key === "End") {
      nextMode = STUDIO_MODES[STUDIO_MODES.length - 1]!;
    }
    if (!nextMode) return;
    e.preventDefault();
    onModeChange(nextMode);
    deckRef.current?.querySelector<HTMLButtonElement>(`#interview-tab-${nextMode}`)?.focus();
  };

  return (
    <div
      ref={deckRef}
      data-family-panel="true"
      data-testid="interview-flight-deck"
      className={`@container col-start-2 row-start-2 row-span-2 min-w-0 shrink-0 rounded-xl bg-card px-4 ${
        sideBySide ? "min-[1180px]:max-h-full min-[1180px]:px-5 max-h-[45dvh]" : "max-h-[45dvh]"
      } pb-3 space-y-2 overflow-y-auto [&>div]:mx-auto [&>div]:max-w-[1000px]`}
      style={{ touchAction: "auto", overscrollBehavior: "contain" }}
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-0 bg-card">
        <div
          role="tablist"
          aria-label="Interview mode"
          onKeyDown={handleTabKeyDown}
          className="inline-flex flex-wrap gap-1"
        >
          {(
            [
              { id: "listen", label: "Build family", testId: "tab-family-listen" },
              { id: "sweep", label: "Questions", testId: "tab-family-sweep" },
              { id: "relations", label: "Relations", testId: "tab-family-relations" },
              { id: "summary", label: "Summary", testId: "tab-family-summary" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              id={`interview-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              aria-controls="interview-tabpanel"
              tabIndex={mode === tab.id ? 0 : -1}
              data-testid={tab.testId}
              onClick={() => onModeChange(tab.id)}
              className={`min-h-[44px] min-w-[44px] px-2 border-b-2 text-sm font-semibold transition-colors ${
                mode === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode !== "relations" && mode !== "summary" && !showSweepFinale && (
          <div className="flex flex-wrap items-center gap-2 @max-[600px]:w-full @max-[600px]:justify-between">
            {undoNotice && canUndo && (
              <button
                type="button"
                data-testid="button-interview-undo-toast"
                onClick={onUndo}
                className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-foreground text-background text-xs font-semibold flex items-center gap-1.5 active:scale-[0.97]"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{undoNotice} · Undo</span>
              </button>
            )}
            <span
              data-testid="family-sweep-progress"
              className="text-xs font-medium text-muted-foreground tabular-nums"
            >
              {answeredCount} of {totalCount} asked
            </span>
            <button
              type="button"
              data-testid="button-next-question"
              onClick={activeQuestion || skippedCount ? onNextQuestion : () => onModeChange("summary")}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-full text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
            >
              {activeQuestion ? "Next question →" : skippedCount ? "Review skipped" : "View summary"}
            </button>
          </div>
        )}
      </div>

      <div className="h-0.5 w-full bg-muted overflow-hidden">
        <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>

      <div id="interview-tabpanel" role="tabpanel" aria-labelledby={`interview-tab-${mode}`}>
        {mode === "relations" && (
          <RelationsTab
            onTrace={onTrace}
            canvas={canvas}
            autoLabels={autoLabels}
            selectedNode={selectedNode}
            selectedPair={selectedPair}
            onSelectNode={onSelectNode}
            onSelectPair={onSelectPair}
            onOpenPairActions={onLinkCouple ? () => onModeChange("listen") : undefined}
            arabic={arabic}
            toggle={() => setArabic((v) => !v)}
          />
        )}
        {mode === "listen" && selectedNode && (
          <InterviewListenDeck
            key={selectedNode.id}
            canvas={canvas}
            selectedNode={selectedNode}
            autoLabel={autoLabels.get(selectedNode.id)}
            onUpdateNode={onUpdateNode}
            onUpdateCanvas={onUpdateCanvas}
            onSelectNode={onSelectNode}
            onClearUnaskedSiblings={onClearUnaskedSiblings}
            onOpenAdvanced={onOpenAdvanced}
            onMarkAsTwins={onMarkAsTwins}
            onUnmarkTwins={onUnmarkTwins}
          />
        )}

        {mode === "listen" && !selectedNode && selectedPair && onLinkCouple && (
          <InterviewPairDeck
            canvas={canvas}
            pair={selectedPair}
            autoLabels={autoLabels}
            onLinkCouple={onLinkCouple}
            onShowPaths={() => onModeChange("relations")}
            onClearSelection={() => onClearSelection?.()}
            onSetUnionStatus={onSetUnionStatus}
            onOpenLoom={onOpenLoom}
            onAddChild={onAddPairChild}
            onMarkAsTwins={onMarkAsTwins}
            onUnmarkTwins={onUnmarkTwins}
          />
        )}

        {mode === "listen" && !selectedNode && !(selectedPair && onLinkCouple) && (
          <div className="flex items-center justify-between gap-2 py-1 text-xs text-muted-foreground">
            <span>
              Select a person to add relatives or record their answers. Shift-click (or long-press on a tablet) a second
              person to link them, mark twins or see how they&rsquo;re related.
            </span>
            <button
              type="button"
              data-testid="button-family-advanced"
              onClick={onOpenAdvanced}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full border border-border bg-card text-foreground font-medium hover:bg-accent"
            >
              Advanced
            </button>
          </div>
        )}

        {mode === "sweep" && !showSweepFinale && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Family questions</span>
              <button
                type="button"
                lang="ar"
                aria-pressed={arabic}
                onClick={() => setArabic(!arabic)}
                className="flex min-h-11 items-center gap-2 rounded-full border px-3 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                <Languages size={17} />
                العربية
              </button>
            </div>
            {arabic && activeQuestion && <QuestionTranslation canvas={canvas} question={activeQuestion} />}
            <SweepCard
              question={activeQuestion}
              targetNode={sweepTargetNode}
              skippedCount={skippedCount}
              onUpdateNode={onUpdateNode}
              onAddSibling={onAddSibling}
              onAddChild={onAddChild}
              onSkip={onSkipQuestion}
              onResetSkipped={onResetSkipped}
            />
            {activeQuestion && (
              <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
                <span>
                  Shortcuts: {activeQuestion.kind === "sibship" || activeQuestion.kind === "children" ? "1–5" : "1–4"}{" "}
                  answer · S skip
                </span>
                <button
                  type="button"
                  data-testid="button-jump-summary"
                  onClick={() => onModeChange("summary")}
                  className="min-h-[44px] min-w-[44px] px-2 text-xs font-medium text-primary hover:underline"
                >
                  View Summary ▸
                </button>
              </div>
            )}
          </div>
        )}

        {(mode === "summary" || showSweepFinale) && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Interview summary</span>
              <button
                type="button"
                lang="ar"
                aria-pressed={arabic}
                onClick={() => setArabic(!arabic)}
                className="flex min-h-11 items-center gap-2 rounded-full border px-3 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                <Languages size={17} />
                العربية
              </button>
            </div>
            {branchMap && <BranchLegend map={branchMap} arabic={arabic} />}
            <InterviewSummaryFinale
              canvas={canvas}
              skippedCount={skippedCount}
              onReviewSkipped={() => {
                onResetSkipped();
                onModeChange("sweep");
              }}
              onOpenRiskPanel={onOpenRiskPanel}
              onOpenExportModal={onOpenExportModal}
            />
            <InterviewReview
              review={branchMap?.review}
              canvas={canvas}
              arabic={arabic}
              autoLabels={autoLabels}
              onModeChange={onModeChange}
              onSelectNode={onSelectNode}
              onUpdateNode={onUpdateNode}
              onResetSkipped={onResetSkipped}
            />
          </div>
        )}
      </div>
    </div>
  );
}
