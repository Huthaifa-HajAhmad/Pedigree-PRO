import { Eye, EyeOff, Link2, TriangleAlert } from "lucide-react";
import { NODE_SIZE } from "../canvas/types";
import { questionLabels, type BranchMark, type reviewInterview } from "./interview-review";

type Review = ReturnType<typeof reviewInterview>;
export type BranchMap = { review: Review; visible: boolean; toggle: () => void };

export function BranchLegend({ map, arabic }: { map: BranchMap; arabic: boolean }) {
  const { review, visible, toggle } = map;
  if (!review.marks.size && !review.conflicts.length) return null;
  const Icon = visible ? Eye : EyeOff;
  return (
    <button
      type="button"
      data-testid="toggle-branch-map"
      aria-pressed={visible}
      onClick={toggle}
      className="mb-4 flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:bg-muted"
    >
      <span>
        <span className="block text-sm font-semibold">{visible ? "Hide" : "Show"} pedigree highlights</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          {review.conflicts.length > 0 && (
            <span className="flex items-center gap-1.5">
              <TriangleAlert className="rounded-md bg-[#b45309] p-0.5 text-white" size={20} />
              {review.conflicts.length === 1 ? "Conflict to check" : `${review.conflicts.length} conflicts`}
            </span>
          )}
          {review.questions.length > 0 && (
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="grid h-5 min-w-5 px-1 place-items-center rounded-full bg-[#095f69] font-semibold text-white"
              >
                {review.questions.length}
              </span>
              {review.questions.length === 1 ? "Open question" : "Open questions"}
            </span>
          )}
          {review.followUps.length > 0 && (
            <span className="flex items-center gap-1.5">
              <Link2 className="rounded-md bg-[#994509] p-0.5 text-white" size={20} />
              Branch check
            </span>
          )}
        </span>
        {arabic && (
          <span lang="ar" dir="rtl" className="mt-2 block text-sm">
            {visible ? "إخفاء العلامات" : "إظهار العلامات"} · الرقم لعدد الأسئلة المتبقية والرمز لمراجعة صلة القرابة أو
            التعارضات
          </span>
        )}
      </span>
      <Icon className="shrink-0 text-primary" size={18} />
    </button>
  );
}

type Props = {
  review: Review;
  offsets: ReadonlyMap<string, number>;
  labels: ReadonlyMap<string, string>;
  zoom?: number;
  onEdit: (id: string) => void;
};

export function InterviewBranchOverlay({ review, offsets, labels, zoom = 1, onEdit }: Props) {
  const conflictIds = new Set<string>();
  for (const item of review.conflicts) {
    conflictIds.add(item.id);
    if (item.other) conflictIds.add(item.other);
  }
  const allIds = new Set<string>([...review.marks.keys(), ...conflictIds]);
  const hitR = Math.max(17, Math.min(28, 22 * zoom));

  return (
    <g data-export-exclude="true" data-testid="branch-highlights">
      {[...allIds].map((id) => {
        const node = review.nodes.get(id);
        if (!node) return null;
        const mark: BranchMark = review.marks.get(id) ?? { questions: [], branch: false };
        const hasConflict = conflictIds.has(id);
        const reasons = mark.questions.map((k) => questionLabels[k]);
        if (mark.branch) reasons.push("Check family link");
        if (hasConflict) reasons.push("Conflict to check");
        const title = "Edit " + [node.label, labels.get(id)].filter(Boolean).join(" ") + " · " + reasons.join(", ");
        const ringColor = hasConflict ? "#b45309" : mark.branch ? "#994509" : "#095f69";
        return (
          <g key={id} transform={"translate(" + node.x + " " + (node.y + (offsets.get(id) ?? 0)) + ")"}>
            <circle
              pointerEvents="none"
              r={NODE_SIZE / 2 + 10}
              fill="none"
              stroke={ringColor}
              strokeDasharray="4 5"
              strokeWidth={2}
              strokeLinecap="round"
            />
            <ReviewBadge id={id} title={title} mark={mark} hasConflict={hasConflict} hitR={hitR} onEdit={onEdit} />
          </g>
        );
      })}
    </g>
  );
}

function ReviewBadge({
  id,
  title,
  mark,
  hasConflict,
  hitR,
  onEdit,
}: {
  id: string;
  title: string;
  mark: BranchMark;
  hasConflict: boolean;
  hitR: number;
  onEdit: Props["onEdit"];
}) {
  const showBranchOffset = mark.questions.length > 0;
  const showConflictOnly = hasConflict && mark.questions.length === 0 && !mark.branch;
  return (
    <g
      role="button"
      tabIndex={0}
      className="group cursor-pointer outline-none"
      aria-label={title}
      data-testid={"review-mark-" + id}
      transform="translate(25 -26)"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onEdit(id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onEdit(id);
        }
      }}
    >
      <title>{title}</title>
      <circle
        r={hitR}
        fill="transparent"
        className="group-focus-visible:stroke-blue-600 group-hover:stroke-zinc-400"
        strokeWidth={2}
      />
      {mark.questions.length > 0 && (
        <>
          <circle r={12} fill="#095f69" stroke="white" strokeWidth={2} />
          <text y={4.5} textAnchor="middle" fontSize={14} fontWeight={700} fill="white">
            {mark.questions.length}
          </text>
        </>
      )}
      {mark.branch && (
        <g transform={showBranchOffset ? "translate(-50 0)" : undefined}>
          <circle r={hitR} fill="transparent" />
          <rect x={-12} y={-12} width={24} height={24} rx={7} fill="#994509" stroke="white" strokeWidth={2} />
          <Link2 x={-9} y={-9} size={18} color="white" />
        </g>
      )}
      {hasConflict && (
        <g transform={showConflictOnly ? undefined : showBranchOffset || mark.branch ? "translate(0 52)" : undefined}>
          <circle r={hitR} fill="transparent" />
          <circle r={12} fill="#b45309" stroke="white" strokeWidth={2} />
          <text y={4.5} textAnchor="middle" fontSize={14} fontWeight={800} fill="white">
            !
          </text>
        </g>
      )}
    </g>
  );
}
