import { PopoverStepBody } from "./RelationshipPromptSteps";
import { useRelationshipModal } from "./use-relationship-modal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { MoveHandle } from "@/features/pedigree-editor/interview-studio/MoveHandle";

export interface RelationshipModalPopoverProps {
  canvas: CanvasData;
  node: PedigreeNode;
  partner: PedigreeNode;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
}

export function RelationshipModalPopover({ canvas, node, partner, onUpdateCanvas }: RelationshipModalPopoverProps) {
  const {
    open,
    pendingKind,
    olderPartnerId,
    sideTargetId,
    errorReason,
    handleOpenChange,
    handleChoice,
    handleOlderSelected,
    commit,
  } = useRelationshipModal(canvas, node.id, partner.id, onUpdateCanvas);
  const isPartnerSide = sideTargetId === partner.id;
  const sideTargetLabel = (isPartnerSide ? partner : node).label;
  const sideTargetFallback = isPartnerSide ? "the partner" : "this person";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={`button-how-related-${partner.id}`}
          className="min-h-[44px] w-full px-3 rounded-md border border-border bg-card text-xs font-medium text-left hover:bg-accent"
        >
          How are they related? ({partner.label || partner.type})
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3 space-y-2" onKeyDown={(e) => e.stopPropagation()}>
        <MoveHandle label="relationship options" />
        {errorReason && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
          >
            {errorReason}
          </div>
        )}
        <PopoverStepBody
          pendingKind={pendingKind}
          olderPartnerId={olderPartnerId}
          sideTargetLabel={sideTargetLabel}
          sideTargetFallback={sideTargetFallback}
          node={node}
          partner={partner}
          onPickChoice={handleChoice}
          onPickOlder={handleOlderSelected}
          onPickSide={(side) => commit(pendingKind!, { ...(olderPartnerId ? { olderPartnerId } : {}), side })}
        />
      </PopoverContent>
    </Popover>
  );
}
