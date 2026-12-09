import { computeVerticalCrossingYCoordinates } from "./crossing-coordinates";
import { verticalBridgePath } from "./crossing-bridges";
import type { FamilyContext } from "./family-context";
import type { PedigreeNode } from "./types";

const TWIN_DROP = 16;

/** A vertical line from (x, y1) down to (x, y2), hopping over any crossing loop lines. */
export function dropPath(ctx: FamilyContext, x: number, y1: number, y2: number, excludeEdgeId?: string): string {
  const { input } = ctx;
  const crossings = ctx.showBridges
    ? computeVerticalCrossingYCoordinates(
      x, y1, y2, input.edges, input.nodes, input.parentOffsets, ctx.nodeSize,
      input.showAutoLabels, input.autoLabels, excludeEdgeId, input.annotations, input.config,
    )
    : [];
  return verticalBridgePath(x, y1, y2, crossings, ctx.arcRadius);
}

// Middle x of each twin group with two or more members, where its drop joins the bar.
function twinDropMidXs(ctx: FamilyContext): number[] {
  const xs: number[] = [];
  for (const members of ctx.twinGroups.values()) {
    if (members.length >= 2) {
      const twinXs = members.map((m) => m.x);
      xs.push(twinXs.reduce((a, b) => a + b, 0) / twinXs.length);
    }
  }
  return xs;
}

// The drop from the parents and the bar that the children hang from. A parent outside the
// bar's span gets a step: the drop turns in at a height just above the bar.
function barPaths(ctx: FamilyContext, dropX: number, dropStartY: number, excludeEdgeId?: string): string[] {
  const { barY } = ctx;
  const barXs = [...ctx.children.filter((c) => !ctx.twinChildIds.has(c.id)).map((c) => c.x), ...twinDropMidXs(ctx)];
  const barLeft = Math.min(...barXs);
  const barRight = Math.max(...barXs);
  const childCenter = (barLeft + barRight) / 2;
  if (dropX < barLeft || dropX > barRight) {
    const stepY = barY - 15;
    return [
      dropPath(ctx, dropX, dropStartY, stepY, excludeEdgeId),
      `M ${dropX} ${stepY} L ${childCenter} ${stepY} L ${childCenter} ${barY}`,
      `M ${barLeft} ${barY} L ${barRight} ${barY}`,
    ];
  }
  return [dropPath(ctx, dropX, dropStartY, barY, excludeEdgeId), `M ${barLeft} ${barY} L ${barRight} ${barY}`];
}

// One twin group: a drop from the bar, a short line to each twin, and a bar across them when monozygotic.
function twinGroupPaths(ctx: FamilyContext, members: PedigreeNode[]): string[] {
  const twinXs = members.map((m) => m.x).sort((a, b) => a - b);
  const midX = twinXs.reduce((a, b) => a + b, 0) / twinXs.length;
  const dropY = ctx.barY + TWIN_DROP;
  const paths = [dropPath(ctx, midX, ctx.barY, dropY)];
  for (const m of members) {
    paths.push(`M ${midX} ${dropY} L ${m.x} ${ctx.childTop(m)}`);
  }
  if (ctx.twinMap.get(members[0]!.id)?.twinType === "m") {
    const firstChild = members[0]!;
    const lastChild = members[members.length - 1]!;
    const twinBarY = (dropY + ctx.childTop(firstChild)) / 2;
    const barLeft = (midX + firstChild.x) / 2;
    const barRight = (midX + lastChild.x) / 2;
    paths.push(`M ${barLeft} ${twinBarY} L ${barRight} ${twinBarY}`);
  }
  return paths;
}

function twinPaths(ctx: FamilyContext): string[] {
  const paths: string[] = [];
  for (const members of ctx.twinGroups.values()) {
    if (members.length >= 2) paths.push(...twinGroupPaths(ctx, members));
  }
  return paths;
}

// Each child that is not a twin gets its own drop from the bar.
function childDropPaths(ctx: FamilyContext): string[] {
  return ctx.children
    .filter((c) => !ctx.twinChildIds.has(c.id))
    .map((c) => dropPath(ctx, c.x, ctx.barY, ctx.childTop(c)));
}

/**
 * The drawing for a family with several children: the parents' drop, the bar, the twin groups and
 * every child's drop. `dropStartY` is where the parents' drop begins. `excludeEdgeId` is the couple
 * line the drop starts on, which its own hops must not be checked against.
 */
export function multiChildPaths(ctx: FamilyContext, dropX: number, dropStartY: number, excludeEdgeId?: string): string[] {
  return [...barPaths(ctx, dropX, dropStartY, excludeEdgeId), ...twinPaths(ctx), ...childDropPaths(ctx)];
}
