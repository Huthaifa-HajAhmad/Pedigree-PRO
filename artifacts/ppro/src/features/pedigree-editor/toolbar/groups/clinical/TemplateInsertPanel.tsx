import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import type { OpenConfirm } from "./types";

/** Left panel of the gallery after a template is picked on a non-empty canvas. */
export function TemplateInsertPanel({
  selectedKey, openConfirm, onBack, onReplace, onAppend,
}: {
  selectedKey: string;
  openConfirm: OpenConfirm;
  onBack: () => void;
  onReplace: (key: string) => void;
  onAppend: (key: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-foreground uppercase tracking-wider mb-2"
        >
          <ArrowLeft className="w-3 h-3" /> Back
        </button>
        <h3 className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest">Action Required</h3>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
          Insert Template
        </h2>
      </div>

      <TemplateInsertActions
        selectedKey={selectedKey}
        openConfirm={openConfirm}
        onReplace={onReplace}
        onAppend={onAppend}
      />

      <div className="text-[10px] text-muted-foreground leading-normal bg-accent/20 p-2.5 rounded">
        Once added side-by-side, you can connect nodes between the two families using the standard linking tools.
      </div>
    </div>
  );
}

/** The two choices: clear the canvas and load, or add the template beside the current work. */
export function TemplateInsertActions({
  selectedKey, openConfirm, onReplace, onAppend,
}: {
  selectedKey: string;
  openConfirm: OpenConfirm;
  onReplace: (key: string) => void;
  onAppend: (key: string) => void;
}) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          openConfirm(
            "Replace Pedigree",
            "Are you sure you want to delete all current nodes and replace the canvas with this template?",
            () => onReplace(selectedKey)
          );
        }}
        className="w-full flex items-start gap-3 p-3 rounded-lg border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-600 dark:text-red-400 text-left transition-colors"
      >
        <Trash2 className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold">Replace Pedigree</div>
          <div className="text-[10px] opacity-80 mt-0.5 leading-normal">
            Deletes all current work and loads the template starting at coordinate zero.
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onAppend(selectedKey)}
        className="w-full flex items-start gap-3 p-3 rounded-lg border border-teal-500/20 bg-teal-500/5 hover:bg-teal-500/10 text-teal-600 dark:text-teal-400 text-left transition-colors"
      >
        <Plus className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold">Add Side-by-Side</div>
          <div className="text-[10px] opacity-80 mt-0.5 leading-normal">
            Keeps current work and appends this template to the right as a separate tree.
          </div>
        </div>
      </button>
    </div>
  );
}
