import { ArrowRight, ClipboardCheck, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import type { InterviewFlightDeckProps } from "./InterviewFlightDeck";
import { questionLabels, reviewInterview, type ReviewItem } from "./interview-review";

type Props = Pick<
  InterviewFlightDeckProps,
  "canvas" | "autoLabels" | "onSelectNode" | "onUpdateNode" | "onModeChange" | "onResetSkipped"
> & { arabic: boolean; review?: ReturnType<typeof reviewInterview> };

function explanation({ kind, detail }: ReviewItem) {
  switch (kind) {
    case "parentAge":
      return [
        "The recorded parent is younger than the child. Check both ages.",
        "العمر المسجل للوالد أو الوالدة أصغر من عمر الابن أو البنت. راجع العمرين.",
      ];
    case "onset":
      return [
        "Onset is later than the recorded age. Check " + detail,
        "عمر ظهور الصفة أكبر من العمر المسجّل. راجع " + detail,
      ];
    case "death":
      return ["An age at death is recorded without a deceased mark.", "سُجّل عمر الوفاة دون تحديد أن الشخص متوفى."];
    case "siblings":
      return [
        "The answer says no siblings, but another person shares a parent.",
        "الإجابة تنفي وجود إخوة مع وجود شخص يشترك في أحد الوالدين.",
      ];
    case "children":
      return [
        "The answer says no children, but the tree shows a child.",
        "الإجابة تنفي وجود أبناء مع وجود ابن أو بنت في الشجرة.",
      ];
    case "parent":
      return detail === "1"
        ? ["One parent recorded. Is the other known?", "سُجّل أحد الوالدين فقط. هل الآخر معروف؟"]
        : ["No parents recorded. Is this branch known?", "لم يُسجّل الوالدان. هل هذا الفرع معروف؟"];
    case "detached":
      return [
        "Separate branch (" + detail + "). Check its link to the proband.",
        "فرع منفصل (" + detail + "). راجع صلته بالحالة الرئيسية.",
      ];
  }
}

function Finding({
  item,
  review,
  actions,
}: {
  item: ReviewItem;
  review: ReturnType<typeof reviewInterview>;
  actions: Props;
}) {
  const { arabic, autoLabels, onModeChange, onSelectNode, onUpdateNode } = actions;
  const [en, ar] = explanation(item);
  const field = item.kind === "siblings" ? "sibsAsked" : "childrenAsked";
  return (
    <li className="py-3 text-sm" data-testid={"review-" + item.kind}>
      <p>{en}</p>
      {arabic && (
        <p lang="ar" dir="rtl" className="mt-1 text-base">
          {ar}
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-x-3">
        {[item.id, item.other].map((id) => {
          if (!id) return null;
          const n = review.nodes.get(id)!;
          return (
            <button
              key={id}
              type="button"
              className="flex min-h-11 items-center gap-1 text-left text-xs font-semibold text-primary hover:underline"
              onClick={() => {
                onModeChange("listen");
                onSelectNode(id);
              }}
            >
              <bdi>{n.label || "Unnamed"}</bdi> {autoLabels.get(id)} {n.age && " · " + n.age}
              <ArrowRight size={14} />
            </button>
          );
        })}
      </div>
      {(item.kind === "children" || item.kind === "siblings") && (
        <button
          type="button"
          className="min-h-11 rounded-full border px-3 text-xs font-medium hover:bg-muted"
          onClick={() => onUpdateNode(item.id, (n) => ({ ...n, interview: { ...n.interview, [field]: undefined } }))}
        >
          Clear “none” answer
        </button>
      )}
      {item.kind === "parent" && (
        <button
          type="button"
          data-testid={"review-mark-parents-unknown-" + item.id}
          className="min-h-11 rounded-full border px-3 text-xs font-medium hover:bg-muted"
          onClick={() =>
            onUpdateNode(item.id, (n) => ({
              ...n,
              isPlaceholder: false,
              interview: { ...n.interview, parentsUnknown: true },
            }))
          }
        >
          Mark parents unknown
        </button>
      )}
    </li>
  );
}

function OpenQuestions({ review, actions }: { review: ReturnType<typeof reviewInterview>; actions: Props }) {
  const groups = [...review.marks].filter(([, mark]) => mark.questions.length);
  return (
    <details className="mt-2 border-t">
      <summary className="cursor-pointer py-3 text-sm font-semibold">Unanswered by person</summary>
      <ul className="divide-y">
        {groups.map(([id, mark]) => (
          <li key={id} data-testid={"open-" + id} className="py-2 text-sm">
            <button
              type="button"
              className="group flex min-h-11 w-full items-center justify-between gap-2 text-left hover:text-primary"
              onClick={() => {
                actions.onModeChange("listen");
                actions.onSelectNode(id);
              }}
            >
              <span>
                <bdi className="font-medium">{review.nodes.get(id)?.label || "Unnamed"}</bdi>{" "}
                {actions.autoLabels.get(id)}
                <span className="block text-xs text-muted-foreground">
                  {mark.questions.map((k) => questionLabels[k]).join(" · ")}
                </span>
              </span>
              <ArrowRight size={15} className="shrink-0 text-primary" />
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
export function InterviewReview(props: Props) {
  const { canvas, arabic, onModeChange, onResetSkipped } = props;
  const review = useMemo(() => props.review ?? reviewInterview(canvas), [canvas, props.review]);
  const { conflicts, followUps, questions } = review;
  const people = new Set(questions.map((q) => q.nodeId)).size;
  return (
    <section
      data-testid="interview-review"
      aria-label="Consistency review"
      className="mt-4 rounded-xl border border-border bg-card px-4 py-3"
    >
      <h3 className="flex items-center gap-2 font-semibold">
        <ClipboardCheck size={18} />
        Consistency review
      </h3>
      {arabic && (
        <p dir="rtl" lang="ar">
          مراجعة اتساق المعلومات
        </p>
      )}
      <div className="mt-3 flex items-center gap-2 text-sm font-medium" role="status">
        {conflicts.length ? (
          <>
            <TriangleAlert size={16} className="text-amber-600" />
            {conflicts.length} to check
          </>
        ) : (
          <span className="text-teal-800 dark:text-teal-300">No conflicts found in the details checked</span>
        )}
      </div>
      <ul className="divide-y">
        {conflicts.map((item, i) => (
          <Finding key={i} item={item} review={review} actions={props} />
        ))}
      </ul>
      {followUps.length > 0 && (
        <details className="border-t mt-2">
          <summary className="cursor-pointer py-3 text-sm font-semibold">
            Optional branch checks · {followUps.length}
          </summary>
          <ul className="divide-y">
            {followUps.map((item) => (
              <Finding key={item.kind + item.id} item={item} review={review} actions={props} />
            ))}
          </ul>
        </details>
      )}
      {questions.length > 0 && <OpenQuestions review={review} actions={props} />}
      {questions.length > 0 && (
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-3 text-left text-sm font-semibold text-primary"
          onClick={() => {
            onResetSkipped();
            onModeChange("sweep");
          }}
        >
          <span>
            Review {questions.length} open {questions.length === 1 ? "question" : "questions"} · {people}{" "}
            {people === 1 ? "person" : "people"}
          </span>
          <ArrowRight size={16} />
        </button>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Checks ages, feature onset and family links. Unknown and approximate ages are left out of age comparisons.
      </p>
    </section>
  );
}
