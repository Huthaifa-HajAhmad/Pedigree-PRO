import { Download, Share2 } from "lucide-react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { ExportModal } from "@/features/pedigree-editor/toolbar/groups/export/ExportModal";

export interface ShareGroupProps {
  setShowShareModal: (v: boolean) => void;
  showExportMenu: boolean;
  setShowExportMenu: (v: boolean) => void;
  exportingFormat: string | null;
  handleExportReport: () => void;
  handleExportPDF: () => void;
  handleExportPPTX: () => void;
  handleExportPNG: (options?: { transparent?: boolean }) => void;
  handleExportSVG: (options?: { transparent?: boolean }) => void;
  handleExportPPRO: () => void;
  handleExportJSON: () => void;
  handleExportPED: () => void;
  pedigreeTitle: string;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  labelHidden?: boolean;
}

export function ShareGroup({
  setShowShareModal,
  showExportMenu,
  setShowExportMenu,
  exportingFormat,
  handleExportReport,
  handleExportPDF,
  handleExportPPTX,
  handleExportPNG,
  handleExportSVG,
  handleExportPPRO,
  handleExportJSON,
  handleExportPED,
  pedigreeTitle,
  canvasNodes,
  canvasEdges,
  labelHidden = false,
}: ShareGroupProps) {
  return (
    <div className="flex flex-col justify-between h-full flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-2">
        <button
          type="button"
          data-testid="button-share"
          onClick={() => setShowShareModal(true)}
          title="Share this pedigree"
          aria-label="Share this pedigree"
          className="flex flex-col items-center gap-1.5 min-w-[46px] min-h-[46px] py-1 rounded text-[11px] leading-tight font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <Share2 className="w-5 h-5" />
          <span>Share</span>
        </button>
        <button
          type="button"
          data-testid="button-export"
          onClick={() => setShowExportMenu(true)}
          title="Export pedigree options"
          aria-label="Export pedigree options"
          className="flex flex-col items-center gap-1.5 min-w-[46px] min-h-[46px] py-1 rounded text-[11px] leading-tight font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <Download className="w-5 h-5" />
          <span>Export</span>
        </button>

        <ExportModal
          open={showExportMenu}
          onOpenChange={setShowExportMenu}
          exportingFormat={exportingFormat}
          handleExportReport={handleExportReport}
          handleExportPDF={handleExportPDF}
          handleExportPPTX={handleExportPPTX}
          handleExportPNG={handleExportPNG}
          handleExportSVG={handleExportSVG}
          handleExportPPRO={handleExportPPRO}
          handleExportJSON={handleExportJSON}
          handleExportPED={handleExportPED}
          pedigreeTitle={pedigreeTitle}
          canvasNodes={canvasNodes}
          canvasEdges={canvasEdges}
        />
      </div>
      {!labelHidden && (
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">
          Share
        </div>
      )}
    </div>
  );
}
