import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import {
  tryApplyCoupleRelationship,
  type CoupleRelationshipKind,
  type CoupleRelationshipOptions,
} from "@/features/pedigree-editor/utils/consanguinity-builder";
import { analyzeCoupleLineage, analyzePartnerSide } from "@/features/pedigree-editor/utils/consanguinity-lineage";

export interface RelationshipModalPopoverProps {
  canvas: CanvasData;
  node: PedigreeNode;
  partner: PedigreeNode;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
}

const RELATIONSHIP_CHOICES: Array<{ kind: CoupleRelationshipKind; label: string }> = [
  { kind: "first_cousins", label: "First cousins" },
  { kind: "second_cousins", label: "Second cousins" },
  { kind: "double_first_cousins", label: "Double first cousins" },
  { kind: "uncle_niece", label: "Uncle–niece / Aunt–nephew" },
  { kind: "not_sure", label: "Not sure" },
];

function ChoiceList({ onPick }: { onPick: (kind: CoupleRelationshipKind) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-foreground">Couple relationship</div>
      {RELATIONSHIP_CHOICES.map((c) => (
        <button
          key={c.kind}
          type="button"
          onClick={() => onPick(c.kind)}
          className="min-h-[44px] w-full px-3 rounded-md border border-border bg-card text-xs font-medium text-left hover:bg-accent"
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

function OlderGenPrompt({
  node,
  partner,
  onPick,
}: {
  node: PedigreeNode;
  partner: PedigreeNode;
  onPick: (olderId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-foreground">Who is the older generation?</div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onPick(node.id)}
          className="min-h-[44px] px-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          {node.label || "This person"}
        </button>
        <button
          type="button"
          onClick={() => onPick(partner.id)}
          className="min-h-[44px] px-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          {partner.label || "Partner"}
        </button>
      </div>
    </div>
  );
}

function SidePrompt({ onPick }: { onPick: (side: "maternal" | "paternal") => void }) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-foreground">Through which side?</div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onPick("maternal")}
          className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          Mother&apos;s side
        </button>
        <button
          type="button"
          onClick={() => onPick("paternal")}
          className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          Father&apos;s side
        </button>
      </div>
    </div>
  );
}

function PopoverStepBody({
  pendingKind,
  olderPartnerId,
  node,
  partner,
  onPickChoice,
  onPickOlder,
  onPickSide,
}: {
  pendingKind: CoupleRelationshipKind | null;
  olderPartnerId: string | undefined;
  node: PedigreeNode;
  partner: PedigreeNode;
  onPickChoice: (kind: CoupleRelationshipKind) => void;
  onPickOlder: (olderId: string) => void;
  onPickSide: (side: "maternal" | "paternal") => void;
}) {
  if (!pendingKind) return <ChoiceList onPick={onPickChoice} />;
  if (pendingKind === "uncle_niece" && !olderPartnerId) {
    return <OlderGenPrompt node={node} partner={partner} onPick={onPickOlder} />;
  }
  return <SidePrompt onPick={onPickSide} />;
}

function useRelationshipModal(
  canvas: CanvasData,
  nodeId: string,
  partnerId: string,
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void,
) {
  const [open, setOpen] = useState(false);
  const [pendingKind, setPendingKind] = useState<CoupleRelationshipKind | null>(null);
  const [olderPartnerId, setOlderPartnerId] = useState<string | undefined>(undefined);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const analysis = analyzeCoupleLineage(canvas, nodeId, partnerId);

  const commit = (kind: CoupleRelationshipKind, opts: CoupleRelationshipOptions = {}) => {
    const preview = tryApplyCoupleRelationship(canvas, nodeId, partnerId, kind, opts);
    if (!preview.ok) {
      setErrorReason(preview.reason);
      setPendingKind(null);
      setOlderPartnerId(undefined);
      return;
    }
    onUpdateCanvas((prev) => tryApplyCoupleRelationship(prev, nodeId, partnerId, kind, opts).canvas);
    setPendingKind(null);
    setOlderPartnerId(undefined);
    setErrorReason(null);
    setOpen(false);
  };

  const handleOlderSelected = (chosenOlderId: string, setPending = false) => {
    const youngerId = chosenOlderId === nodeId ? partnerId : nodeId;
    const sideInfo = analyzePartnerSide(canvas, youngerId);
    if (sideInfo.unambiguous && sideInfo.side) {
      return commit("uncle_niece", { olderPartnerId: chosenOlderId, side: sideInfo.side });
    }
    setOlderPartnerId(chosenOlderId);
    if (setPending) setPendingKind("uncle_niece");
  };

  const handleChoice = (kind: CoupleRelationshipKind) => {
    setErrorReason(null);
    if (kind === "not_sure" || kind === "double_first_cousins") return commit(kind);
    if (kind !== "uncle_niece") return analysis.needsSideFollowUp ? setPendingKind(kind) : commit(kind);
    if (!analysis.needsOlderGenFollowUp && analysis.inferredOlderPartnerId) {
      return handleOlderSelected(analysis.inferredOlderPartnerId, true);
    }
    setOlderPartnerId(undefined);
    setPendingKind("uncle_niece");
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setPendingKind(null);
      setOlderPartnerId(undefined);
      setErrorReason(null);
    }
  };

  return {
    open,
    pendingKind,
    olderPartnerId,
    errorReason,
    handleOpenChange,
    handleChoice,
    handleOlderSelected,
    commit,
  };
}

export function RelationshipModalPopover({ canvas, node, partner, onUpdateCanvas }: RelationshipModalPopoverProps) {
  const {
    open,
    pendingKind,
    olderPartnerId,
    errorReason,
    handleOpenChange,
    handleChoice,
    handleOlderSelected,
    commit,
  } = useRelationshipModal(canvas, node.id, partner.id, onUpdateCanvas);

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
          node={node}
          partner={partner}
          onPickChoice={handleChoice}
          onPickOlder={(id) => handleOlderSelected(id)}
          onPickSide={(side) => commit(pendingKind!, { ...(olderPartnerId ? { olderPartnerId } : {}), side })}
        />
      </PopoverContent>
    </Popover>
  );
}
