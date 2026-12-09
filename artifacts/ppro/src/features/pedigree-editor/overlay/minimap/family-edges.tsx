import type { ReactNode } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { EDGE_STROKE, EDGE_SW } from "./edge-style";
import { SHAPE_R } from "./minimap-geometry";

interface Family {
  parentIds: string[];
  childIds: string[];
}

/** Maps each parent to the children listed under it by parent-child edges. */
function childrenByParent(edges: PedigreeEdge[]): Map<string, string[]> {
  const parentToChildren = new Map<string, string[]>();
  for (const e of edges) {
    if (e.type !== "parent-child") continue;
    if (!parentToChildren.has(e.sourceId)) parentToChildren.set(e.sourceId, []);
    parentToChildren.get(e.sourceId)!.push(e.targetId);
  }
  return parentToChildren;
}

/**
 * Groups children by family. A parent with a partner shares a family with that partner;
 * a parent without one forms a family alone. A child is counted only once, in the first family that lists it.
 */
function groupFamilies(edges: PedigreeEdge[], couplePairs: Map<string, string>): Family[] {
  const familyMap = new Map<string, Family>();
  const childToFamily = new Map<string, string>();
  for (const [parentId, childIds] of childrenByParent(edges)) {
    const partnerId = couplePairs.get(parentId);
    const familyKey = partnerId && parentId < partnerId ? `${parentId}|${partnerId}` : parentId;
    if (!familyMap.has(familyKey)) {
      familyMap.set(familyKey, { parentIds: partnerId ? [parentId, partnerId] : [parentId], childIds: [] });
    }
    const family = familyMap.get(familyKey)!;
    for (const childId of childIds) {
      if (!childToFamily.has(childId)) {
        childToFamily.set(childId, familyKey);
        family.childIds.push(childId);
      }
    }
  }
  return [...familyMap.values()];
}

/** The line that drops from the parent (or the midpoint of two parents) down to the sibling bar. */
function parentDrop(family: Family, nodeById: Map<string, PedigreeNode>, barY: number): ReactNode | null {
  if (family.parentIds.length === 1) {
    const pid = family.parentIds[0]!;
    const p = nodeById.get(pid);
    if (!p) return null;
    return (
      <path key={`pc-drop-${pid}`}
        d={`M ${p.x} ${p.y + SHAPE_R} L ${p.x} ${barY}`}
        fill="none" stroke={EDGE_STROKE} strokeWidth={EDGE_SW} strokeLinecap="square"
      />
    );
  }
  const pid1 = family.parentIds[0]!;
  const pid2 = family.parentIds[1]!;
  const p1 = nodeById.get(pid1);
  const p2 = nodeById.get(pid2);
  if (!p1 || !p2) return null;
  const left = p1.x <= p2.x ? p1 : p2;
  const right = p1.x <= p2.x ? p2 : p1;
  const dropX = (left.x + SHAPE_R + right.x - SHAPE_R) / 2;
  return (
    <path key={`pc-drop-${pid1}-${pid2}`}
      d={`M ${dropX} ${left.y} L ${dropX} ${barY}`}
      fill="none" stroke={EDGE_STROKE} strokeWidth={EDGE_SW} strokeLinecap="square"
    />
  );
}

/** Everything drawn for one family: the parent drop, the sibling bar and a drop to each child. */
function familyDrawing(family: Family, nodeById: Map<string, PedigreeNode>): ReactNode[] {
  const children = family.childIds
    .map((id) => nodeById.get(id))
    .filter((n): n is PedigreeNode => !!n);
  if (children.length === 0) return [];

  // The sibling bar sits a fixed gap above the highest child.
  const barY = Math.min(...children.map((c) => c.y - SHAPE_R)) - 30;
  const drop = parentDrop(family, nodeById, barY);
  if (!drop) return [];

  const childXs = children.map((c) => c.x);
  return [
    drop,
    <line key={`pc-bar-${family.parentIds.join("-")}`}
      x1={Math.min(...childXs)} y1={barY} x2={Math.max(...childXs)} y2={barY}
      stroke={EDGE_STROKE} strokeWidth={EDGE_SW}
    />,
    ...children.map((child) => (
      <path key={`pc-child-${child.id}`}
        d={`M ${child.x} ${barY} L ${child.x} ${child.y - SHAPE_R}`}
        fill="none" stroke={EDGE_STROKE} strokeWidth={EDGE_SW} strokeLinecap="square"
      />
    )),
  ];
}

/** Draws the parent-child lines for every family on the minimap. */
export function buildFamilyEdges(
  edges: PedigreeEdge[],
  nodeById: Map<string, PedigreeNode>,
  couplePairs: Map<string, string>,
): ReactNode[] {
  return groupFamilies(edges, couplePairs).flatMap((family) => familyDrawing(family, nodeById));
}
