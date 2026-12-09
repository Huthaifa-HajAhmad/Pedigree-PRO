import type { PointerEvent } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PedigreeSummaryPanel } from "@/components/shared/PedigreeSummaryPanel";
import type { ExportCategory, ExportItem, TransparentOptions } from "@/features/pedigree-editor/toolbar/groups/share/export-categories";

interface ShareExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: { x: number; y: number };
  onDragStart: (e: PointerEvent) => void;
  pedigreeTitle: string;
  exportedOn: string;
  canvasNodes: any[];
  canvasEdges: any[];
  categories: ExportCategory[];
  exportingFormat: string | null;
  transparent: TransparentOptions;
  onTransparentChange: (format: "png" | "svg", checked: boolean) => void;
  onRun: (item: ExportItem) => void;
  onClose: () => void;
}

/** The "Export Pedigree" dialog: a summary on the left, and the export choices on the right. */
export function ShareExportDialog({
  open, onOpenChange, position, onDragStart, pedigreeTitle, exportedOn, canvasNodes, canvasEdges,
  categories, exportingFormat, transparent, onTransparentChange, onRun, onClose,
}: ShareExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="border border-slate-200 dark:border-slate-800 max-w-5xl p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-lg shadow-2xl flex flex-col md:flex-row h-[80vh] md:h-[580px] max-h-[90vh]"
        style={{
          left: `calc(50% + ${position.x}px)`,
          top: `calc(50% + ${position.y}px)`
        }}
      >
        <PedigreeSummaryPanel
          title={pedigreeTitle}
          subtitle={`Exported on ${exportedOn}`}
          nodes={canvasNodes}
          edges={canvasEdges}
          footerText="All calculations, layouts, and image generations are performed locally within your secure sandbox environment. No data leaves this device."
          onDragStart={onDragStart}
        />

        {/* Right Side: Options Grid */}
        <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-6">
            <ExportDialogHeader />

            <ExportCategoryList
              categories={categories}
              exportingFormat={exportingFormat}
              transparent={transparent}
              onTransparentChange={onTransparentChange}
              onRun={onRun}
            />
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
      </DialogContent>
    </Dialog>
  );
}

function ExportDialogHeader() {
  return (
    <div>
      <DialogTitle className="text-lg font-bold text-foreground">Export Pedigree</DialogTitle>
      <DialogDescription className="text-xs text-muted-foreground mt-0.5">
        Download this pedigree canvas in clinical document, high-resolution graphic, or raw data formats.
      </DialogDescription>
    </div>
  );
}

function ExportCategoryList({
  categories, exportingFormat, transparent, onTransparentChange, onRun,
}: {
  categories: ExportCategory[];
  exportingFormat: string | null;
  transparent: TransparentOptions;
  onTransparentChange: (format: "png" | "svg", checked: boolean) => void;
  onRun: (item: ExportItem) => void;
}) {
  return (
    <div className="space-y-6">
      {categories.map((category) => (
        <div key={category.title} className="space-y-2.5">
          <div>
            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{category.title}</h4>
            <p className="text-[9px] text-muted-foreground/80">{category.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {category.items.map((item) => (
              <ExportItemCard
                key={item.id}
                item={item}
                exporting={exportingFormat === item.id}
                busy={!!exportingFormat}
                transparent={item.transparencyKey ? transparent[item.transparencyKey] : false}
                onTransparentChange={(checked) => item.transparencyKey && onTransparentChange(item.transparencyKey, checked)}
                onRun={() => onRun(item)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One export choice: an icon, its name and description, and a transparency option for images. */
function ExportItemCard({ item, exporting, busy, transparent, onTransparentChange, onRun }: {
  item: ExportItem;
  exporting: boolean;
  busy: boolean;
  transparent: boolean;
  onTransparentChange: (checked: boolean) => void;
  onRun: () => void;
}) {
  return (
    <div
      className="group flex flex-col justify-between p-3 rounded-lg border border-border/60 bg-card hover:bg-accent/40 hover:border-border transition-all"
    >
      <button
        type="button"
        onClick={onRun}
        disabled={busy}
        className="flex items-start text-left w-full disabled:opacity-50 focus:outline-none"
      >
        <div className="p-1.5 rounded bg-accent group-hover:bg-background transition-colors mr-3 mt-0.5 flex-shrink-0">
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
          ) : (
            item.icon
          )}
        </div>
        <div className="min-w-0">
          <h5 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
            {item.name}
          </h5>
          <p className="text-[10px] text-muted-foreground leading-normal mt-0.5 pr-2">
            {item.description}
          </p>
        </div>
      </button>

      {item.transparencyKey && (
        <TransparencyOption checked={transparent} onChange={onTransparentChange} />
      )}
    </div>
  );
}

function TransparencyOption({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label
      className="flex items-center gap-1.5 mt-2.5 pt-2.5 border-t border-border/40 text-[10px] font-medium text-slate-500 dark:text-slate-400 hover:text-foreground cursor-pointer select-none w-full"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          e.stopPropagation();
          onChange(e.target.checked);
        }}
        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 w-3.5 h-3.5"
      />
      <span>Transparent Background</span>
    </label>
  );
}
