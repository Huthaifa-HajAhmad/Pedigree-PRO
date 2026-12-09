import { ShieldCheck, Presentation, FileText, FileJson, Image as ImageIcon, FileCode } from "lucide-react";
import type { ReactNode } from "react";

export interface ExportItem {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  action: () => void;
  /** Set for the image formats that offer a transparent-background option. */
  transparencyKey?: "png" | "svg";
}

export interface ExportCategory {
  title: string;
  description: string;
  items: ExportItem[];
}

export interface ExportHandlers {
  handleExportReport: () => void;
  handleExportPDF: () => void;
  handleExportPPTX: () => void;
  handleExportPNG: (options?: { transparent?: boolean }) => void;
  handleExportSVG: (options?: { transparent?: boolean }) => void;
  handleExportPPRO: () => void;
  handleExportJSON: () => void;
  handleExportPED: () => void;
}

export type TransparentOptions = Record<"png" | "svg", boolean>;

/** The three groups of export formats, with the actions wired to the current transparency options. */
export function buildExportCategories(h: ExportHandlers, transparent: TransparentOptions): ExportCategory[] {
  return [clinicalDocumentation(h), pedigreeGraphics(h, transparent), rawDataExchange(h)];
}

function clinicalDocumentation(h: ExportHandlers): ExportCategory {
  return {
    title: "Clinical Documentation",
    description: "Counseling-ready summaries and reports",
    items: [
      {
        id: "report",
        name: "Clinical Report PDF",
        description: "Comprehensive 2-page report with pedigree chart, statistics, and validation analysis.",
        icon: <ShieldCheck className="w-5 h-5 text-teal-500" />,
        action: h.handleExportReport,
      },
      {
        id: "pptx",
        name: "PowerPoint Presentation",
        description: "Editable vector shapes slide deck formatted in a widescreen landscape template.",
        icon: <Presentation className="w-5 h-5 text-orange-500" />,
        action: h.handleExportPPTX,
      },
    ],
  };
}

function pedigreeGraphics(h: ExportHandlers, transparent: TransparentOptions): ExportCategory {
  return {
    title: "Pedigree Graphics",
    description: "High-resolution visuals and prints",
    items: [
      {
        id: "pdf",
        name: "Landscape PDF Diagram",
        description: "High-DPI printable PDF of the canvas diagram with an auto-updating legend.",
        icon: <FileText className="w-5 h-5 text-rose-500" />,
        action: h.handleExportPDF,
      },
      {
        id: "png",
        name: "High-Res PNG Image",
        description: "High-fidelity raster bitmap image suitable for electronic medical records (EMR).",
        icon: <ImageIcon className="w-5 h-5 text-sky-500" />,
        action: () => h.handleExportPNG({ transparent: transparent.png }),
        transparencyKey: "png",
      },
      {
        id: "svg",
        name: "Vector SVG Graphic",
        description: "Scalable vector graphics XML format for web rendering and high-quality editing.",
        icon: <FileCode className="w-5 h-5 text-violet-500" />,
        action: () => h.handleExportSVG({ transparent: transparent.svg }),
        transparencyKey: "svg",
      },
    ],
  };
}

function rawDataExchange(h: ExportHandlers): ExportCategory {
  return {
    title: "Raw Data Exchange",
    description: "Interoperable backup and clinical exchange",
    items: [
      {
        id: "ppro",
        name: "PRO Backup (.ppro)",
        description: "Complete encrypted profile backup containing pedigree nodes, edges, history, and notes.",
        icon: <FileJson className="w-5 h-5 text-teal-600" />,
        action: h.handleExportPPRO,
      },
      {
        id: "json",
        name: "Standard JSON",
        description: "Plain text machine-readable JSON structure for database exchange and API integrations.",
        icon: <FileCode className="w-5 h-5 text-slate-500" />,
        action: h.handleExportJSON,
      },
      {
        id: "ped",
        name: "Linkage PED (.ped)",
        description: "Standard PLINK/GATK lineage format for genetics research and linkage analysis.",
        icon: <FileText className="w-5 h-5 text-indigo-500" />,
        action: h.handleExportPED,
      },
    ],
  };
}
