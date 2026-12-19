import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { ThemeId } from "@/lib/theme";

export interface PedigreeFeature {
  id: string;
  text: string;
  hpoId?: string;
  onsetAge?: string;
}

export interface NodeInterviewMeta {
  statusUnknown?: boolean;
  /** True once a clinician has explicitly answered clinical status (even if Unknown). */
  statusAsked?: boolean;
  sexUnknown?: boolean;
  ageUnknown?: boolean;
  featuresUnknown?: boolean;
  sibsAsked?: "none" | "unknown" | "done";
  childrenAsked?: "none" | "unknown" | "done";
  parentsUnknown?: boolean;
}

export interface PedigreeNode {
  id: string;
  type: "male" | "female" | "unknown" | "pregnancy" | "sab";
  affected: boolean;
  affectedLevel?: number;
  carrier: boolean;
  deceased: boolean;
  proband: boolean;
  adopted?: boolean;
  label: string;
  age: string;
  dob?: string;
  condition?: string;
  notes?: string;
  insideText?: string;
  x: number;
  y: number;
  pinned?: boolean;
  color?: string;
  color2?: string;
  colorQ1?: string;
  colorQ2?: string;
  colorQ3?: string;
  colorQ4?: string;
  genotype?: string;
  shading?: string;
  genotype2?: string;
  additionalGenotypes?: string[];
  stillbirth?: boolean;
  features?: PedigreeFeature[];
  isPlaceholder?: boolean;
  interview?: NodeInterviewMeta;
}

export type CoupleEdgeType = "couple" | "consanguinity" | "divorced" | "separated";

export interface CoupleEdge {
  id: string;
  type: CoupleEdgeType;
  sourceId: string;
  targetId: string;
  inverted?: boolean;
  twinGroup?: never;
  twinType?: never;
}

export interface ParentChildEdge {
  id: string;
  type: "parent-child";
  sourceId: string;
  targetId: string;
  twinGroup?: string;
  twinType?: "m" | "d";
  inverted?: never;
}

export type PedigreeEdge = CoupleEdge | ParentChildEdge;

export interface RawPedigreeEdge {
  id?: unknown;
  type?: unknown;
  sourceId?: unknown;
  targetId?: unknown;
  twinGroup?: unknown;
  twinType?: unknown;
  inverted?: unknown;
}

export function isCoupleEdge(edge: PedigreeEdge): edge is CoupleEdge {
  return edge.type !== "parent-child";
}

export function isParentChildEdge(edge: PedigreeEdge): edge is ParentChildEdge {
  return edge.type === "parent-child";
}

export interface PedigreeAnnotation {
  id: string;
  nodeId: string;
  text: string;
  color: string;
  fontSize: number;
  position: "above" | "below" | "left" | "right";
  offsetX?: number;
  offsetY?: number;
  hidden?: boolean;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  x?: number;
  y?: number;
}

export interface CanvasData {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  annotations: PedigreeAnnotation[];
  settings?: {
    themeId?: ThemeId;
    config?: Partial<CanvasConfig>;
  };
  familyFeatureChips?: Array<{ text: string; hpoId?: string }>;
}

export interface DragState {
  primaryNodeId: string;
  startSVG: { x: number; y: number };
  initialPositions: Record<string, { x: number; y: number }>;
}

export const NODE_SIZE = 44;
export const NODE_GAP = NODE_SIZE * 2.2;
export const GEN_GRID = 120;

export const ANNOTATION_COLORS = [
  "#FFFFFF",
  "#1F2937",
  "#6475F7",
  "#FACC15",
  "#FF4040",
  "#60A5FA",
  "#E879F9",
  "#FB923C",
] as const;
export const ANNOTATION_SIZES = [
  { label: "S", value: 10 },
  { label: "M", value: 12 },
  { label: "L", value: 14 },
  { label: "XL", value: 16 },
] as const;
export const ANNOTATION_POSITIONS = ["above", "below", "left", "right"] as const;
