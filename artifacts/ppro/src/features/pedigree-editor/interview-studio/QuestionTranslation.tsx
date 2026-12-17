import { useMemo } from "react";
import type { CanvasData } from "../canvas/types";
import type { SweepQuestion } from "../utils/sweep-queue";
import { familyRelations } from "./family-relations";

const prompts = {
  sex: "ما الجنس؟",
  status: "هل توجد إصابة بالحالة التي نناقشها؟",
  sibship: "هل يوجد إخوة أو أخوات؟",
  children: "هل يوجد أبناء أو بنات؟",
};
function definiteArabicRole(role: string | undefined): string {
  if (!role) return "قريب";
  if (/^[\u0600-\u06FF]+$/.test(role)) return "ال" + role;
  if (role.startsWith("جد من جهة ")) return "ال" + role;
  if (role.startsWith("جدة من جهة ")) return "ال" + role;
  if (role === "أخ غير شقيق") return "الأخ غير الشقيق";
  if (role === "أخت غير شقيقة") return "الأخت غير الشقيقة";
  return role;
}

export function QuestionTranslation({ canvas, question }: { canvas: CanvasData; question: SweepQuestion }) {
  const source = canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0]!;
  const roles = useMemo(() => familyRelations(canvas, source.id), [canvas, source.id]);
  const target = canvas.nodes.find((n) => n.id === question.nodeId)!;
  const role = source === target ? "الحالة الرئيسية" : roles.get(target.id)?.ar;
  const name = definiteArabicRole(role);
  const prompt =
    question.kind === "age"
      ? target.deceased
        ? "كم كان العمر عند الوفاة؟"
        : "كم العمر الآن؟"
      : prompts[question.kind];
  return (
    <p
      data-testid="question-ar"
      lang="ar"
      dir="rtl"
      className="rounded-lg bg-teal-50 px-3 py-2 text-right text-base text-teal-950 dark:bg-teal-950 dark:text-teal-100"
    >
      <strong>{name}</strong>
      {target.label && /[\u0600-\u06FF]/.test(target.label) && <bdi> · {target.label}</bdi>} — {prompt}
    </p>
  );
}
