import { dropPath, multiChildPaths } from "./family-children";
import { buildFamilyContext, type FamilyContext, type FamilyDropInput } from "./family-context";
import { findCoupleEdge } from "./family-groups";
import { computeEdgeLoopTrack } from "./loop-tracks";

export type { FamilyDropInput } from "./family-context";

/**
 * The path segments that draw one family, from its parents down to each child. The screen joins
 * them into one <path>, and the PPTX exporter draws the same segments as freeform shapes.
 * Returns null when the family has no parents or no children to draw.
 */
export function familyDropPaths(input: FamilyDropInput): string[] | null {
  const ctx = buildFamilyContext(input);
  if (!ctx) return null;
  return ctx.parents.length === 1 ? singleParentPaths(ctx) : twoParentPaths(ctx);
}

// One parent: a single child straight below is one drop. Otherwise the drop goes to the bar.
function singleParentPaths(ctx: FamilyContext): string[] {
  const p = ctx.parents[0]!;
  const coupleY = p.y + (ctx.input.parentOffsets?.get(p.id) ?? 0) + ctx.nodeSize / 2;
  if (ctx.children.length !== 1) return multiChildPaths(ctx, p.x, coupleY);
  const c = ctx.children[0]!;
  if (Math.abs(p.x - c.x) < 1) return [dropPath(ctx, p.x, coupleY, ctx.childTop(c))];
  return [
    dropPath(ctx, p.x, coupleY, ctx.barY),
    `M ${p.x} ${ctx.barY} L ${c.x} ${ctx.barY}`,
    dropPath(ctx, c.x, ctx.barY, ctx.childTop(c)),
  ];
}

type Parent = FamilyContext["parents"][number];

// Two parents: the drop starts from the couple line. With no couple line, or with people between
// the partners, the drop starts below the parents' symbols instead.
function twoParentPaths(ctx: FamilyContext): string[] {
  const { input, nodeSize: S } = ctx;
  const sorted = [...ctx.parents].sort((a, b) => a.x - b.x);
  const p1 = sorted[0]!;
  const p2 = sorted[1]!;
  const midX = (p1.x + S / 2 + p2.x - S / 2) / 2;
  const coupleEdge = findCoupleEdge(input.edges, input.parentIds);
  // The drop starts on its couple line. The couple line never hops over its own drop, so the start stays on the line.
  const startY = coupleLineY(ctx, p1, p2, coupleEdge) + (ctx.hasIntermediate && input.edgeType === "consanguinity" ? 1.75 : 0);

  const c = ctx.children[0];
  if (ctx.children.length === 1 && c && Math.abs(midX - c.x) < 1) {
    return [dropPath(ctx, midX, startY, ctx.childTop(c), coupleEdge?.id)];
  }
  return multiChildPaths(ctx, midX, startY, coupleEdge?.id);
}

// The height of the couple line. It sits below the parents when there is no couple line, or when people
// stand between the partners. Otherwise it runs across the middle of the two parents' symbols.
function coupleLineY(ctx: FamilyContext, p1: Parent, p2: Parent, coupleEdge: { id: string } | undefined): number {
  const { input } = ctx;
  if (ctx.hasIntermediate || !coupleEdge) {
    const trackIndex = coupleEdge && ctx.hasIntermediate
      ? computeEdgeLoopTrack(coupleEdge.id, input.edges, input.nodes, input.parentOffsets)
      : 0;
    return ctx.maxBottom + 12 + trackIndex * 8;
  }
  const coupleYOffset = input.edgeType === "consanguinity" ? 3.5 : 0;
  const p1Off = input.parentOffsets?.get(p1.id) ?? 0;
  const p2Off = input.parentOffsets?.get(p2.id) ?? 0;
  return (p1.y + p1Off + p2.y + p2Off) / 2 + coupleYOffset;
}
