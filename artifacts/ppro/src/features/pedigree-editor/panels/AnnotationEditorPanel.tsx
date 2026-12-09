import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { AnnotationHeaderRow } from "@/features/pedigree-editor/panels/annotation-editor/AnnotationHeaderRow";
import { AnnotationExpandedControls } from "@/features/pedigree-editor/panels/annotation-editor/AnnotationExpandedControls";

export function AnnotationEditorPanel({
  annotation, isSelected, onSelect, onUpdate, onDelete, onReorder, isFirst = false, isLast = false,
}: {
  annotation: PedigreeAnnotation;
  isSelected: boolean;
  onSelect: () => void;
  onUpdate: (u: Partial<PedigreeAnnotation>) => void;
  onDelete: () => void;
  onReorder?: (direction: "up" | "down") => void;
  isFirst?: boolean;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-2.5 p-2.5 border rounded-lg transition-all duration-200 ${
        isSelected
          ? "border-primary bg-primary/5 shadow-xs"
          : "border-border hover:border-muted-foreground/30"
      }`}
    >
      <AnnotationHeaderRow
        annotation={annotation}
        onSelect={onSelect}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onReorder={onReorder}
        isFirst={isFirst}
        isLast={isLast}
      />

      {isSelected && <AnnotationExpandedControls annotation={annotation} onUpdate={onUpdate} />}
    </div>
  );
}
