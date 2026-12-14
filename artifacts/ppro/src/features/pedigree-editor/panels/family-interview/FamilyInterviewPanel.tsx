import { PanelLeftClose, SlidersHorizontal } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorState } from "@/features/pedigree-editor/context/types";
import { deriveFamilyBlocks } from "@/features/pedigree-editor/utils/interview-mutations";
import { PersonRow } from "./PersonRow";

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
  children?: React.ReactNode;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function getPartnersForNode(canvas: CanvasData, nodeId: string): PedigreeNode[] {
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const result: PedigreeNode[] = [];
  for (const edge of canvas.edges) {
    if (!COUPLE_TYPES.has(edge.type)) continue;
    const pid = edge.sourceId === nodeId ? edge.targetId : edge.targetId === nodeId ? edge.sourceId : null;
    if (pid && !result.some((n) => n.id === pid)) {
      const partner = byId.get(pid);
      if (partner) result.push(partner);
    }
  }
  return result;
}

function countParents(canvas: CanvasData, nodeId: string): number {
  return canvas.edges.filter((e) => e.type === "parent-child" && e.targetId === nodeId).length;
}

function getSiblingsForNode(canvas: CanvasData, nodeId: string): PedigreeNode[] {
  const parentIds = canvas.edges
    .filter((e) => e.type === "parent-child" && e.targetId === nodeId)
    .map((e) => e.sourceId);
  if (parentIds.length === 0) return [];
  const sibIds = new Set<string>();
  for (const e of canvas.edges) {
    if (e.type === "parent-child" && parentIds.includes(e.sourceId) && e.targetId !== nodeId) {
      sibIds.add(e.targetId);
    }
  }
  return canvas.nodes.filter((n) => sibIds.has(n.id));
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
  canvas,
  nodes = [],
  autoLabels,
  selectedIds,
  onSelectNode,
  onUpdateNode,
  onUpdateCanvas,
  onMarkAsTwins,
  onUnmarkTwins,
  onAddSibling,
  onAddChild,
  onAddPartner,
  onAddParents,
  renderFeaturesSlot,
  renderMoreSlot,
  answeredCount = 0,
  totalCount = 0,
  onNextQuestion,
  children,
}: FamilyInterviewPanelProps) {
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const selectedId = selectedIds && selectedIds.size === 1 ? [...selectedIds][0] : undefined;

  const blocks = useMemo(() => {
    if (canvas) return deriveFamilyBlocks(canvas);
    if (nodes.length === 0) return [];
    return [
      { key: "extended" as const, title: "Family", items: nodes.map((n) => ({ node: n, roleLabel: n.label || n.id })) },
    ];
  }, [canvas, nodes]);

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

        <div className="flex-1 overflow-y-auto p-3 space-y-4" style={{ overscrollBehavior: "contain" }}>
          {children}
          {blocks.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {mode === "listen"
                  ? "Record relatives and clinical features in any order as the patient speaks."
                  : "Step through unasked relatives in clinical counseling order."}
              </p>
              {selectedCount > 0 && (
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
          ) : (
            blocks.map((block) => (
              <section key={block.key} className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                  {block.title}
                </h3>
                <div className="space-y-1.5">
                  {block.items.map(({ node, roleLabel }) => (
                    <PersonRow
                      key={node.id}
                      node={node}
                      roleLabel={roleLabel}
                      autoLabel={autoLabels?.get(node.id)}
                      expanded={Boolean(selectedIds?.has(node.id))}
                      partners={canvas ? getPartnersForNode(canvas, node.id) : []}
                      siblings={canvas ? getSiblingsForNode(canvas, node.id) : []}
                      parentCount={canvas ? countParents(canvas, node.id) : 0}
                      familyFeatureChips={canvas?.familyFeatureChips ?? []}
                      rowRef={(el) => {
                        if (el) rowRefs.current.set(node.id, el);
                        else rowRefs.current.delete(node.id);
                      }}
                      onSelect={(id) => onSelectNode?.(id)}
                      onUpdateNode={(id, updater) => onUpdateNode?.(id, updater)}
                      onUpdateCanvas={onUpdateCanvas}
                      onMarkAsTwins={onMarkAsTwins}
                      onUnmarkTwins={onUnmarkTwins}
                      onAddSibling={(id, sex) => onAddSibling?.(id, sex)}
                      onAddChild={(id, sex, pid) => onAddChild?.(id, sex, pid)}
                      onAddPartner={(id) => onAddPartner?.(id)}
                      onAddParents={(id) => onAddParents?.(id)}
                      onOpenAdvanced={onOpenAdvanced}
                      featuresSlot={renderFeaturesSlot?.(node)}
                      moreSlot={renderMoreSlot?.(node)}
                    />
                  ))}
                </div>
              </section>
            ))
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
