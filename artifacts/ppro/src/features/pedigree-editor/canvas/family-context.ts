import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "./types";
import { computeLabelBelowHeight, computeAnnotationMaxBottom } from "./canvasUtils";
import { getIntermediateNodes } from "./intermediate-nodes";
import { computeMaxLoopTrackOnRow } from "./loop-tracks";
import { computeSibshipGroupTrackAndMax } from "./sibship-group-track";
import type { FamilyEdgeType } from "./family-groups";

export const MIN_BAR_CHILD_GAP = 30;

/** The config values that size a family's labels and the gap above its bar. */
export type FamilyMetrics = Pick<CanvasConfig,
  "sibshipDropHeight" | "showGenotypes" | "genotypeFontSize" | "genotypeOffset" | "autoLabelFontSize" | "showAge" | "ageFontSize"
>;

/** Everything the family drawing reads. The caller passes the canvas config it draws with. */
export interface FamilyDropInput {
  parentIds: string[];
  childIds: string[];
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  edgeType: FamilyEdgeType;
  annotations: PedigreeAnnotation[];
  showAutoLabels: boolean;
  autoLabels?: Map<string, string>;
  parentOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  config: CanvasConfig;
}

/** The family drawing's shared numbers, worked out once per family. */
export interface FamilyContext {
  input: FamilyDropInput;
  parents: PedigreeNode[];
  children: PedigreeNode[];
  nodeSize: number;
  showBridges: boolean;
  arcRadius: number;
  hasIntermediate: boolean;
  /** Height of the bar that feeds several children. */
  barY: number;
  /** Twin groups of children, keyed by twin group id, in child order. */
  twinGroups: Map<string, PedigreeNode[]>;
  /** Twin type and group of each twin child, keyed by child id. */
  twinMap: Map<string, { twinGroup: string; twinType?: "m" | "d" }>;
  twinChildIds: Set<string>;
  /** Where a child's drop ends (its top edge, with its offset). */
  childTop: (child: PedigreeNode) => number;
  /** The bottom of the parents' symbols and their labels, plus any annotations. */
  maxBottom: number;
}

export interface LabelBottomOptions {
  annotations: PedigreeAnnotation[];
  nodeSize: number;
  showAutoLabels: boolean;
  autoLabels?: Map<string, string>;
  parentOffsets?: Map<string, number>;
  config?: FamilyMetrics;
}

/** The lowest point of a family's parent symbols, their labels, the people between the partners, and annotations. */
export function familyLabelBottom(
  parentIds: string[], nodes: PedigreeNode[], nodeMap: Map<string, PedigreeNode>, options: LabelBottomOptions,
): number {
  const { nodeSize, parentOffsets, config } = options;
  const parents = parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  const [first, second] = parents;
  const between = parentIds.length === 2 && first && second
    ? getIntermediateNodes(first, second, nodes, parentOffsets)
    : [];
  const labelNodes = [...parents, ...between];
  const maxAnnBottom = computeAnnotationMaxBottom(
    labelNodes.map((n) => n.id), options.annotations, nodeMap, nodeSize, options.showAutoLabels, options.autoLabels, parentOffsets, config,
  );
  let maxNodeBottom = -Infinity;
  for (const n of labelNodes) {
    const nOff = parentOffsets?.get(n.id) ?? 0;
    const autoLabel = options.showAutoLabels ? options.autoLabels?.get(n.id) : undefined;
    const labelH = computeLabelBelowHeight(n, autoLabel, config);
    maxNodeBottom = Math.max(maxNodeBottom, n.y + nOff + nodeSize / 2 + labelH);
  }
  return Math.max(maxNodeBottom, maxAnnBottom);
}

function twinMapOf(edges: PedigreeEdge[], childIds: string[]) {
  const map = new Map<string, { twinGroup: string; twinType?: "m" | "d" }>();
  for (const e of edges) {
    if (e.type === "parent-child" && e.twinGroup && childIds.includes(e.targetId)) {
      map.set(e.targetId, { twinGroup: e.twinGroup, twinType: e.twinType });
    }
  }
  return map;
}

function twinGroupsOf(children: PedigreeNode[], twinMap: Map<string, { twinGroup: string; twinType?: "m" | "d" }>) {
  const groups = new Map<string, PedigreeNode[]>();
  for (const c of children) {
    const t = twinMap.get(c.id);
    if (t) {
      if (!groups.has(t.twinGroup)) groups.set(t.twinGroup, []);
      groups.get(t.twinGroup)!.push(c);
    }
  }
  return groups;
}

/** The family's shared context, or null when it has no parents or no children to draw. */
export function buildFamilyContext(input: FamilyDropInput): FamilyContext | null {
  const { parentIds, childIds, nodes, config, parentOffsets, childOffsets } = input;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const parents = parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  const children = childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (parents.length === 0 || children.length === 0) return null;

  const nodeSize = config.nodeSize;
  const hasIntermediate = parents.length === 2 && getIntermediateNodes(parents[0]!, parents[1]!, nodes, parentOffsets).length > 0;
  const childTop = (c: PedigreeNode) => c.y + (childOffsets?.get(c.id) ?? 0) - nodeSize / 2;
  const childTopY = Math.min(...children.map((c) => c.y + (childOffsets?.get(c.id) ?? 0))) - nodeSize / 2;
  const maxBottom = familyLabelBottom(parentIds, nodes, nodeMap, {
    annotations: input.annotations, nodeSize, showAutoLabels: input.showAutoLabels,
    autoLabels: input.autoLabels, parentOffsets, config,
  });

  const rowY = parents[0] ? parents[0].y + (parentOffsets?.get(parents[0].id) ?? 0) : 0;
  const maxTrackIndex = computeMaxLoopTrackOnRow(rowY, input.edges, nodes, parentOffsets);
  const { track: sibTrack, maxTrack: maxSibTrack } = computeSibshipGroupTrackAndMax(
    parentIds, childIds, input.edges, nodes, parentOffsets, childOffsets,
  );
  const dropHeight = config.sibshipDropHeight ?? MIN_BAR_CHILD_GAP;
  const barY = Math.max(
    childTopY - dropHeight - sibTrack * 12,
    maxBottom + 22 + maxTrackIndex * 8 + (maxSibTrack - sibTrack) * 12,
  );

  const twinMap = twinMapOf(input.edges, childIds);
  const twinGroups = twinGroupsOf(children, twinMap);
  const twinChildIds = new Set<string>();
  for (const members of twinGroups.values()) {
    if (members.length >= 2) for (const m of members) twinChildIds.add(m.id);
  }

  return {
    input,
    parents,
    children,
    nodeSize,
    showBridges: config.showEdgeBridges !== false,
    arcRadius: config.edgeArcRadius ?? 6,
    hasIntermediate,
    barY,
    twinGroups,
    twinMap,
    twinChildIds,
    childTop,
    maxBottom,
  };
}
