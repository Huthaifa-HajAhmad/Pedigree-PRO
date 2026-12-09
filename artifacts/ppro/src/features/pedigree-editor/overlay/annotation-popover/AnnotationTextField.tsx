import type { RefObject } from "react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/** The note text box. Pressing Enter or leaving the box saves the text. */
export function AnnotationTextField({
  annotation, draftText, setDraftText, inputRef, commitText, onClose, resolvedBold, resolvedUppercase,
}: {
  annotation: PedigreeAnnotation;
  draftText: string;
  setDraftText: (text: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  commitText: () => void;
  onClose: () => void;
  resolvedBold: boolean;
  resolvedUppercase: boolean;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor="quick-ann-text" className="text-[10px] font-semibold text-foreground/80">Text Content</label>
      <input
        ref={inputRef}
        id="quick-ann-text"
        type="text"
        value={draftText}
        onChange={(e) => setDraftText(e.target.value)}
        onBlur={commitText}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitText(); onClose(); } }}
        placeholder="Enter note text..."
        className="w-full bg-muted/20 border border-border/80 rounded-lg px-2.5 py-1.5 text-xs focus:border-primary/50 focus:ring-4 focus:ring-primary/5 outline-none transition-all"
        style={{
          fontStyle: annotation.italic ? "italic" : "normal",
          fontWeight: resolvedBold ? 600 : 400,
          textTransform: resolvedUppercase ? "uppercase" : "none",
        }}
      />
    </div>
  );
}
