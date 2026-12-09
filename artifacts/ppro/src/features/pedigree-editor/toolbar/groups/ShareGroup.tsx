import { useMemo, useState } from "react";
import { Share2, Download } from "lucide-react";
import { useDraggable } from "@/hooks/use-draggable";
import { buildExportCategories, type ExportHandlers, type ExportItem } from "@/features/pedigree-editor/toolbar/groups/share/export-categories";
import { ShareExportDialog } from "@/features/pedigree-editor/toolbar/groups/share/ShareExportDialog";

interface ShareGroupProps extends ExportHandlers {
  setShowShareModal: (v: boolean) => void;
  showExportMenu: boolean;
  setShowExportMenu: (v: boolean) => void;
  exportingFormat: string | null;
  pedigreeTitle: string;
  canvasNodes: any[];
  canvasEdges: any[];
  labelHidden?: boolean;
}

export function ShareGroup({
  setShowShareModal, showExportMenu, setShowExportMenu, exportingFormat, pedigreeTitle, canvasNodes, canvasEdges,
  labelHidden = false, ...handlers
}: ShareGroupProps) {
  const { position, onPointerDown } = useDraggable();
  const [transparent, setTransparent] = useState({ png: false, svg: false });
  const formattedDate = useMemo(() => new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }), []);
  const categories = buildExportCategories(handlers, transparent);

  // Runs the export. Unless one is already running, the menu closes shortly after the click.
  const runExport = (item: ExportItem) => {
    item.action();
    if (!exportingFormat) {
      // Wait a tiny bit for action to start before closing
      setTimeout(() => setShowExportMenu(false), 250);
    }
  };

  return (
    <div className="flex flex-col justify-between h-full flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-2">
        <ShareExportButtons onShare={() => setShowShareModal(true)} onExport={() => setShowExportMenu(true)} />

        <ShareExportDialog
          open={showExportMenu}
          onOpenChange={setShowExportMenu}
          position={position}
          onDragStart={onPointerDown}
          pedigreeTitle={pedigreeTitle}
          exportedOn={formattedDate}
          canvasNodes={canvasNodes}
          canvasEdges={canvasEdges}
          categories={categories}
          exportingFormat={exportingFormat}
          transparent={transparent}
          onTransparentChange={(format, checked) => setTransparent((prev) => ({ ...prev, [format]: checked }))}
          onRun={runExport}
          onClose={() => setShowExportMenu(false)}
        />
      </div>
      {!labelHidden && <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">Share</div>}
    </div>
  );
}

/** The "Share" button (opens the share dialog) and the "Export" button (opens the export menu). */
function ShareExportButtons({ onShare, onExport }: { onShare: () => void; onExport: () => void }) {
  return (
    <>
      <button type="button" data-testid="button-share" onClick={onShare} title="Share this pedigree" aria-label="Share this pedigree"
        className="flex flex-col items-center gap-1.5 min-w-[46px] min-h-[46px] py-1 rounded text-[11px] leading-tight font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
        <Share2 className="w-5 h-5" />
        <span>Share</span>
      </button>
      <button
        type="button"
        data-testid="button-export"
        onClick={onExport}
        title="Export pedigree options"
        aria-label="Export pedigree options"
        className="flex flex-col items-center gap-1.5 min-w-[46px] min-h-[46px] py-1 rounded text-[11px] leading-tight font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
        <Download className="w-5 h-5" />
        <span>Export</span>
      </button>
    </>
  );
}
