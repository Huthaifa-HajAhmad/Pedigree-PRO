import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { TemplateOption } from "@/features/pedigree-editor/utils/templates";
import { TEMPLATE_CATEGORIES } from "./template-categories";
import { TemplateCard } from "./TemplateCard";
import type { OpenConfirm } from "./types";
import type { TemplateGallery } from "./use-template-gallery";

/** Right column of the gallery: the heading, the template tiles and the close button. */
export function TemplateCardColumn({
  gallery, canvasNodeCount, openConfirm, onClose,
}: {
  gallery: TemplateGallery;
  canvasNodeCount: number;
  openConfirm: OpenConfirm;
  onClose: () => void;
}) {
  const title = TEMPLATE_CATEGORIES.find((c) => c.id === gallery.activeCategory)?.label ?? "Starter Templates";
  return (
    <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto">
      <div className="space-y-6">
        <div>
          <DialogTitle className="text-lg font-bold text-foreground">
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-0.5">
            Select a pedigree baseline layout to populate your canvas environment.
          </DialogDescription>
        </div>

        <TemplateTileGrid gallery={gallery} canvasNodeCount={canvasNodeCount} openConfirm={openConfirm} />
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold rounded-lg border border-border hover:bg-accent transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}

/** The grid of template tiles for the active category. Picking one loads it, or asks first if the canvas is not empty. */
function TemplateTileGrid({ gallery, canvasNodeCount, openConfirm }: {
  gallery: TemplateGallery;
  canvasNodeCount: number;
  openConfirm: OpenConfirm;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {gallery.filteredTemplates.map((tpl: TemplateOption) => (
        <TemplateCard
          key={tpl.key}
          tpl={tpl}
          onPick={() => {
            if (canvasNodeCount === 0) {
              gallery.loadReplace(tpl.key);
            } else {
              gallery.setSelectedTemplateKey(tpl.key);
            }
          }}
          onRequestDelete={() => {
            openConfirm(
              "Delete Template",
              "Are you sure you want to permanently delete this custom template?",
              () => gallery.deleteTemplate(tpl.key),
              "Delete"
            );
          }}
        />
      ))}
    </div>
  );
}
