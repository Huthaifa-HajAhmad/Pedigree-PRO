import { SlidersHorizontal } from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { PersonRow } from "./PersonRow";
import { countParents, getPartnersForNode, getSiblingsForNode } from "./panel-helpers";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { FamilyBlock } from "@/features/pedigree-editor/utils/interview-mutations";

const EMPTY_NODES: PedigreeNode[] = [];
const EMPTY_CHIPS: NonNullable<CanvasData["familyFeatureChips"]> = [];

function EmptyBlocksFallback({
  mode,
  selectedCount,
  onOpenAdvanced,
}: {
  mode: "listen" | "sweep";
  selectedCount: number;
  onOpenAdvanced: () => void;
}) {
  return (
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
  );
}

export interface FamilyBlockListProps {
  mode: "listen" | "sweep";
  blocks: FamilyBlock[];
  selectedCount: number;
  canvas?: CanvasData;
  autoLabels?: Map<string, string>;
  selectedIds?: Set<string>;
  bindRowRef: (nodeId: string) => (el: HTMLElement | null) => void;
  onSelectNode?: (nodeId: string) => void;
  onUpdateNode?: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAddSibling?: (sourceId: string, sex: "female" | "male") => void;
  onAddChild?: (sourceId: string, sex?: PedigreeNode["type"], otherPartnerId?: string) => void;
  onAddPartner?: (sourceId: string) => void;
  onAddParents?: (sourceId: string) => void;
  onOpenAdvanced: () => void;
  renderFeaturesSlot?: (node: PedigreeNode) => ReactNode;
  renderMoreSlot?: (node: PedigreeNode) => ReactNode;
}

export function FamilyBlockList({
  mode,
  blocks,
  selectedCount,
  canvas,
  autoLabels,
  selectedIds,
  bindRowRef,
  onSelectNode,
  onUpdateNode,
  onUpdateCanvas,
  onMarkAsTwins,
  onUnmarkTwins,
  onAddSibling,
  onAddChild,
  onAddPartner,
  onAddParents,
  onOpenAdvanced,
  renderFeaturesSlot,
  renderMoreSlot,
}: FamilyBlockListProps) {
  const handleSelect = useCallback((id: string) => onSelectNode?.(id), [onSelectNode]);
  const handleUpdateNode = useCallback(
    (id: string, updater: (node: PedigreeNode) => PedigreeNode) => onUpdateNode?.(id, updater),
    [onUpdateNode],
  );
  const handleAddSibling = useCallback((id: string, sex: "female" | "male") => onAddSibling?.(id, sex), [onAddSibling]);
  const handleAddChild = useCallback(
    (id: string, sex?: PedigreeNode["type"], pid?: string) => onAddChild?.(id, sex, pid),
    [onAddChild],
  );
  const handleAddPartner = useCallback((id: string) => onAddPartner?.(id), [onAddPartner]);
  const handleAddParents = useCallback((id: string) => onAddParents?.(id), [onAddParents]);

  if (blocks.length === 0) {
    return <EmptyBlocksFallback mode={mode} selectedCount={selectedCount} onOpenAdvanced={onOpenAdvanced} />;
  }

  return (
    <>
      {blocks.map((block) => (
        <section key={block.key} className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            {block.title}
          </h3>
          <div className="space-y-1.5">
            {block.items.map(({ node, roleLabel }) => {
              const expanded = Boolean(selectedIds?.has(node.id));
              return (
                <PersonRow
                  key={node.id}
                  node={node}
                  roleLabel={roleLabel}
                  autoLabel={autoLabels?.get(node.id)}
                  expanded={expanded}
                  canvas={expanded ? canvas : undefined}
                  partners={expanded && canvas ? getPartnersForNode(canvas, node.id) : EMPTY_NODES}
                  siblings={expanded && canvas ? getSiblingsForNode(canvas, node.id) : EMPTY_NODES}
                  parentCount={expanded && canvas ? countParents(canvas, node.id) : 0}
                  familyFeatureChips={canvas?.familyFeatureChips ?? EMPTY_CHIPS}
                  rowRef={bindRowRef(node.id)}
                  onSelect={handleSelect}
                  onUpdateNode={handleUpdateNode}
                  onUpdateCanvas={onUpdateCanvas}
                  onMarkAsTwins={onMarkAsTwins}
                  onUnmarkTwins={onUnmarkTwins}
                  onAddSibling={handleAddSibling}
                  onAddChild={handleAddChild}
                  onAddPartner={handleAddPartner}
                  onAddParents={handleAddParents}
                  onOpenAdvanced={onOpenAdvanced}
                  featuresSlot={expanded ? renderFeaturesSlot?.(node) : undefined}
                  moreSlot={expanded ? renderMoreSlot?.(node) : undefined}
                />
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
