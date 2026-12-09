import { memo } from "react";
import type { PedigreeNode, PedigreeAnnotation, PedigreeEdge } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { sameLabelMap } from "./connector-geometry-cache";
import { familyDropPaths } from "./family-geometry";

interface SibshipGroupProps {
  parentIds: string[];
  childIds: string[];
  nodes: PedigreeNode[];
  edges?: PedigreeEdge[];
  invalid: boolean;
  edgeType?: "couple" | "consanguinity" | "divorced" | "separated";
  annotations?: PedigreeAnnotation[];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  parentOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  /** From connectorGeometryKey: changes only when something this family's drawing reads changes. */
  geometryKey: string;
}

function sameStrings(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

// `nodes`, `edges` and the offset maps get a new identity on many drag frames, so they are
// not compared here. The geometry key already covers every position, offset and edge the drawing reads.
function sameSibshipGeometry(prev: SibshipGroupProps, next: SibshipGroupProps): boolean {
  return prev.geometryKey === next.geometryKey
    && sameStrings(prev.parentIds, next.parentIds)
    && sameStrings(prev.childIds, next.childIds)
    && prev.annotations === next.annotations
    && sameLabelMap(prev.autoLabels, next.autoLabels)
    && prev.showAutoLabels === next.showAutoLabels
    && prev.invalid === next.invalid
    && prev.edgeType === next.edgeType;
}

function SibshipGroupDrawing({ parentIds, childIds, nodes, edges = [], invalid, edgeType = "couple", annotations = [], showAutoLabels = false, autoLabels, parentOffsets, childOffsets }: SibshipGroupProps) {
  const cfg = useCanvasConfig();
  const stroke = invalid ? "hsl(var(--destructive))" : (cfg.config.edgeColor || "#000000").startsWith("hsl(") ? "hsl(var(--foreground) / 0.5)" : (cfg.config.edgeColor || "#000000");
  const sw = invalid ? 2 : cfg.config.edgeWidthNormal;
  const dash = invalid ? "5 3" : undefined;

  const paths = familyDropPaths({
    parentIds, childIds, nodes, edges, edgeType, annotations, showAutoLabels, autoLabels, parentOffsets, childOffsets, config: cfg.config,
  });
  if (!paths) return null;
  return <path d={paths.join(" ")} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="square" />;
}

export const SibshipGroup = memo(SibshipGroupDrawing, sameSibshipGeometry);
