import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

export interface CanvasData {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
}

export type IssueSeverity = "error" | "warning";

export type IssueType =
  | "self_loop"
  | "cycle"
  | "duplicate_edge"
  | "couple_parent_conflict"
  | "orphaned_edge"
  | "isolated_node"
  | "multi_couple"
  | "single_parent"
  | "invalid_parent_type"
  | "invalid_partner_type"
  | "too_many_parents"
  | "same_sex_parents"
  | "same_sex_couple"
  | "sibling_marriage"
  | "incest_union";

export interface ValidationIssue {
  id: string;
  type: IssueType;
  severity: IssueSeverity;
  message: string;
  detail?: string;
  nodeIds: string[];
  edgeIds: string[];
}

export interface ValidationResult {
  issues: ValidationIssue[];
  errorCount: number;
  warningCount: number;
  invalidNodeIds: Set<string>;
  invalidEdgeIds: Set<string>;
}
