import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { SweepQuestion } from "@/features/pedigree-editor/utils/sweep-queue";
import { AgeKeypadPopover } from "./AgeKeypadPopover";

export interface SweepCardProps {
  question: SweepQuestion | null;
  targetNode: PedigreeNode | null;
  skippedCount: number;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onAddSibling?: (sourceId: string, sex: "female" | "male") => void;
  onAddChild?: (sourceId: string, sex?: PedigreeNode["type"]) => void;
  onSkip: (questionId: string) => void;
  onResetSkipped: () => void;
}

const DEGREE_LABELS: Record<1 | 2 | 3, string> = {
  1: "1st-degree",
  2: "2nd-degree",
  3: "3rd-degree",
};

export function SweepCard({
  question,
  targetNode,
  skippedCount,
  onUpdateNode,
  onAddSibling,
  onAddChild,
  onSkip,
  onResetSkipped,
}: SweepCardProps) {
  if (!question || !targetNode) {
    return (
      <div data-testid="sweep-card" className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="text-xs font-semibold text-foreground">
          {skippedCount > 0 ? `${skippedCount} skipped question(s) remaining` : "All sweep questions answered"}
        </div>
        {skippedCount > 0 && (
          <button
            type="button"
            onClick={onResetSkipped}
            className="min-h-[44px] w-full rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Reset skipped
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-testid="sweep-card" className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span data-testid="sweep-question-title" className="text-xs font-semibold text-foreground">
          {question.title}
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
          {DEGREE_LABELS[question.degree]}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{question.prompt}</p>

      {question.kind === "sex" && (
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            data-testid="sweep-answer-male"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                type: "male",
                isPlaceholder: false,
                ...(n.interview?.sexUnknown ? { interview: { ...n.interview, sexUnknown: false } } : {}),
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Male
          </button>
          <button
            type="button"
            data-testid="sweep-answer-female"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                type: "female",
                isPlaceholder: false,
                ...(n.interview?.sexUnknown ? { interview: { ...n.interview, sexUnknown: false } } : {}),
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Female
          </button>
          <button
            type="button"
            data-testid="sweep-answer-unknown"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                type: "unknown",
                isPlaceholder: false,
                interview: { ...n.interview, sexUnknown: true },
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Don&apos;t know
          </button>
        </div>
      )}

      {question.kind === "status" && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                affected: false,
                isPlaceholder: false,
                interview: { ...n.interview, statusUnknown: false },
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Unaffected
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                affected: true,
                isPlaceholder: false,
                interview: { ...n.interview, statusUnknown: false },
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Affected
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                deceased: true,
                isPlaceholder: false,
                interview: { ...n.interview, statusUnknown: n.interview?.statusUnknown ?? false },
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            † Deceased
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                affected: false,
                carrier: false,
                isPlaceholder: false,
                interview: { ...n.interview, statusUnknown: true },
              }))
            }
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Unknown
          </button>
        </div>
      )}

      {question.kind === "age" && (
        <AgeKeypadPopover
          age={targetNode.age ?? ""}
          deceased={targetNode.deceased}
          ageUnknown={Boolean(targetNode.interview?.ageUnknown)}
          onChange={(patch) =>
            onUpdateNode(targetNode.id, (n) => ({
              ...n,
              isPlaceholder: false,
              ...(patch.age !== undefined ? { age: patch.age } : {}),
              ...(patch.deceased !== undefined ? { deceased: patch.deceased } : {}),
              interview: {
                ...n.interview,
                ...(patch.ageUnknown !== undefined ? { ageUnknown: patch.ageUnknown } : {}),
              },
            }))
          }
        />
      )}

      {(question.kind === "sibship" || question.kind === "children") && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                isPlaceholder: false,
                interview: {
                  ...n.interview,
                  ...(question.kind === "sibship" ? { sibsAsked: "none" } : { childrenAsked: "none" }),
                },
              }))
            }
            className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            None (0)
          </button>
          <button
            type="button"
            onClick={() =>
              question.kind === "sibship"
                ? onAddSibling?.(targetNode.id, "female")
                : onAddChild?.(targetNode.id, "female")
            }
            className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            {question.femaleLabel ?? "+Female"}
          </button>
          <button
            type="button"
            onClick={() =>
              question.kind === "sibship" ? onAddSibling?.(targetNode.id, "male") : onAddChild?.(targetNode.id, "male")
            }
            className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            {question.maleLabel ?? "+Male"}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                isPlaceholder: false,
                interview: {
                  ...n.interview,
                  ...(question.kind === "sibship" ? { sibsAsked: "unknown" } : { childrenAsked: "unknown" }),
                },
              }))
            }
            className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Unknown
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateNode(targetNode.id, (n) => ({
                ...n,
                isPlaceholder: false,
                interview: {
                  ...n.interview,
                  ...(question.kind === "sibship" ? { sibsAsked: "done" } : { childrenAsked: "done" }),
                },
              }))
            }
            className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Done
          </button>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="sweep-action-skip"
          onClick={() => onSkip(question.id)}
          className="min-h-[44px] px-3 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
