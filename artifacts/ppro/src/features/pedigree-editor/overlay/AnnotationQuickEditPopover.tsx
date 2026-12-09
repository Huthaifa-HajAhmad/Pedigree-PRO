import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { PedigreeAnnotation, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { AnnotationColorSwatches } from "./annotation-popover/AnnotationColorSwatches";
import { AnnotationFooterActions } from "./annotation-popover/AnnotationFooterActions";
import { AnnotationPopoverHeader } from "./annotation-popover/AnnotationPopoverHeader";
import { AnnotationPositionSelector } from "./annotation-popover/AnnotationPositionSelector";
import { AnnotationStyleControls } from "./annotation-popover/AnnotationStyleControls";
import { AnnotationTextField } from "./annotation-popover/AnnotationTextField";
import { useDismissPopover } from "./annotation-popover/use-dismiss-popover";
import { usePopoverPosition } from "./annotation-popover/use-popover-position";

interface AnnotationQuickEditPopoverProps {
  annotation: PedigreeAnnotation;
  svgRef: React.RefObject<SVGSVGElement | null>;
  canvasNodes: PedigreeNode[];
  onClose: () => void;
  onUpdateAnnotation: (updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: () => void;
}

type TextFieldProps = ComponentProps<typeof AnnotationTextField>;

/** The text being edited. It follows the annotation, and the input is selected whenever a different annotation opens. */
function useAnnotationDraft(annotation: PedigreeAnnotation) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draftText, setDraftText] = useState(annotation.text);

  useEffect(() => {
    setDraftText(annotation.text);
  }, [annotation.id, annotation.text]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [annotation.id]);

  return { inputRef, draftText, setDraftText };
}

/** Bold and uppercase flags. When the annotation has no value, the canvas default is used. */
function useAnnotationFormatting(annotation: PedigreeAnnotation, onUpdateAnnotation: (updates: Partial<PedigreeAnnotation>) => void) {
  const cfg = useCanvasConfig();
  const resolvedBold = annotation.bold !== undefined ? annotation.bold : cfg.config.annBold;
  const resolvedUppercase = annotation.uppercase !== undefined ? annotation.uppercase : cfg.config.annUppercase;

  return {
    resolvedBold,
    resolvedUppercase,
    toggleBold: () => onUpdateAnnotation({ bold: !resolvedBold }),
    toggleUppercase: () => onUpdateAnnotation({ uppercase: !resolvedUppercase }),
  };
}

export function AnnotationQuickEditPopover({
  annotation, svgRef, canvasNodes, onClose, onUpdateAnnotation, onDeleteAnnotation,
}: AnnotationQuickEditPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const { inputRef, draftText, setDraftText } = useAnnotationDraft(annotation);
  const { resolvedBold, resolvedUppercase, toggleBold, toggleUppercase } = useAnnotationFormatting(annotation, onUpdateAnnotation);
  const pos = usePopoverPosition(annotation);
  useDismissPopover(popoverRef, onClose);

  const commitText = () => {
    const trimmed = draftText.trim();
    if (trimmed !== annotation.text) {
      onUpdateAnnotation({ text: trimmed || "Note" });
    }
  };

  if (!pos) return null;

  return (
    <div
      ref={popoverRef}
      className="fixed z-50 w-[300px] border border-border/80 rounded-xl shadow-2xl bg-background/95 backdrop-blur-md p-4 flex flex-col gap-3.5 outline-none animate-in fade-in zoom-in-95 duration-200"
      style={{ left: pos.x, top: pos.y }}
      role="dialog"
      aria-label="Edit annotation"
    >
      <AnnotationCaret right={pos.placement === "right"} />
      <AnnotationEditorFields
        annotation={annotation}
        onClose={onClose}
        onUpdateAnnotation={onUpdateAnnotation}
        onDeleteAnnotation={onDeleteAnnotation}
        draftText={draftText}
        setDraftText={setDraftText}
        inputRef={inputRef}
        commitText={commitText}
        resolvedBold={resolvedBold}
        resolvedUppercase={resolvedUppercase}
        toggleBold={toggleBold}
        toggleUppercase={toggleUppercase}
      />
    </div>
  );
}

/** The small arrow on the popover's side that points back at the annotation. */
function AnnotationCaret({ right }: { right: boolean }) {
  return (
    <div
      className={`absolute w-2.5 h-2.5 bg-background border-l border-t border-border/80 z-[-1] transition-transform duration-300 ${
        right
          ? "-left-[6px] top-[calc(50%-5px)] rotate-[-45deg]"
          : "-right-[6px] top-[calc(50%-5px)] rotate-[135deg]"
      }`}
    />
  );
}

type EditorFieldsProps = {
  annotation: PedigreeAnnotation;
  onClose: () => void;
  onUpdateAnnotation: (updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: () => void;
  draftText: string;
  setDraftText: TextFieldProps["setDraftText"];
  inputRef: TextFieldProps["inputRef"];
  commitText: () => void;
  resolvedBold: boolean;
  resolvedUppercase: boolean;
  toggleBold: () => void;
  toggleUppercase: () => void;
};

/** The editor controls, from the header down to the footer actions. */
function AnnotationEditorFields({
  annotation, onClose, onUpdateAnnotation, onDeleteAnnotation, draftText, setDraftText, inputRef,
  commitText, resolvedBold, resolvedUppercase, toggleBold, toggleUppercase,
}: EditorFieldsProps) {
  return (
    <>
      <AnnotationPopoverHeader annotation={annotation} onClose={onClose} />

      <AnnotationTextField
        annotation={annotation}
        draftText={draftText}
        setDraftText={setDraftText}
        inputRef={inputRef}
        commitText={commitText}
        onClose={onClose}
        resolvedBold={resolvedBold}
        resolvedUppercase={resolvedUppercase}
      />

      <AnnotationStyleControls
        annotation={annotation}
        resolvedBold={resolvedBold}
        resolvedUppercase={resolvedUppercase}
        onUpdateAnnotation={onUpdateAnnotation}
        toggleBold={toggleBold}
        toggleUppercase={toggleUppercase}
      />

      <AnnotationColorSwatches color={annotation.color} onUpdateAnnotation={onUpdateAnnotation} />

      {annotation.nodeId && (
        <AnnotationPositionSelector annotation={annotation} onUpdateAnnotation={onUpdateAnnotation} />
      )}

      <AnnotationFooterActions
        annotation={annotation}
        onUpdateAnnotation={onUpdateAnnotation}
        onDeleteAnnotation={onDeleteAnnotation}
        onClose={onClose}
      />
    </>
  );
}
