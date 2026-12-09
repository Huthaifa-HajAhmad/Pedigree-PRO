import type { PointerEventHandler, RefObject } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TemplateCardColumn } from "./TemplateCardColumn";
import { TemplateCategoryPanel } from "./TemplateCategoryPanel";
import { TemplateInsertPanel } from "./TemplateInsertPanel";
import type { OpenConfirm } from "./types";
import type { TemplateGallery } from "./use-template-gallery";

/** The "Template Library" dialog: a sidebar on the left and the template tiles on the right. */
export function TemplateGalleryDialog({
  open, position, onPointerDown, gallery, canvasNodeCount, openConfirm, onClose, onOpenChange, returnFocusRef,
}: {
  open: boolean;
  position: { x: number; y: number };
  onPointerDown: PointerEventHandler;
  gallery: TemplateGallery;
  canvasNodeCount: number;
  openConfirm: OpenConfirm;
  onClose: () => void;
  onOpenChange: (open: boolean) => void;
  /** The control that gets keyboard focus again when the dialog closes. */
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        className="border border-slate-200 dark:border-slate-800 max-w-5xl p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-lg shadow-2xl flex flex-col md:flex-row h-[80vh] md:h-[580px] max-h-[90vh]"
        style={{
          left: `calc(50% + ${position.x}px)`,
          top: `calc(50% + ${position.y}px)`,
        }}
      >
        <GallerySidebar
          selectedKey={gallery.selectedTemplateKey}
          gallery={gallery}
          canvasNodeCount={canvasNodeCount}
          openConfirm={openConfirm}
          onPointerDown={onPointerDown}
        />

        {/* Right Side: Options Grid */}
        <TemplateCardColumn
          gallery={gallery}
          canvasNodeCount={canvasNodeCount}
          openConfirm={openConfirm}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Left column: the category list, or the insert choices once a template is picked. */
function GallerySidebar({ selectedKey, gallery, canvasNodeCount, openConfirm, onPointerDown }: {
  selectedKey: string | null;
  gallery: TemplateGallery;
  canvasNodeCount: number;
  openConfirm: OpenConfirm;
  onPointerDown: PointerEventHandler;
}) {
  return (
    <div className="w-full md:w-[280px] bg-slate-50/50 dark:bg-slate-950/40 p-5 flex flex-col justify-between border-r border-slate-200 dark:border-slate-800/60 shrink-0 overflow-y-auto">
      {selectedKey === null ? (
        <TemplateCategoryPanel
          activeCategory={gallery.activeCategory}
          onSelectCategory={gallery.setActiveCategory}
          onPointerDown={onPointerDown}
          canvasNodeCount={canvasNodeCount}
          saveForm={gallery.saveForm}
        />
      ) : (
        <TemplateInsertPanel
          selectedKey={selectedKey}
          openConfirm={openConfirm}
          onBack={() => gallery.setSelectedTemplateKey(null)}
          onReplace={gallery.loadReplace}
          onAppend={gallery.loadAppend}
        />
      )}

      <div className="text-[9px] text-slate-400 dark:text-slate-500 leading-relaxed hidden md:block">
        All templates load instantly and run locally on your device. Overwriting will clear local undo history.
      </div>
    </div>
  );
}
