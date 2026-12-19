import { AlertTriangle, HeartHandshake, Route, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { PairFamilyActions, type PairFamilyActionsProps } from "./PairFamilyActions";
import { PairRelationSummary, personName, type Pair } from "./PairRelationSummary";
import { getInterviewClinicalStatus } from "./interview-status";
import { usePairDescription } from "./usePairDescription";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { PedigreeSymbolGlyph } from "@/features/pedigree-editor/panels/family-interview/PedigreeSymbolGlyph";

export interface InterviewPairDeckProps extends Omit<PairFamilyActionsProps, "aId" | "bId" | "description"> {
  canvas: CanvasData;
  pair: Pair;
  autoLabels: Map<string, string>;
  onLinkCouple: (aId: string, bId: string) => void;
  onShowPaths: () => void;
  onClearSelection: () => void;
}

const UNION_LABEL: Record<string, string> = {
  couple: "Already partners",
  consanguinity: "Already partners",
  separated: "Linked as a couple · separated",
  divorced: "Linked as a couple · divorced",
};

/** Build-family body when exactly two people are selected. */
export function InterviewPairDeck({
  canvas,
  pair,
  autoLabels,
  onLinkCouple,
  onShowPaths,
  onClearSelection,
  ...familyActions
}: InterviewPairDeckProps) {
  const [a, b] = pair;
  const description = usePairDescription(canvas, a.id, b.id)!;
  const reasonId = useId();
  const statusRef = useRef<HTMLSpanElement>(null);
  const linkClickedRef = useRef(false);
  const consanguineous = description.kinshipLabel !== null || description.sharedAncestry;
  const linkLabel = consanguineous ? "Link as consanguineous couple" : "Link as a couple";
  // Full siblings can never be a couple; their useful action is twins, not a disabled link.
  const offerLink = !description.partners && !description.fullSiblings;
  const blocked = !description.canLink.ok;

  // The link button disappears once they are partners; keep keyboard focus on the
  // status that replaces it instead of letting it fall to <body>.
  useEffect(() => {
    if (description.partners && linkClickedRef.current) {
      linkClickedRef.current = false;
      statusRef.current?.focus();
    }
  }, [description.partners]);

  const clear = () => {
    onClearSelection();
    // The deck unmounts; return focus to the Build family tab.
    requestAnimationFrame(() => document.getElementById("interview-tab-listen")?.focus());
  };

  return (
    <div data-testid="interview-pair-deck" className="space-y-2.5 @max-[600px]:pt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          {pair.map((n) => (
            <span key={n.id} className="flex items-center gap-1.5">
              <PedigreeSymbolGlyph
                type={n.type}
                status={getInterviewClinicalStatus(n)}
                deceased={n.deceased}
                proband={n.proband}
                size={24}
              />
              <span className="truncate text-sm font-semibold">{personName(n, autoLabels)}</span>
            </span>
          ))}
          <span className="text-xs text-muted-foreground">2 selected</span>
        </div>
        <button
          type="button"
          aria-label="Clear selection"
          onClick={clear}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <PairRelationSummary pair={pair} description={description} autoLabels={autoLabels} />

      <div className="flex flex-wrap items-center gap-2">
        {description.partners && (
          <span
            ref={statusRef}
            tabIndex={-1}
            role="status"
            className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            {UNION_LABEL[description.unionType ?? "couple"]}
          </span>
        )}
        {offerLink && (
          <button
            type="button"
            data-testid="button-link-couple"
            aria-disabled={blocked || undefined}
            aria-describedby={blocked ? reasonId : undefined}
            onClick={() => {
              if (blocked) return;
              linkClickedRef.current = true;
              onLinkCouple(a.id, b.id);
            }}
            className="flex min-h-11 items-center gap-2 rounded-full bg-action px-4 text-sm font-semibold text-action-foreground surface-action hover:bg-action-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            {linkLabel}
          </button>
        )}
        <button
          type="button"
          data-testid="button-pair-paths"
          onClick={onShowPaths}
          className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium text-teal-700 hover:bg-teal-500/10 dark:text-teal-300"
        >
          <Route className="h-4 w-4" aria-hidden="true" />
          All paths
        </button>
      </div>
      {offerLink && blocked && (
        <p id={reasonId} role="note" className="text-xs text-destructive">
          {description.canLink.ok ? null : description.canLink.reason}
        </p>
      )}
      {offerLink && !blocked && description.advisories.length > 0 && (
        <p
          role="note"
          data-testid="pair-advisory"
          className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{description.advisories.join(" · ")}</span>
        </p>
      )}

      <PairFamilyActions aId={a.id} bId={b.id} description={description} {...familyActions} />
    </div>
  );
}
