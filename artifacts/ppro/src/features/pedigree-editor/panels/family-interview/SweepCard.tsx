import { toggleDeceased } from "../../utils/interview-age";
import { AgeKeypadPopover } from "./AgeKeypadPopover";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { SweepQuestion } from "@/features/pedigree-editor/utils/sweep-queue";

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

const BTN_CLASS = "min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent";

function SexAnswerButtons({
  targetId,
  onUpdateNode,
}: {
  targetId: string;
  onUpdateNode: SweepCardProps["onUpdateNode"];
}) {
  const pickSex = (sex: "male" | "female") =>
    onUpdateNode(targetId, (n) => ({
      ...n,
      type: sex,
      isPlaceholder: false,
      ...(n.interview?.sexUnknown ? { interview: { ...n.interview, sexUnknown: false } } : {}),
    }));

  return (
    <div className="grid grid-cols-3 gap-1.5">
      <button type="button" data-testid="sweep-answer-male" onClick={() => pickSex("male")} className={BTN_CLASS}>
        Male
      </button>
      <button type="button" data-testid="sweep-answer-female" onClick={() => pickSex("female")} className={BTN_CLASS}>
        Female
      </button>
      <button
        type="button"
        data-testid="sweep-answer-unknown"
        onClick={() =>
          onUpdateNode(targetId, (n) => ({
            ...n,
            type: "unknown",
            isPlaceholder: false,
            interview: { ...n.interview, sexUnknown: true },
          }))
        }
        className={BTN_CLASS}
      >
        Don&apos;t know
      </button>
    </div>
  );
}

function StatusAnswerButtons({
  targetNode,
  onUpdateNode,
}: {
  targetNode: PedigreeNode;
  onUpdateNode: SweepCardProps["onUpdateNode"];
}) {
  const answerKnown = (affected: boolean) =>
    onUpdateNode(targetNode.id, (n) => ({
      ...n,
      affected,
      isPlaceholder: false,
      interview: { ...n.interview, statusUnknown: false, statusAsked: true },
    }));

  return (
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" onClick={() => answerKnown(false)} className={BTN_CLASS}>
        Unaffected
      </button>
      <button type="button" onClick={() => answerKnown(true)} className={BTN_CLASS}>
        Affected
      </button>
      <button
        type="button"
        aria-pressed={Boolean(targetNode.deceased)}
        onClick={() => onUpdateNode(targetNode.id, toggleDeceased)}
        className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors active:scale-[0.97] ${
          targetNode.deceased
            ? "border-foreground bg-foreground text-background font-semibold"
            : "border-border bg-card text-foreground hover:bg-accent"
        }`}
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
            interview: { ...n.interview, statusUnknown: true, statusAsked: true },
          }))
        }
        className={BTN_CLASS}
      >
        Unknown
      </button>
    </div>
  );
}

function RelativesAnswerButtons({
  question,
  targetId,
  onUpdateNode,
  onAddSibling,
  onAddChild,
}: {
  question: SweepQuestion;
  targetId: string;
  onUpdateNode: SweepCardProps["onUpdateNode"];
  onAddSibling?: SweepCardProps["onAddSibling"];
  onAddChild?: SweepCardProps["onAddChild"];
}) {
  const markAsked = (value: "none" | "unknown" | "done") =>
    onUpdateNode(targetId, (n) => ({
      ...n,
      isPlaceholder: false,
      interview: {
        ...n.interview,
        ...(question.kind === "sibship" ? { sibsAsked: value } : { childrenAsked: value }),
      },
    }));

  const addRelative = (sex: "female" | "male") =>
    question.kind === "sibship" ? onAddSibling?.(targetId, sex) : onAddChild?.(targetId, sex);

  return (
    <div className="flex flex-wrap gap-1.5">
      {!question.hasExisting && (
        <button type="button" onClick={() => markAsked("none")} className={`${BTN_CLASS} px-2.5`}>
          None (0)
        </button>
      )}
      <button type="button" onClick={() => addRelative("female")} className={`${BTN_CLASS} px-2.5`}>
        {question.femaleLabel ?? "+Female"}
      </button>
      <button type="button" onClick={() => addRelative("male")} className={`${BTN_CLASS} px-2.5`}>
        {question.maleLabel ?? "+Male"}
      </button>
      <button type="button" onClick={() => markAsked("unknown")} className={`${BTN_CLASS} px-2.5`}>
        Unknown
      </button>
      <button type="button" onClick={() => markAsked("done")} className={`${BTN_CLASS} px-2.5`}>
        Done
      </button>
    </div>
  );
}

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
          {skippedCount > 0
            ? `${skippedCount} skipped ${skippedCount === 1 ? "question" : "questions"} remaining`
            : "All sweep questions answered"}
        </div>
        {skippedCount > 0 && (
          <button type="button" onClick={onResetSkipped} className={`${BTN_CLASS} w-full`}>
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

      {question.kind === "sex" && <SexAnswerButtons targetId={targetNode.id} onUpdateNode={onUpdateNode} />}
      {question.kind === "status" && <StatusAnswerButtons targetNode={targetNode} onUpdateNode={onUpdateNode} />}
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
        <RelativesAnswerButtons
          question={question}
          targetId={targetNode.id}
          onUpdateNode={onUpdateNode}
          onAddSibling={onAddSibling}
          onAddChild={onAddChild}
        />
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
