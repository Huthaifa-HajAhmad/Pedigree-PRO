import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CoupleRelationshipKind } from "@/features/pedigree-editor/utils/consanguinity-builder";

const RELATIONSHIP_CHOICES: Array<{ kind: CoupleRelationshipKind; label: string; fBadge: string }> = [
  { kind: "first_cousins", label: "First cousins", fBadge: "F = 1/16" },
  { kind: "second_cousins", label: "Second cousins", fBadge: "F = 1/64" },
  { kind: "double_first_cousins", label: "Double first cousins", fBadge: "F = 1/8" },
  { kind: "uncle_niece", label: "Uncle–niece / Aunt–nephew", fBadge: "F = 1/8" },
  { kind: "not_sure", label: "Not sure", fBadge: "Double line" },
];

function AncestorPair({ x }: { x: number }) {
  return (
    <g transform={"translate(" + x + " 6)"} stroke="currentColor" className="fill-popover">
      <path d="M-4 0H4M0 0V7" fill="none" />
      <rect x="-10" y="-3" width="6" height="6" />
      <circle cx="7" cy="0" r="3" />
    </g>
  );
}
export function LoopDiagramIcon({ kind }: { kind: CoupleRelationshipKind }) {
  const double = kind === "double_first_cousins";
  const second = kind === "second_cousins";
  const unknown = kind === "not_sure";
  const avuncular = kind === "uncle_niece";
  const bottom = unknown ? 24 : second ? 46 : 38;
  const left = avuncular ? 23 : bottom;
  return (
    <svg
      aria-hidden="true"
      className="shrink-0 text-primary"
      width={64}
      height={52}
      viewBox="0 0 64 52"
      fill="none"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {!unknown && (
        <g stroke="currentColor">
          {double ? (
            <>
              <AncestorPair x={16} />
              <AncestorPair x={48} />
              <path d="M5 22V13H16L40 22M59 22V13H48L24 22" />
              <path d="M5 22H24M40 22H59M14 22V34M50 22V34" />
              {[5, 24, 40, 59].map((x) => (
                <circle key={x} cx={x} cy={22} r={3} className="fill-popover" />
              ))}
            </>
          ) : (
            <>
              <AncestorPair x={32} />
              <path d={`M14 ${left - 4}V13H50V${bottom - 4}`} />
              {!avuncular && <rect x="11" y="19" width="6" height="6" className="fill-popover" />}
              <circle cx="50" cy="22" r="3" className="fill-popover" />
              {second && (
                <>
                  <circle cx="14" cy="33" r="3" className="fill-popover" />
                  <rect x="47" y="30" width="6" height="6" className="fill-popover" />
                </>
              )}
            </>
          )}
        </g>
      )}
      <g className="stroke-foreground">
        <path d={`M18 ${left - 1.6}L46 ${bottom - 1.6}M18 ${left + 1.6}L46 ${bottom + 1.6}`} />
        <rect x="10" y={left - 4} width="8" height="8" />
        <circle cx={50} cy={bottom} r="4" />
      </g>
    </svg>
  );
}
function ChoiceList({ onPick }: { onPick: (kind: CoupleRelationshipKind) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-foreground">Couple relationship</div>
      {RELATIONSHIP_CHOICES.map((c) => (
        <button
          key={c.kind}
          type="button"
          aria-label={c.label}
          onClick={() => onPick(c.kind)}
          className="min-h-[44px] w-full px-3 rounded-md border border-border bg-card text-xs font-medium flex items-center justify-between gap-2 text-left hover:bg-accent"
        >
          <span className="flex items-center gap-2">
            <LoopDiagramIcon kind={c.kind} />
            <span>{c.label}</span>
          </span>
          <span aria-hidden="true" className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
            {c.fBadge}
          </span>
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
