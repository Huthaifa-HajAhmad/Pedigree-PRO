import { Info, Users } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { SiblingEntry } from "./types";
import { SiblingPreviewSVG } from "./SiblingPreviewSVG";
import { StagedSiblingsList } from "./StagedSiblingsList";

/** Left column of the dialog: the title, the live preview, the staged list and a reminder that edits are live. */
export function AddSiblingSidebar({
  displayName, siblings, newSiblings,
}: {
  displayName: string;
  siblings: SiblingEntry[];
  newSiblings: SiblingEntry[];
}) {
  return (
    <div className="w-full lg:w-[320px] bg-slate-50/50 dark:bg-slate-950/40 p-5 flex flex-col justify-between border-b lg:border-b-0 border-slate-200 dark:border-slate-800/60 shrink-0 overflow-y-auto">
      <div className="space-y-5">
        <div>
          <h3 className="text-[9px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest flex items-center gap-1.5">
            <Users className="w-3 h-3" /> Pedigree Structure
          </h3>
          <DialogTitle className="text-base font-bold text-slate-900 dark:text-white mt-1">
            Add Siblings
          </DialogTitle>
          <DialogDescription className="text-[11px] text-muted-foreground mt-1.5 leading-normal">
            Adding to <span className="font-semibold text-foreground">{displayName}</span>. Siblings will share parents.
          </DialogDescription>
        </div>

        {/* Sibling Live SVG Preview Card */}
        <SiblingPreviewSVG siblings={siblings} displayName={displayName} />

        {/* Dynamic Sibling Details List */}
        {newSiblings.length > 0 && <StagedSiblingsList newSiblings={newSiblings} />}
      </div>

      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 mt-4 shrink-0">
        <Info className="w-3.5 h-3.5" />
        <span>Updates apply to live canvas</span>
      </div>
    </div>
  );
}
