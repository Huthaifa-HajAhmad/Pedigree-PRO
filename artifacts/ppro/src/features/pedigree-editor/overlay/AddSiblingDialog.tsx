import { useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { AddSiblingSidebar } from "./add-sibling/AddSiblingSidebar";
import type { SiblingEntry } from "./add-sibling/types";
import { SiblingEditorColumn } from "./add-sibling/SiblingEditorColumn";
import { useSiblingDraft } from "./add-sibling/use-sibling-draft";
import { useSiblingDrag } from "./add-sibling/use-sibling-drag";

export interface AddSiblingDialogProps {
  sourceNode: PedigreeNode;
  onConfirm: (siblings: SiblingEntry[]) => void;
  onCancel: () => void;
  autoLabel?: string;
}

export function AddSiblingDialog({ sourceNode, onConfirm, onCancel, autoLabel }: AddSiblingDialogProps) {
  const displayName = sourceNode.label || autoLabel || sourceNode.notes?.slice(0, 20) || sourceNode.type;
  const draft = useSiblingDraft(sourceNode);
  const drag = useSiblingDrag(draft.siblings, draft.setSiblings, draft.markReordered);
  const scrollRef = useRef<HTMLDivElement>(null);
  const newSiblings = draft.siblings.filter((s) => !s.isSource);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [draft.siblings.length]);

  // Enter confirms the dialog, unless focus is in a text box.
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      const target = e.target as HTMLElement;
      if (target.tagName !== "INPUT") {
        e.preventDefault();
        onConfirm(draft.siblings);
      }
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent
        className="border border-slate-200 dark:border-slate-800 max-w-5xl p-0 overflow-hidden bg-background/95 backdrop-blur-lg shadow-2xl flex flex-col lg:flex-row h-[90vh] lg:h-[550px] max-h-[90vh]"
        onKeyDown={handleKeyDown}
      >
        <AddSiblingSidebar displayName={displayName} siblings={draft.siblings} newSiblings={newSiblings} />
        <SiblingEditorColumn
          siblings={draft.siblings}
          newSiblings={newSiblings}
          scrollRef={scrollRef}
          bindings={{ ...drag, deleteSibling: draft.deleteSibling, updateSibling: draft.updateSibling }}
          onAdd={draft.handleAddSibling}
          onClearStaged={draft.clearStaged}
          onCancel={onCancel}
          onConfirm={() => onConfirm(draft.siblings)}
        />
      </DialogContent>
    </Dialog>
  );
}
