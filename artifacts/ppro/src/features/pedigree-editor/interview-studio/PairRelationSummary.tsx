import type { PairDescription } from "./pair-actions";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type Pair = readonly [PedigreeNode, PedigreeNode];

export function personName(node: PedigreeNode, autoLabels: Map<string, string>) {
  return node.label?.trim() || autoLabels.get(node.id) || "Unnamed";
}

/**
 * Bilingual answer to "how are these two people related?", read from each side
 * (Arabic kinship terms differ by side: ابن العم / بنت العم), with the shared
 * ancestry route and the kinship coefficient a child of theirs would inherit.
 */
export function PairRelationSummary({
  pair,
  description,
  autoLabels,
}: {
  pair: Pair;
  description: PairDescription;
  autoLabels: Map<string, string>;
}) {
  const [a, b] = pair;
  const nameA = personName(a, autoLabels);
  const nameB = personName(b, autoLabels);
  const lines: Array<{ key: string; who: string; whose: string; term: { en: string; ar: string } }> = [];
  if (description.bToA) lines.push({ key: b.id, who: nameB, whose: nameA, term: description.bToA });
  if (description.aToB) lines.push({ key: a.id, who: nameA, whose: nameB, term: description.aToB });
  // Unnamed kinship (e.g. in-laws) comes back as a step chain like "Partner → Sister";
  // present that as a path rather than as "X is Y's partner → sister".
  const isChain = (en: string) => en.includes("→");
  const muted = "text-foreground/70";

  return (
    <div data-testid="pair-relation" className="space-y-2 rounded-xl bg-teal-50 px-4 py-3 dark:bg-teal-950">
      {lines.length === 0 ? (
        <p className="text-sm font-medium">
          No recorded family link between {nameA} and {nameB}.
          <bdi lang="ar" dir="rtl" className="block text-base">
            لا توجد صلة قرابة مسجّلة بينهما.
          </bdi>
        </p>
      ) : (
        lines.map(({ key, who, whose, term }) => (
          <p key={key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-sm">
              {isChain(term.en) ? (
                <>
                  From {whose} to {who}: <strong className="font-semibold text-primary">{term.en}</strong>
                </>
              ) : (
                <>
                  {who} is {whose}&rsquo;s{" "}
                  <strong className="font-semibold text-primary">{term.en.toLowerCase()}</strong>
                </>
              )}
            </span>
            <bdi lang="ar" dir="rtl" className="text-base font-semibold text-teal-800 dark:text-teal-200">
              {term.ar}
            </bdi>
          </p>
        ))
      )}
      {description.via.length > 0 && (
        <p className={`text-xs ${muted}`}>Via {description.via.map((n) => personName(n, autoLabels)).join(" → ")}</p>
      )}
      {description.kinshipLabel ? (
        <p className="text-xs font-medium text-foreground">
          Blood relatives · kinship <span className="whitespace-nowrap">φ = {description.kinshipLabel}</span>. A child
          of theirs would have <span className="whitespace-nowrap">F = {description.kinshipLabel}</span>.
          <bdi lang="ar" dir="rtl" className={`block text-sm font-normal ${muted}`}>
            قرابة دم · معامل القرابة {description.kinshipLabel}
          </bdi>
        </p>
      ) : description.sharedAncestry ? (
        <p className={`text-xs ${muted}`}>
          They share recorded ancestors, but those ancestors are unconfirmed, so kinship isn&rsquo;t calculated yet. A
          couple link will still be drawn as consanguineous.
        </p>
      ) : (
        lines.length > 0 && <p className={`text-xs ${muted}`}>No shared blood ancestry recorded.</p>
      )}
    </div>
  );
}
