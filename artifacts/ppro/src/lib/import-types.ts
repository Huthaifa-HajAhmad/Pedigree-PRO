import type { DocumentBounds } from "./layout-bounds";
import type { PhenotypeStatus } from "./risk-phenotype";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

export interface CanvasData {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
}

/** Layout settings for arranging an imported pedigree. Missing values use the defaults. */
export interface ImportLayoutOptions {
  coupleSpacing?: number;
  documentBounds?: DocumentBounds;
}

export interface ParseResult {
  canvasData: CanvasData;
  suggestedTitle: string;
  familyIds: string[];
  warnings: string[];
}

// Internal intermediate representation: one person as read from a file.
export interface Individual {
  rawId: string;
  familyId: string;
  fatherId: string | null;
  motherId: string | null;
  sex: "male" | "female" | "unknown";
  affected: boolean;
  affectedLevel: number;
  // Set by formats that record affected, unaffected and not-examined people (PED). Other formats leave it out.
  phenotypeStatus?: PhenotypeStatus;
  name: string;
  age: string;
}

export interface ExtendedIndividual extends Individual {
  type?: "male" | "female" | "unknown" | "pregnancy" | "sab";
  deceased: boolean;
  proband: boolean;
  adopted: boolean;
  notes: string;
  twinGroup: string | null;
  twinType: "m" | "d" | null;
  consanguinityGroup: string | null;
}
