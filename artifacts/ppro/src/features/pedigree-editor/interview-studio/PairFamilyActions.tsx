import { Baby, Heart, HeartCrack, HeartOff, Link2 } from "lucide-react";
import type { PairDescription, UnionStatus } from "./pair-actions";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface PairFamilyActionsProps {
  aId: string;
  bId: string;
  description: PairDescription;
  onSetUnionStatus?: (aId: string, bId: string, status: UnionStatus) => void;
  onOpenLoom?: (aId: string, bId: string) => void;
  onAddChild?: (sourceId: string, sex: PedigreeNode["type"], otherPartnerId: string) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
}

const STATUSES: ReadonlyArray<{ id: UnionStatus; label: string; icon: typeof Heart }> = [
  { id: "couple", label: "Together", icon: Heart },
  { id: "separated", label: "Separated", icon: HeartOff },
  { id: "divorced", label: "Divorced", icon: HeartCrack },
];

const CHILDREN: ReadonlyArray<{ sex: PedigreeNode["type"]; label: string }> = [
  { sex: "male", label: "Son" },
  { sex: "female", label: "Daughter" },
  { sex: "unknown", label: "Child, sex unknown" },
];

const chip =
  "flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary";

/**
 * What a clinician usually records next about two people: how a couple is
 * doing, how partners are related, their children, or whether siblings are twins.
 */
export function PairFamilyActions({
  aId,
  bId,
  description,
  onSetUnionStatus,
  onOpenLoom,
  onAddChild,
  onMarkAsTwins,
  onUnmarkTwins,
}: PairFamilyActionsProps) {
  const { partners, unionType, kinship, fullSiblings, twinType, oppositeSex } = description;
  return (
    <div className="space-y-3">
      {partners && unionType === "consanguinity" && (
        <p className="text-xs text-muted-foreground">
          Consanguineous union, drawn with a double line. It stays double whatever their current status.
        </p>
      )}

      {partners && unionType !== "consanguinity" && onSetUnionStatus && (
        <div role="group" aria-label="Couple status" className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs font-medium text-muted-foreground">Couple status</span>
          {STATUSES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={unionType === id}
              data-testid={`union-status-${id}`}
              onClick={() => onSetUnionStatus(aId, bId, id)}
              className={chip}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}

      {partners && kinship === 0 && onOpenLoom && (
        <button type="button" data-testid="button-pair-loom" onClick={() => onOpenLoom(aId, bId)} className={chip}>
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Set how they&rsquo;re related
        </button>
      )}

      {partners && onAddChild && (
        <div role="group" aria-label="Add their child" className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs font-medium text-muted-foreground">Add their child</span>
          {CHILDREN.map(({ sex, label }) => (
            <button
              key={sex}
              type="button"
              data-testid={`pair-add-child-${sex}`}
              onClick={() => onAddChild(aId, sex, bId)}
              className={chip}
            >
              <Baby className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}

      {fullSiblings && onMarkAsTwins && (
        <div role="group" aria-label="Twins" className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs font-medium text-muted-foreground">Twins</span>
          <button
            type="button"
            data-testid="pair-twins-m"
            aria-pressed={twinType === "m"}
            disabled={oppositeSex}
            title={oppositeSex ? "Identical (monozygotic) twins share the same biological sex" : undefined}
            onClick={() => onMarkAsTwins([aId, bId], "m")}
            className={chip}
          >
            Identical
          </button>
          <button
            type="button"
            data-testid="pair-twins-d"
            aria-pressed={twinType === "d"}
            onClick={() => onMarkAsTwins([aId, bId], "d")}
            className={chip}
          >
            Fraternal
          </button>
          {twinType && onUnmarkTwins && (
            <button
              type="button"
              data-testid="pair-twins-clear"
              onClick={() => onUnmarkTwins([aId, bId])}
              className={chip}
            >
              Not twins
            </button>
          )}
          {oppositeSex && (
            <span className="w-full text-xs text-muted-foreground">
              Identical twins share the same biological sex, so only fraternal applies.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
