import { getModuleCanvasConfig, type CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeNode, PedigreeAnnotation } from "./types";

// The part of the drawing settings that changes how far labels reach below a person.
export type LabelDrawingConfig = Pick<CanvasConfig, "showGenotypes" | "genotypeFontSize" | "genotypeOffset" | "sibshipDropHeight" | "showAge" | "ageFontSize" | "autoLabelFontSize">;

/**
 * Computes the vertical height occupied by a node's labels below the node box.
 */
export function computeLabelBelowHeight(
  node: PedigreeNode,
  autoLabel?: string,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number; autoLabelFontSize?: number; showAge?: boolean; ageFontSize?: number }
): number {
  const cfg = config || getModuleCanvasConfig();
  const autoLabelFontSize = cfg.autoLabelFontSize ?? 12;
  const showAgeSetting = cfg.showAge ?? true;
  const ageFontSize = cfg.ageFontSize ?? autoLabelFontSize;
  const ageH = ageFontSize + 3;
  let h = 0;
  if (autoLabel) {
    h = autoLabelFontSize + 5;
  } else if (node.label) {
    h = 14;
  }
  if (showAgeSetting && (node.age || node.dob)) {
    h = h > 0 ? h + ageH : ageH + 3;
  }
  if (node.condition) {
    h = h > 0 ? h + 11 : 14;
  }
  if (cfg.showGenotypes) {
    const genotypes = [
      node.genotype,
      node.genotype2,
      ...(node.additionalGenotypes || [])
    ].filter((g): g is string => typeof g === "string" && g !== "");

    genotypes.forEach((g, idx) => {
      if (idx === 0) {
        h += (cfg.genotypeFontSize ?? 12) + (cfg.genotypeOffset ?? 3);
      } else {
        h += (cfg.genotypeFontSize ?? 12) + 2;
      }
    });
  }
  return h;
}

/**
 * Computes the lowest coordinate (Y) of annotations/labels for a group of nodes.
 */
export function computeAnnotationMaxBottom(
  parentIds: string[],
  annotations: PedigreeAnnotation[],
  nodeMap: Map<string, PedigreeNode>,
  S: number,
  showAutoLabels: boolean,
  autoLabels?: Map<string, string>,
  parentOffsets?: Map<string, number>,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number }
): number {
  let maxBottom = -Infinity;
  const parentBelowMap = new Map<string, PedigreeAnnotation[]>();
  for (const ann of annotations) {
    if (parentIds.includes(ann.nodeId) && ann.position === "below" && !ann.hidden) {
      if (!parentBelowMap.has(ann.nodeId)) parentBelowMap.set(ann.nodeId, []);
      parentBelowMap.get(ann.nodeId)!.push(ann);
    }
  }
  for (const [, anns] of parentBelowMap) {
    const pid = anns[0]!.nodeId;
    const p = nodeMap.get(pid);
    if (!p) continue;
    const pOff = parentOffsets?.get(pid) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(p.id) : undefined;
    const labelH = computeLabelBelowHeight(p, autoLabel, config);
    let stackY = p.y + pOff + S / 2 + labelH + 4;
    for (const ann of anns) {
      const fs = ann.fontSize ?? 12;
      const boxH = fs + 8;
      const bottom = stackY + boxH;
      maxBottom = Math.max(maxBottom, bottom);
      stackY += boxH + 5;
    }
  }
  return maxBottom;
}
