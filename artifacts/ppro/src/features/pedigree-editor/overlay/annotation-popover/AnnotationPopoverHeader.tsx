import { MessageSquare, X } from "lucide-react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/** Top row of the popover: an icon, the kind of note, and a close button. */
export function AnnotationPopoverHeader({ annotation, onClose }: { annotation: PedigreeAnnotation; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 pb-2">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 ring-1 ring-primary/25">
          <MessageSquare className="w-4 h-4 text-primary" />
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-foreground">
            {annotation.nodeId ? "Node Annotation" : "Floating Text Note"}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-all"
        aria-label="Close"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
