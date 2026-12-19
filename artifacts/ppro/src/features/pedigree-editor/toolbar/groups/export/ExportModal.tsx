import {
  FileCode,
  FileJson,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Presentation,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PedigreeSummaryPanel } from "@/components/shared/PedigreeSummaryPanel";
import { ProtectFileDialog } from "@/components/shared/ProtectFileDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { countPlaceholders, stripPlaceholders } from "@/lib/placeholderFilter";

export interface ExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportingFormat: string | null;
  handleExportReport: () => void;
  handleExportPDF: () => void;
  handleExportPPTX: () => void;
  handleExportPNG: (options?: { transparent?: boolean }) => void;
  handleExportSVG: (options?: { transparent?: boolean }) => void;
  /** With a password the file is encrypted. */
  handleExportPPRO: (password?: string) => void;
  handleExportJSON: () => void;
  handleExportPED: () => void;
  pedigreeTitle: string;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
}

export function ExportModal({
  open,
  onOpenChange,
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
}: ExportModalProps) {
  const [pngTransparent, setPngTransparent] = useState(false);
  const [svgTransparent, setSvgTransparent] = useState(false);
  const [isProtecting, setIsProtecting] = useState(false);

  useEffect(() => {
    if (!open) {
      setPngTransparent(false);
      setSvgTransparent(false);
    }
  }, [open]);

  const formattedDate = useMemo(
    () => new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
    [],
  );

  const exportCategories = [
    {
      title: "Clinical documentation",
      description: "Counseling reports and slide decks",
      items: [
        {
          id: "report",
          name: "Clinical Report PDF",
          description: "2-page summary with pedigree chart, counts, and validation notes.",
          icon: ShieldCheck,
          action: handleExportReport,
        },
        {
          id: "pptx",
          name: "PowerPoint (.pptx)",
          description: "Widescreen slide deck with editable vector shapes.",
          icon: Presentation,
          action: handleExportPPTX,
        },
      ],
    },
    {
      title: "Pedigree graphics",
      description: "Print and EMR-ready diagrams",
      items: [
        {
          id: "pdf",
          name: "Landscape PDF",
          description: "High-DPI printable diagram with legend.",
          icon: FileText,
          action: handleExportPDF,
        },
        {
          id: "png",
          name: "PNG image",
          description: "High-resolution raster image for documents and EMRs.",
          icon: ImageIcon,
          action: () => handleExportPNG({ transparent: pngTransparent }),
        },
        {
          id: "svg",
          name: "Vector SVG",
          description: "Scalable XML graphic for publication editing.",
          icon: FileCode,
          action: () => handleExportSVG({ transparent: svgTransparent }),
        },
      ],
    },
    {
      title: "Data exchange",
      description: "Pedigree PRO files and bioinformatics formats",
      items: [
        {
          id: "ppro",
          name: "PRO Backup (.ppro)",
          description: "The full chart with earlier versions and notes. Not encrypted.",
          icon: FileJson,
          action: () => handleExportPPRO(),
        },
        {
          id: "ppro-protected",
          name: "PRO Backup with password",
          description: "The same .ppro file, encrypted. It opens only with the password you choose.",
          icon: Lock,
          action: () => setIsProtecting(true),
        },
        {
          id: "json",
          name: "JSON",
          description: "Structured pedigree JSON for external tooling.",
          icon: FileCode,
          action: handleExportJSON,
        },
        {
          id: "ped",
          name: "Linkage PED (.ped)",
          description: "PLINK/GATK lineage table for genetics analysis.",
          icon: FileText,
          action: handleExportPED,
        },
      ],
    },
  ];

  const isBusy = Boolean(exportingFormat);
  const filteredSummary = useMemo(() => stripPlaceholders(canvasNodes, canvasEdges), [canvasNodes, canvasEdges]);
  const placeholderCount = useMemo(() => countPlaceholders(canvasNodes, canvasEdges), [canvasNodes, canvasEdges]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(36rem,calc(100dvh-2rem))]">
        <PedigreeSummaryPanel
          title={pedigreeTitle}
          subtitle={`Exported on ${formattedDate}`}
          nodes={filteredSummary.nodes}
          edges={filteredSummary.edges}
          footerText="All exports are generated locally on your device. No clinical data leaves this environment."
        />

        <div className="min-h-0 flex-1 flex flex-col">
          <div className="shrink-0 border-b border-border px-6 py-4 pr-12">
            <DialogTitle>Export Pedigree</DialogTitle>
            <DialogDescription className="mt-0.5">
              Choose a clinical document, graphic, or data exchange format.
            </DialogDescription>
            {placeholderCount > 0 && (
              <p className="mt-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                {placeholderCount} unasked {placeholderCount === 1 ? "placeholder" : "placeholders"} excluded from
                non-.ppro exports
              </p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {exportCategories.map((category) => (
              <section key={category.title} className="space-y-2.5">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">{category.title}</h4>
                  <p className="text-[11px] text-muted-foreground">{category.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {category.items.map((item) => {
                    const Icon = item.icon;
                    const isExporting = exportingFormat?.toLowerCase() === item.id;
                    return (
                      <div
                        key={item.id}
                        className="group flex flex-col justify-between rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={item.action}
                          disabled={isBusy}
                          className="flex items-start gap-3 p-3 text-left w-full rounded-lg disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed"
                        >
                          <div className="w-9 h-9 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-foreground/80 group-hover:text-primary transition-colors">
                            {isExporting ? (
                              <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                            ) : (
                              <Icon className="w-4 h-4" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                              {isExporting ? `Exporting ${item.name}…` : item.name}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </button>

                        {(item.id === "png" || item.id === "svg") && (
                          <label className="flex items-center gap-2 px-3 py-2 border-t border-border/70 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer select-none">
                            <input
                              type="checkbox"
                              disabled={isBusy}
                              checked={item.id === "png" ? pngTransparent : svgTransparent}
                              onChange={(e) => {
                                if (item.id === "png") {
                                  setPngTransparent(e.target.checked);
                                } else {
                                  setSvgTransparent(e.target.checked);
                                }
                              }}
                              className="w-3.5 h-3.5 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                            />
                            <span>Transparent background</span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
        <ProtectFileDialog open={isProtecting} onOpenChange={setIsProtecting} onSave={handleExportPPRO} />
      </DialogContent>
    </Dialog>
  );
}
