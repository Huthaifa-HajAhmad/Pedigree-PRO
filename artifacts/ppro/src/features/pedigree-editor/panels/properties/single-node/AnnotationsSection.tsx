import { MessageSquare, Plus } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { AnnotationEditorPanel } from "@/features/pedigree-editor/panels/AnnotationEditorPanel";

/** Lists the annotations attached to this node, with a button to add another. */
export function AnnotationsSection({
  nodeId,
  canvasAnnotations,
  selectedAnnotationId,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onSelectAnnotation,
  onReorderAnnotations,
}: {
  nodeId: string;
  canvasAnnotations: PedigreeAnnotation[];
  selectedAnnotationId: string | null;
  onAddAnnotation: (nodeId: string) => void;
  onUpdateAnnotation: (annId: string, updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: (annId: string) => void;
  onSelectAnnotation: (annId: string | null) => void;
  onReorderAnnotations?: (annId: string, direction: "up" | "down") => void;
}) {
  const nodeAnns = canvasAnnotations.filter((a) => a.nodeId === nodeId);
  return (
    <PanelSection title={`Annotations`} icon={<MessageSquare className="w-3 h-3" />} defaultOpen={true}>
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => onAddAnnotation(nodeId)}
          className="w-full py-1.5 rounded-lg border border-primary/20 hover:border-primary/40 text-primary bg-primary/5 hover:bg-primary/10 text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <Plus className="w-3.5 h-3.5" /> Add Annotation
        </button>
        <div className="space-y-3">
          {nodeAnns.map((ann, annIdx) => (
            <AnnotationEditorPanel
              key={ann.id}
              annotation={ann}
              isSelected={selectedAnnotationId === ann.id}
              onSelect={() => onSelectAnnotation(selectedAnnotationId === ann.id ? null : ann.id)}
              onUpdate={(updates) => onUpdateAnnotation(ann.id, updates)}
              onDelete={() => onDeleteAnnotation(ann.id)}
              onReorder={(direction) => onReorderAnnotations?.(ann.id, direction)}
              isFirst={annIdx === 0}
              isLast={annIdx === nodeAnns.length - 1}
            />
          ))}
        </div>
      </div>
    </PanelSection>
  );
}
