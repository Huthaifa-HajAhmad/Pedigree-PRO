import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CoupleRelationshipKind } from "@/features/pedigree-editor/utils/consanguinity-builder";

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

function SidePrompt({
  ownerLabel,
  ownerFallback = "the partner",
  onPick,
}: {
  ownerLabel?: string;
  ownerFallback?: string;
  onPick: (side: "maternal" | "paternal") => void;
}) {
  const displayOwner = ownerLabel?.trim() || ownerFallback;
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-foreground">
        Through {displayOwner}&apos;s mother&apos;s or father&apos;s side?
      </div>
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

export interface PopoverStepBodyProps {
  pendingKind: CoupleRelationshipKind | null;
  olderPartnerId: string | undefined;
  sideTargetLabel?: string;
  sideTargetFallback?: string;
  node: PedigreeNode;
  partner: PedigreeNode;
  onPickChoice: (kind: CoupleRelationshipKind) => void;
  onPickOlder: (olderId: string) => void;
  onPickSide: (side: "maternal" | "paternal") => void;
}

/** Renders the active prompt step for specifying a couple's biological relationship. */
export function PopoverStepBody({
  pendingKind,
  olderPartnerId,
  sideTargetLabel,
  sideTargetFallback,
  node,
  partner,
  onPickChoice,
  onPickOlder,
  onPickSide,
}: PopoverStepBodyProps) {
  if (!pendingKind) return <ChoiceList onPick={onPickChoice} />;
  if (pendingKind === "uncle_niece" && !olderPartnerId) {
    return <OlderGenPrompt node={node} partner={partner} onPick={onPickOlder} />;
  }
  return <SidePrompt ownerLabel={sideTargetLabel} ownerFallback={sideTargetFallback} onPick={onPickSide} />;
}
