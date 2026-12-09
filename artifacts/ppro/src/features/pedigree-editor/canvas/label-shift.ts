import type { PedigreeEdge, PedigreeNode } from "./types";
import { getIntermediateNodes } from "./intermediate-nodes";
import { familyGroups } from "./family-groups";

/** The clear space (px) kept between a label's text and a line beside it. */
export const LEG_CLEARANCE = 4;

// Width of one character of label text, in px. Set for the widest label font (12 px), so the box is never too narrow.
const CHAR_WIDTH = 7.2;
// Labels within this many px vertically of each other share a band and can clash.
const LABEL_BAND = 60;
// The two strokes of a consanguinity double line sit this far either side of the loop's centre.
const DOUBLE_LINE_OFFSET = 1.75;
const COUPLE_EDGE_TYPES = new Set<string>(["couple", "consanguinity", "divorced", "separated"]);

export interface LabelBox {
  centre: number;
  halfWidth: number;
}

export interface LabelShiftOptions {
  /** Vertical offsets the screen applies to people, so their lines and labels are placed where they are drawn. */
  offsets?: Map<string, number>;
  /** Automatic labels such as I:1, when they are shown in place of the person's own label. */
  autoLabels?: Map<string, string>;
}

/** The text lines a person's label stack draws: the ID (or automatic label), age, date, condition and genotypes. */
export function labelLines(node: PedigreeNode, autoLabel?: string): string[] {
  const genotypes = [node.genotype, node.genotype2, ...(node.additionalGenotypes ?? [])];
  return [autoLabel || node.label, node.age, node.dob, node.condition, ...genotypes].filter((t): t is string => !!t);
}

function labelHalfWidth(lines: string[]): number {
  return (Math.max(0, ...lines.map((line) => line.length)) * CHAR_WIDTH) / 2;
}

// Number of other labels and lines that would sit in the window a label centred at `centre` needs.
function clashCount(centre: number, halfWidth: number, others: LabelBox[], otherLegs: number[]): number {
  const left = centre - halfWidth - LEG_CLEARANCE;
  const right = centre + halfWidth + LEG_CLEARANCE;
  const labelClashes = others.filter((o) => o.centre - o.halfWidth < right && o.centre + o.halfWidth > left).length;
  const legClashes = otherLegs.filter((x) => x >= left && x <= right).length;
  return labelClashes + legClashes;
}

/**
 * How far to move a label sideways so that it clears the lines leaving its person's bottom.
 * Returns 0 when no line leaves the bottom, so the label stays centred. Otherwise the label goes
 * to whichever side has fewer neighbours in the way, and to the right when both are equal.
 */
export function labelShiftX(args: {
  centreX: number;
  halfWidth: number;
  ownLegs: number[];
  others: LabelBox[];
  otherLegs: number[];
}): number {
  const { centreX, halfWidth, ownLegs, others, otherLegs } = args;
  if (ownLegs.length === 0) return 0;
  const rightCentre = Math.max(...ownLegs) + LEG_CLEARANCE + halfWidth;
  const leftCentre = Math.min(...ownLegs) - LEG_CLEARANCE - halfWidth;
  const rightClashes = clashCount(rightCentre, halfWidth, others, otherLegs);
  const leftClashes = clashCount(leftCentre, halfWidth, others, otherLegs);
  return (leftClashes < rightClashes ? leftCentre : rightCentre) - centreX;
}

function addLegs(legs: Map<string, number[]>, node: PedigreeNode, xs: number[]) {
  const existing = legs.get(node.id);
  if (existing) existing.push(...xs);
  else legs.set(node.id, [...xs]);
}

/**
 * The x positions of the lines that leave each person's bottom centre: the legs of a loop
 * (two for a consanguinity double line), and the drop from a family with one parent.
 */
export function legsByPerson(nodes: PedigreeNode[], edges: PedigreeEdge[], offsets?: Map<string, number>): Map<string, number[]> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const legs = new Map<string, number[]>();
  for (const e of edges) {
    if (!COUPLE_EDGE_TYPES.has(e.type)) continue;
    const src = byId.get(e.sourceId);
    const tgt = byId.get(e.targetId);
    if (!src || !tgt) continue;
    const [left, right] = src.x <= tgt.x ? [src, tgt] : [tgt, src];
    if (getIntermediateNodes(left, right, nodes, offsets).length === 0) continue;
    const xsOf = (node: PedigreeNode) => (e.type === "consanguinity"
      ? [node.x - DOUBLE_LINE_OFFSET, node.x + DOUBLE_LINE_OFFSET]
      : [node.x]);
    addLegs(legs, left, xsOf(left));
    addLegs(legs, right, xsOf(right));
  }
  for (const family of familyGroups(edges)) {
    if (family.parentIds.length !== 1 || family.childIds.length === 0) continue;
    const parent = byId.get(family.parentIds[0]!);
    if (parent) addLegs(legs, parent, [parent.x]);
  }
  return legs;
}

/** The sideways shift (canvas units) for each person whose label a line would cross. People with no line are not listed. */
export function labelShiftMap(nodes: PedigreeNode[], edges: PedigreeEdge[], options: LabelShiftOptions = {}): Map<string, number> {
  const { offsets, autoLabels } = options;
  const legs = legsByPerson(nodes, edges, offsets);
  const shifts = new Map<string, number>();
  if (legs.size === 0) return shifts;
  const placedY = (n: PedigreeNode) => n.y + (offsets?.get(n.id) ?? 0);
  const boxOf = (n: PedigreeNode): LabelBox | null => {
    const lines = labelLines(n, autoLabels?.get(n.id));
    return lines.length === 0 ? null : { centre: n.x, halfWidth: labelHalfWidth(lines) };
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const [id, ownLegs] of legs) {
    const node = byId.get(id);
    if (!node || !boxOf(node)) continue;
    const y = placedY(node);
    const others: LabelBox[] = [];
    for (const other of nodes) {
      if (other.id === id || Math.abs(placedY(other) - y) >= LABEL_BAND) continue;
      const box = boxOf(other);
      if (box) others.push(box);
    }
    const otherLegs = [...legs].filter(([otherId]) => otherId !== id).flatMap(([, xs]) => xs);
    const dx = labelShiftX({ centreX: node.x, halfWidth: boxOf(node)!.halfWidth, ownLegs, others, otherLegs });
    if (dx !== 0) shifts.set(id, dx);
  }
  return shifts;
}
