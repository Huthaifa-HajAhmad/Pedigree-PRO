import type { PointerEventHandler } from "react";
import { AlertTriangle } from "lucide-react";
import { SaveTemplateSection } from "./SaveTemplateSection";
import { TEMPLATE_CATEGORIES } from "./template-categories";
import type { useSaveTemplateForm } from "./use-save-template-form";

/** Left panel of the gallery when no template is selected: categories and the save form. */
export function TemplateCategoryPanel({
  activeCategory, onSelectCategory, onPointerDown, canvasNodeCount, saveForm,
}: {
  activeCategory: string;
  onSelectCategory: (id: string) => void;
  onPointerDown: PointerEventHandler;
  canvasNodeCount: number;
  saveForm: ReturnType<typeof useSaveTemplateForm>;
}) {
  return (
    <div className="space-y-6">
      <div onPointerDown={onPointerDown} className="cursor-move pt-2 -mt-2">
        <h3 className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest">Pedigree Starter Kit</h3>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
          Template Library
        </h2>
      </div>

      <nav className="space-y-1" aria-label="Template categories">
        {TEMPLATE_CATEGORIES.map((cat) => (
          <button
            type="button"
            key={cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
              activeCategory === cat.id
                ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
            }`}
          >
            {cat.icon}
            <span>{cat.label}</span>
          </button>
        ))}
      </nav>

      <div className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-[10px] leading-relaxed text-warning flex items-start gap-2">
        <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5" />
        <div>
          Select a pedigree layout to load. If your canvas contains existing elements, you can insert it side-by-side or perform a clean replace.
        </div>
      </div>

      <SaveTemplateSection canvasNodeCount={canvasNodeCount} form={saveForm} />
    </div>
  );
}
