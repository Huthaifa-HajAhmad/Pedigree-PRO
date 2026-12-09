import { NODE_SIZE as DEFAULT_NODE_SIZE, NODE_GAP as DEFAULT_NODE_GAP, GEN_GRID as DEFAULT_GEN_GRID } from "@/features/pedigree-editor/canvas/types";
import type { DocumentBounds } from "@/lib/layout-bounds";

export interface CanvasConfig {
  nodeSize: number;
  nodeGap: number;
  genGrid: number;
  edgeWidthNormal: number;
  edgeWidthSelected: number;
  edgeDropOffset: number;
  carrierDotRadius: number;
  annFontSize: number;
  annDefaultPos: "above" | "below" | "left" | "right";
  edgeColor: string;
  nodeStrokeColor: string;
  annFontFamily: string;
  annBold: boolean;
  annUppercase: boolean;
  gridOpacity: number;
  genotypeMutantColor: string;
  genotypeWildtypeColor: string;
  genotypeSeparatorColor: string;
  showGenotypes: boolean;
  genotypeFontSize: number;
  genotypeOffset: number;
  toolbarHeight?: number;
  gridStyle?: "lines" | "dots" | "crosses";
  autoLabelFontSize?: number;
  autoLabelColor?: string;
  devMode?: boolean;
  autoFitLayout?: boolean;
  showAge?: boolean;
  ageFontSize?: number;
  showRelationshipLabels?: boolean;
  sibshipDropHeight?: number;
  twinGapMono?: number;
  twinGapDizygotic?: number;
  coupleSpacing?: number;
  hSpacing?: number;
  crossingMinimizationSweeps?: number;
  edgeArcRadius?: number;
  showEdgeBridges?: boolean;
  /** Optional document size limit. Undefined means no limit. */
  documentBounds?: DocumentBounds;
}

export const DEFAULT_CANVAS_CONFIG: CanvasConfig = {
  nodeSize: DEFAULT_NODE_SIZE,
  nodeGap: DEFAULT_NODE_GAP,
  genGrid: DEFAULT_GEN_GRID,
  edgeWidthNormal: 1.5,
  edgeWidthSelected: 2.5,
  edgeDropOffset: 40,
  carrierDotRadius: 5,
  annFontSize: 12,
  annDefaultPos: "below",
  edgeColor: "#000000",
  nodeStrokeColor: "",
  annFontFamily: "Inter, sans-serif",
  annBold: true,
  annUppercase: false,
  gridOpacity: 0.10,
  genotypeMutantColor: "#EF4444",
  genotypeWildtypeColor: "#4B5563",
  genotypeSeparatorColor: "#9CA3AF",
  showGenotypes: true,
  genotypeFontSize: 12,
  genotypeOffset: 3,
  toolbarHeight: 96,
  gridStyle: "lines",
  autoLabelFontSize: 12,
  autoLabelColor: "",
  devMode: false,
  autoFitLayout: true,
  showAge: true,
  ageFontSize: 10,
  showRelationshipLabels: true,
  sibshipDropHeight: 30,
  twinGapMono: DEFAULT_NODE_SIZE * 0.55,
  twinGapDizygotic: DEFAULT_NODE_SIZE * 0.8,
  coupleSpacing: DEFAULT_NODE_GAP,
  hSpacing: Math.round(DEFAULT_NODE_GAP * 110 / 96.8),
  crossingMinimizationSweeps: 15,
  edgeArcRadius: 6,
  showEdgeBridges: true,
};
