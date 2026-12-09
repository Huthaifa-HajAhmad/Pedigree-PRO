import { Trash2 } from "lucide-react";
import type { TemplateOption } from "@/features/pedigree-editor/utils/templates";
import { getTemplateSvg } from "./thumbnails/template-svg";

/** One template tile in the gallery. Custom templates also get a delete button. */
export function TemplateCard({
  tpl, onPick, onRequestDelete,
}: {
  tpl: TemplateOption;
  onPick: () => void;
  onRequestDelete: () => void;
}) {
  return (
    <div className="relative group">
      <button
        type="button"
        onClick={onPick}
        className="w-full flex flex-col items-center justify-between p-4 rounded-xl border border-border/60 bg-card hover:bg-accent/40 hover:border-border transition-all text-center h-48 focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <div className="flex-1 flex items-center justify-center p-2 rounded bg-accent/30 group-hover:bg-accent/70 transition-colors w-full overflow-hidden">
          {getTemplateSvg(tpl.key)}
        </div>
        <div className="mt-3 w-full">
          <h5 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
            {tpl.name}
          </h5>
          <p className="text-[10px] text-muted-foreground leading-normal mt-0.5">
            {tpl.desc}
          </p>
        </div>
      </button>
      {tpl.key.startsWith("custom_") && (
        <button
          type="button"
          title="Delete custom template"
          aria-label="Delete custom template"
          onClick={(e) => {
            e.stopPropagation();
            onRequestDelete();
          }}
          className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-600 hover:text-white border border-red-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
