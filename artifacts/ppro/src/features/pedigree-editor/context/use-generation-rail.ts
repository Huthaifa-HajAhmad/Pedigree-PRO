import { useMemo } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { nodesNearRow } from "@/features/pedigree-editor/canvas/row-index";
import { buildGenerations } from "@/lib/layout-generations";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** The rail line sits this far left of a family's leftmost person, when the user has not moved the rail. */
const DEFAULT_RAIL_X = 44;
const RAIL_LINE_DX = 50;
/** The numeral sits this far left of the rail line. */
export const RAIL_NUMERAL_DX = 34;
/** Rough size of one numeral box, used to check it against people. */
const NUMERAL_WIDTH = 24;
const NUMERAL_HALF_HEIGHT = 9;
/** Free space kept between a numeral and a person symbol. */
const CLEARANCE = 4;
/** Two numerals of the same name closer than this (in y) name the same row. */
const SAME_ROW_TOLERANCE = 12;

export interface GenerationRailEntry {
  roman: string;
  y: number;
  genIdx: number;
}

export interface GenerationRailFamily {
  id: string;
  minX: number;
  entries: GenerationRailEntry[];
}

export interface RailStructure {
  families: string[][];
  genMap: Map<string, number>;
}

/** Groups people into connected families (any relationship line joins them). Returns their ids. */
function findFamilies(nodeIds: string[], edges: PedigreeEdge[]): string[][] {
  const adjacency = new Map<string, string[]>(nodeIds.map((id) => [id, []]));
  for (const e of edges) {
    if (adjacency.has(e.sourceId) && adjacency.has(e.targetId)) {
      adjacency.get(e.sourceId)!.push(e.targetId);
      adjacency.get(e.targetId)!.push(e.sourceId);
    }
  }
  const visited = new Set<string>();
  const families: string[][] = [];
  for (const start of nodeIds) {
    if (visited.has(start)) continue;
    const queue = [start];
    visited.add(start);
    for (let head = 0; head < queue.length; head++) {
      for (const next of adjacency.get(queue[head]!) ?? []) {
        if (!visited.has(next)) { visited.add(next); queue.push(next); }
      }
    }
    families.push(queue);
  }
  return families;
}

/** Finds the families and their generation numbers. Depends only on who exists and how they are related. */
export function buildRailStructure(nodes: Array<{ id: string }>, edges: PedigreeEdge[]): RailStructure {
  const nodeIds = nodes.map((n) => n.id);
  return { families: findFamilies(nodeIds, edges), genMap: buildGenerations(nodes, edges) };
}

/** The x position of a rail line: it moves with the user's rail offset. */
export function railLineX(minX: number, railX: number): number {
  return minX - RAIL_LINE_DX + (railX - DEFAULT_RAIL_X);
}

/** Builds one family's rail: a Roman numeral per generation row, placed at the row's average height. */
function railForFamily(
  ids: string[], famIdx: number, nodeById: Map<string, PedigreeNode>, genMap: Map<string, number>,
): GenerationRailFamily {
  const rowYs = new Map<number, number[]>();
  let minX = Infinity;
  for (const id of ids) {
    const n = nodeById.get(id);
    if (!n) continue;
    minX = Math.min(minX, n.x);
    const genIdx = genMap.get(id) ?? Math.round(n.y / GEN_GRID);
    if (!rowYs.has(genIdx)) rowYs.set(genIdx, []);
    rowYs.get(genIdx)!.push(n.y);
  }
  const sorted = Array.from(rowYs.keys()).sort((a, b) => a - b);
  const entries = sorted.map((genIdx, relIdx) => {
    const ys = rowYs.get(genIdx)!;
    return { roman: ROMAN[relIdx] ?? `G${relIdx + 1}`, y: ys.reduce((s, v) => s + v, 0) / ys.length, genIdx: relIdx + 1 };
  });
  return { id: `fam_${famIdx}`, minX, entries };
}

/** True when one of the rail's numerals would overlap a person symbol. */
function numeralsTouchPerson(rail: GenerationRailFamily, nodes: PedigreeNode[], railX: number, nodeSize: number): boolean {
  const x0 = railLineX(rail.minX, railX) - RAIL_NUMERAL_DX;
  const x1 = x0 + NUMERAL_WIDTH;
  const reach = nodeSize / 2 + CLEARANCE;
  // Only people within this height of a numeral can overlap it, so the row index skips the rest.
  const nearby = NUMERAL_HALF_HEIGHT + reach;
  return rail.entries.some(({ y }) => {
    const y0 = y - NUMERAL_HALF_HEIGHT;
    const y1 = y + NUMERAL_HALF_HEIGHT;
    return nodesNearRow(nodes, undefined, y, nearby)
      .some((n) => x0 < n.x + reach && x1 > n.x - reach && y0 < n.y + reach && y1 > n.y - reach);
  });
}

/**
 * One rail for all families, left of every person. Numerals that name the same row (within
 * SAME_ROW_TOLERANCE) are shown once.
 */
function sharedRail(families: GenerationRailFamily[], nodes: PedigreeNode[]): GenerationRailFamily {
  const sorted = families.flatMap((f) => f.entries).sort((a, b) => a.y - b.y);
  const entries: GenerationRailEntry[] = [];
  for (const entry of sorted) {
    const sameRow = entries.some((e) => e.roman === entry.roman && Math.abs(e.y - entry.y) < SAME_ROW_TOLERANCE);
    if (!sameRow) entries.push(entry);
  }
  return { id: "shared", minX: Math.min(...nodes.map((n) => n.x)), entries };
}

/**
 * Places the rails. Each family keeps its own rail, left of its leftmost person. If any numeral
 * would touch a person (for example, a neighbouring family sits in that space), all families
 * share one rail left of every person instead.
 */
export function layoutRails(structure: RailStructure, nodes: PedigreeNode[], railX: number, nodeSize: number): GenerationRailFamily[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const families = structure.families.map((ids, i) => railForFamily(ids, i, nodeById, structure.genMap));
  if (!families.some((f) => numeralsTouchPerson(f, nodes, railX, nodeSize))) return families;
  return [sharedRail(families, nodes)];
}

/**
 * Generation labels (I, II, III…) shown beside each family on the canvas.
 * The families are recomputed only when people or relationship lines change, not on every drag frame.
 */
export function useGenerationRailEntries(
  nodes: PedigreeNode[], edges: PedigreeEdge[], railX = DEFAULT_RAIL_X, nodeSize = NODE_SIZE,
): GenerationRailFamily[] {
  const nodeIdsKey = nodes.map((n) => n.id).join("\u0000");
  const structure = useMemo(() => {
    const nodeIds = nodeIdsKey === "" ? [] : nodeIdsKey.split("\u0000");
    return buildRailStructure(nodeIds.map((id) => ({ id })), edges);
  }, [nodeIdsKey, edges]);

  return useMemo(
    () => (nodes.length === 0 ? [] : layoutRails(structure, nodes, railX, nodeSize)),
    [nodes, structure, railX, nodeSize],
  );
}
