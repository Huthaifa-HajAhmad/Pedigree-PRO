import { Plus } from "lucide-react";
import type { useSaveTemplateForm } from "./use-save-template-form";

type SaveTemplateForm = ReturnType<typeof useSaveTemplateForm>;

/** Sidebar block: a button that opens the save form, or the form itself. */
export function SaveTemplateSection({ canvasNodeCount, form }: { canvasNodeCount: number; form: SaveTemplateForm }) {
  return (
    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
      {!form.showSaveForm ? (
        <button
          type="button"
          disabled={canvasNodeCount === 0}
          onClick={form.openForm}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-teal-500/30 text-teal-600 dark:text-teal-400 hover:bg-teal-500/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
        >
          <Plus className="w-4 h-4" /> Save Current as Template
        </button>
      ) : (
        <SaveTemplateFields form={form} />
      )}
    </div>
  );
}

function SaveTemplateFields({ form }: { form: SaveTemplateForm }) {
  return (
    <div className="space-y-3 p-3 bg-slate-500/5 border border-border/50 rounded-lg text-left">
      <h4 className="text-[10px] font-bold text-foreground uppercase tracking-wider">New Custom Template</h4>
      <div className="space-y-2">
        <input
          type="text"
          placeholder="Template Name"
          value={form.newTemplateName}
          onChange={(e) => form.setNewTemplateName(e.target.value)}
          className="w-full bg-background border border-border rounded px-2 py-1.5 text-xs outline-none focus:border-teal-500 focus:ring-0"
        />
        <textarea
          placeholder="Description"
          value={form.newTemplateDesc}
          onChange={(e) => form.setNewTemplateDesc(e.target.value)}
          rows={2}
          className="w-full bg-background border border-border rounded px-2 py-1.5 text-xs outline-none focus:border-teal-500 focus:ring-0 resize-none"
        />
      </div>
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={form.closeForm}
          className="px-2 py-1 text-[10px] font-medium hover:bg-slate-200 dark:hover:bg-slate-800 rounded"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!form.newTemplateName.trim()}
          onClick={form.save}
          className="px-2.5 py-1 text-[10px] font-semibold bg-teal-500 hover:bg-teal-600 text-white rounded disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </div>
  );
}
