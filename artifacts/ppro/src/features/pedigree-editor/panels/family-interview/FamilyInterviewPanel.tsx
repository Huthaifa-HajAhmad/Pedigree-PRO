import { useEffect, useRef } from "react";
import { PanelLeftClose, SlidersHorizontal } from "lucide-react";
import type React from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorState } from "@/features/pedigree-editor/context/types";

export interface WantsPropertiesPanelInput extends Pick<
  PedigreeEditorState,
  | "selectedIds"
  | "selectedAnnotationId"
  | "showRiskPanel"
  | "showValidation"
  | "showVersions"
  | "showSettings"
  | "editModalNodeId"
  | "familyPanelOpen"
  | "forcePropertiesPanel"
> {
  hasQuickSettingsTarget: boolean;
}

/**
 * Determines whether the right-hand PropertiesPanel should auto-open.
 * While the Family Interview panel is open, PropertiesPanel stays closed
 * unless the clinician explicitly clicks "Advanced" (`forcePropertiesPanel`).
 */
export function computeWantsPropertiesPanelOpen(input: WantsPropertiesPanelInput): boolean {
  const hasSelection = input.selectedIds.size > 0 || input.selectedAnnotationId !== null;
  if (!hasSelection) return false;
  if (
    input.showRiskPanel ||
    input.showValidation ||
    input.showVersions ||
    input.showSettings ||
    input.editModalNodeId ||
    input.hasQuickSettingsTarget
  ) {
    return false;
  }
  if (input.familyPanelOpen && !input.forcePropertiesPanel) {
    return false;
  }
  return true;
}

export interface FamilyInterviewPanelProps {
  open: boolean;
  mode: "listen" | "sweep";
  width: number;
  onResizeMouseDown: (e: React.MouseEvent) => void;
  onModeChange: (mode: "listen" | "sweep") => void;
  onClose: () => void;
  onOpenAdvanced: () => void;
  selectedCount: number;
  nodes?: PedigreeNode[];
  selectedIds?: Set<string>;
  onSelectNode?: (nodeId: string) => void;
  answeredCount?: number;
  totalCount?: number;
  onNextQuestion?: () => void;
  children?: React.ReactNode;
}

export function FamilyInterviewPanel({
  open,
  mode,
  width,
  onResizeMouseDown,
  onModeChange,
  onClose,
  onOpenAdvanced,
  selectedCount,
  nodes = [],
  selectedIds,
  onSelectNode,
  answeredCount = 0,
  totalCount = 0,
  onNextQuestion,
  children,
}: FamilyInterviewPanelProps) {
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const selectedId = selectedIds && selectedIds.size === 1 ? [...selectedIds][0] : undefined;

  useEffect(() => {
    if (!open || !selectedId) return;
    const el = rowRefs.current.get(selectedId);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest" });
    }
  }, [open, selectedId]);

  if (!open) return null;

  const pct = totalCount > 0 ? Math.min(100, Math.round((answeredCount / totalCount) * 100)) : 0;

  return (
    <aside
      data-family-panel="true"
      aria-label="Family Interview"
      className="absolute left-0 top-0 bottom-0 z-30 flex h-full select-none"
      style={{ width: `${width}px` }}
    >
      <div className="flex-1 h-full overflow-hidden bg-background border-r border-border shadow-[4px_0_12px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.08)] rounded-r-lg select-text flex flex-col">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border gap-2">
          <span className="text-sm font-semibold tracking-tight text-foreground">Family Interview</span>
          <button
            type="button"
            data-testid="button-close-family-panel"
            onClick={onClose}
            aria-label="Close family panel"
            title="Collapse family panel"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <div className="px-3 pt-2.5 pb-2 border-b border-border space-y-2">
          <div role="tablist" aria-label="Interview mode" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "listen"}
              data-testid="tab-family-listen"
              onClick={() => onModeChange("listen")}
              className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
                mode === "listen"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Listen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "sweep"}
              data-testid="tab-family-sweep"
              onClick={() => onModeChange("sweep")}
              className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
                mode === "sweep"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sweep
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground font-medium" data-testid="family-sweep-progress">
                {answeredCount} of {totalCount} asked
              </span>
              <button
                type="button"
                data-testid="button-next-question"
                onClick={onNextQuestion ?? (() => onModeChange("sweep"))}
                className="min-h-[44px] px-2 rounded text-primary font-semibold hover:bg-primary/10 transition-colors"
              >
                Next question ▸
              </button>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all duration-200" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ overscrollBehavior: "contain" }}>
          {children ?? (
            <div className="space-y-2">
              {nodes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {mode === "listen"
                    ? "Record relatives and clinical features in any order as the patient speaks."
                    : "Step through unasked relatives in clinical counseling order."}
                </p>
              ) : (
                nodes.map((node) => {
                  const isSelected = Boolean(selectedIds?.has(node.id));
                  return (
                    <div
                      key={node.id}
                      ref={(el) => {
                        if (el) rowRefs.current.set(node.id, el);
                        else rowRefs.current.delete(node.id);
                      }}
                      className={`rounded-md border transition-colors ${
                        isSelected ? "border-primary bg-primary/5" : "border-border bg-card"
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`family-row-${node.id}`}
                        onClick={() => onSelectNode?.(node.id)}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-medium"
                      >
                        <span className="truncate">{node.label || node.id}</span>
                        {node.isPlaceholder && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            not asked yet
                          </span>
                        )}
                      </button>
                      {isSelected && (
                        <div className="px-3 pb-2.5 pt-1 border-t border-border/60">
                          <button
                            type="button"
                            data-testid="button-family-advanced"
                            onClick={onOpenAdvanced}
                            className="min-h-[44px] w-full flex items-center justify-center gap-2 px-3 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Advanced properties
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {nodes.length === 0 && selectedCount > 0 && (
                <button
                  type="button"
                  data-testid="button-family-advanced"
                  onClick={onOpenAdvanced}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 px-3 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Advanced properties
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize family interview panel"
        className="w-1.5 h-full cursor-col-resize hover:bg-primary/20 active:bg-primary/40 transition-colors flex items-center justify-center flex-shrink-0 relative group"
        onMouseDown={onResizeMouseDown}
      >
        <div className="w-[2px] h-8 rounded bg-border group-hover:bg-primary/50 group-active:bg-primary" />
      </div>
    </aside>
  );
}
