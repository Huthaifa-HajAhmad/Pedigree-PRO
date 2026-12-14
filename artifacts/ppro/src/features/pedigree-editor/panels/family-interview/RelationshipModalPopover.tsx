import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import {
  analyzeCoupleLineage,
  applyCoupleRelationship,
  type CoupleRelationshipKind,
  type CoupleRelationshipOptions,
} from "@/features/pedigree-editor/utils/consanguinity-builder";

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

export function RelationshipModalPopover({ canvas, node, partner, onUpdateCanvas }: RelationshipModalPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pendingKind, setPendingKind] = useState<CoupleRelationshipKind | null>(null);
  const [selectedSide, setSelectedSide] = useState<"maternal" | "paternal" | undefined>(undefined);

  const analysis = analyzeCoupleLineage(canvas, node.id, partner.id);

  const commit = (kind: CoupleRelationshipKind, opts: CoupleRelationshipOptions = {}) => {
    onUpdateCanvas((prev) => applyCoupleRelationship(prev, node.id, partner.id, kind, opts));
    setPendingKind(null);
    setSelectedSide(undefined);
    setOpen(false);
  };

  const handleChoice = (kind: CoupleRelationshipKind) => {
    if (kind === "not_sure" || kind === "double_first_cousins") {
      commit(kind);
      return;
    }
    if (kind === "uncle_niece") {
      if (analysis.needsSideFollowUp || analysis.needsOlderGenFollowUp) {
        setPendingKind(kind);
        setSelectedSide(analysis.inferredSide);
        return;
      }
      commit(kind);
      return;
    }
    if (analysis.needsSideFollowUp) {
      setPendingKind(kind);
      return;
    }
    commit(kind);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setPendingKind(null);
          setSelectedSide(undefined);
        }
      }}
    >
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
        {!pendingKind ? (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-foreground">Couple relationship</div>
            {RELATIONSHIP_CHOICES.map((c) => (
              <button
                key={c.kind}
                type="button"
                onClick={() => handleChoice(c.kind)}
                className="min-h-[44px] w-full px-3 rounded-md border border-border bg-card text-xs font-medium text-left hover:bg-accent"
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {analysis.needsSideFollowUp && !selectedSide ? (
              <>
                <div className="text-xs font-semibold text-foreground">Through which side?</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      pendingKind === "uncle_niece" && analysis.needsOlderGenFollowUp
                        ? setSelectedSide("maternal")
                        : commit(pendingKind, { side: "maternal" })
                    }
                    className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
                  >
                    Mother&apos;s side
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pendingKind === "uncle_niece" && analysis.needsOlderGenFollowUp
                        ? setSelectedSide("paternal")
                        : commit(pendingKind, { side: "paternal" })
                    }
                    className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
                  >
                    Father&apos;s side
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-foreground">Who is the older generation?</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => commit(pendingKind, { side: selectedSide, olderPartnerId: node.id })}
                    className="min-h-[44px] px-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
                  >
                    {node.label || "This person"}
                  </button>
                  <button
                    type="button"
                    onClick={() => commit(pendingKind, { side: selectedSide, olderPartnerId: partner.id })}
                    className="min-h-[44px] px-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
                  >
                    {partner.label || "Partner"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
