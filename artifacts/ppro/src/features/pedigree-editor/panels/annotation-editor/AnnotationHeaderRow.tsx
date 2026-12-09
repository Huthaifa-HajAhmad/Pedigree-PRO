import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { AnnotationActionButtons } from "@/features/pedigree-editor/panels/annotation-editor/AnnotationActionButtons";

/** The always-visible top row of an annotation: colour dot, text button and action buttons. */
export function AnnotationHeaderRow({
  annotation, onSelect, onUpdate, onDelete, onReorder, isFirst, isLast,
}: {
  annotation: PedigreeAnnotation;
  onSelect: () => void;
  onUpdate: (u: Partial<PedigreeAnnotation>) => void;
  onDelete: () => void;
  onReorder?: (direction: "up" | "down") => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  return (
    <div className="flex items-center gap-2 w-full">
      {/* Color indicator dot */}
      <span
        className="w-2.5 h-2.5 rounded-full flex-shrink-0 border border-border/50"
        style={{ background: annotation.color || "currentColor" }}
      />

      {/* Text Label Button */}
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 text-left text-xs truncate min-w-0 font-medium hover:text-primary transition-colors focus:outline-none"
        style={{ color: annotation.color || undefined }}
        title={annotation.text || "Unnamed annotation"}
      >
        {annotation.text || "—"}
      </button>

      <AnnotationActionButtons
        annotation={annotation}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onReorder={onReorder}
        isFirst={isFirst}
        isLast={isLast}
      />
    </div>
  );
}
