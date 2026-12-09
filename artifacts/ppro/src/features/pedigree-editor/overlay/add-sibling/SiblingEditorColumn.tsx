import type { ComponentProps, RefObject } from "react";
import { Users } from "lucide-react";
import type { SiblingEntry } from "./types";
import { SiblingCardList } from "./SiblingCardList";
import { SiblingTableView } from "./SiblingTableView";
import { AddSiblingFooter } from "./AddSiblingFooter";
import { QuickAddBar } from "./QuickAddBar";
import { StagedSummaryBar } from "./StagedSummaryBar";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Row-level handlers and drag state shared by the card list and the table. */
export type SiblingListBindings = Omit<ComponentProps<typeof SiblingCardList>, "siblings" | "scrollRef">;

/** Right column of the dialog: quick-add buttons, the sibling rows, the staged summary and the footer. */
export function SiblingEditorColumn({
  siblings, newSiblings, scrollRef, bindings, onAdd, onClearStaged, onCancel, onConfirm,
}: {
  siblings: SiblingEntry[];
  newSiblings: SiblingEntry[];
  scrollRef: RefObject<HTMLDivElement | null>;
  bindings: SiblingListBindings;
  onAdd: (types: Array<PedigreeNode["type"]>) => void;
  onClearStaged: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const count = newSiblings.length;
  return (
    <div className="flex-1 flex flex-col justify-between min-w-0">
      <QuickAddBar onAdd={onAdd} />

      {/* Sibling Card List (for 1-3 Siblings) or Table View (4+) */}
      {count === 0 ? (
        <NoSiblingsStaged />
      ) : siblings.length <= 3 ? (
        <SiblingCardList siblings={siblings} scrollRef={scrollRef} {...bindings} />
      ) : (
        <SiblingTableView siblings={siblings} scrollRef={scrollRef} {...bindings} />
      )}

      {/* Sibling Summary & Actions Footer */}
      <div className="lg:border-l lg:border-border/60">
        {count > 0 && <StagedSummaryBar count={count} newSiblings={newSiblings} onClearAll={onClearStaged} />}
        <AddSiblingFooter count={count} onCancel={onCancel} onConfirm={onConfirm} />
      </div>
    </div>
  );
}

function NoSiblingsStaged() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3 lg:border-l lg:border-border/60">
      <div className="p-3 bg-primary/10 rounded-full text-primary">
        <Users className="w-6 h-6" />
      </div>
      <div>
        <h5 className="text-sm font-semibold">No Siblings Staged</h5>
        <p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
          Click one of the Quick Add actions above to stage siblings for insertion into the pedigree.
        </p>
      </div>
    </div>
  );
}
