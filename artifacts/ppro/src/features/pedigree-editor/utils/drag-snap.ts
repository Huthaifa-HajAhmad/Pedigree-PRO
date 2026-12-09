import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { snapToNearestRow } from "@/features/pedigree-editor/utils/helpers";

export interface AlignGuide {
  axis: "x" | "y";
  pos: number;
  strength: "near" | "snap";
}

interface Point {
  x: number;
  y: number;
}

/** Everything needed to decide where a dragged group lands for one frame. */
export interface DragGeometry {
  prev: CanvasData;
  primaryId: string;
  primaryInit: Point;
  dx: number;
  dy: number;
  initialPositions: Record<string, Point>;
  coupleEdges: PedigreeEdge[];
  targets: Record<string, Point>;
  initSnap: Point | undefined;
  snapEnabled: boolean;
  snapRows: number[];
}

interface Candidate {
  target: number;
  offset: number;
  dist: number;
  strength: "snap" | "near";
}

const SNAP_THRESHOLD = 16;
const NEAR_THRESHOLD = 32;
const SPACING_STEPS = [-3, -2, -1, 1, 2, 3];

/** Keeps a snap target when it is close enough. A very close target snaps, a farther one only shows a guide. */
function addCandidate(list: Candidate[], target: number, offset: number, dist: number): void {
  if (dist < SNAP_THRESHOLD) list.push({ target, offset, dist, strength: "snap" });
  else if (dist < NEAR_THRESHOLD) list.push({ target, offset, dist, strength: "near" });
}

interface RowContext {
  rowTargets: Point[];
  midpoints: number[];
  rowInitCenterX: number;
}

/** People that stay put on the primary row, and the spots between them. */
function rowContext(g: DragGeometry): RowContext {
  const rowY = g.primaryInit.y;
  const rowMoving = Object.values(g.initialPositions).filter(pos => Math.abs(pos.y - rowY) < 1);
  const rowInitCenterX = rowMoving.reduce((sum, pos) => sum + pos.x, 0) / rowMoving.length;
  const rowTargets = Object.values(g.targets)
    .filter(t => Math.abs(t.y - rowY) < 1)
    .sort((a, b) => a.x - b.x);
  const midpoints: number[] = [];
  for (let i = 0; i < rowTargets.length - 1; i++) {
    const t1 = rowTargets[i];
    const t2 = rowTargets[i + 1];
    if (t1 && t2) midpoints.push((t1.x + t2.x) / 2);
  }
  return { rowTargets, midpoints, rowInitCenterX };
}

/** The middle x of the given people, unless one of them is also moving. */
function anchorMidX(nodes: PedigreeNode[], ids: string[], movingIds: Set<string>): number | null {
  if (ids.some(id => movingIds.has(id))) return null;
  const xs = ids
    .map(id => nodes.find(n => n.id === id)?.x)
    .filter((x): x is number => x !== undefined);
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Row candidates for x: the people on the row, the spots between them, and the spacing steps around them. */
function addRowXCandidates(xs: Candidate[], g: DragGeometry, row: RowContext): void {
  const init = g.primaryInit;
  const rawPnX = init.x + g.dx;
  const rawCenterX = row.rowInitCenterX + g.dx;
  for (const t of row.rowTargets) addCandidate(xs, t.x, t.x - row.rowInitCenterX, Math.abs(rawCenterX - t.x));
  for (const m of row.midpoints) addCandidate(xs, m, m - row.rowInitCenterX, Math.abs(rawCenterX - m));
  for (const t of row.rowTargets) addCandidate(xs, t.x, t.x - init.x, Math.abs(rawPnX - t.x));
  for (const t of row.rowTargets) {
    for (const k of SPACING_STEPS) {
      const targetX = t.x + k * NODE_GAP;
      addCandidate(xs, targetX, targetX - init.x, Math.abs(rawPnX - targetX));
    }
  }
  for (const m of row.midpoints) addCandidate(xs, m, m - init.x, Math.abs(rawPnX - m));
}

/** Family candidates for x: the middle of the parents, and the middle of the children. */
function addFamilyXCandidates(xs: Candidate[], g: DragGeometry): void {
  const init = g.primaryInit;
  const rawPnX = init.x + g.dx;
  const movingIds = new Set(Object.keys(g.initialPositions));
  const parentIds = g.prev.edges
    .filter(e => e.type === "parent-child" && e.targetId === g.primaryId)
    .map(e => e.sourceId);
  const parentMid = anchorMidX(g.prev.nodes, parentIds, movingIds);
  if (parentMid !== null) addCandidate(xs, parentMid, parentMid - init.x, Math.abs(rawPnX - parentMid));

  const childIds = g.prev.edges
    .filter(e => e.type === "parent-child" && e.sourceId === g.primaryId)
    .map(e => e.targetId);
  const childMid = anchorMidX(g.prev.nodes, childIds, movingIds);
  if (childMid !== null) addCandidate(xs, childMid, childMid - init.x, Math.abs(rawPnX - childMid));
}

/** Snap candidates for the x position. Spacing and midpoints snap only when snapping is on. */
function collectXCandidates(g: DragGeometry, row: RowContext): Candidate[] {
  const init = g.primaryInit;
  const rawPnX = init.x + g.dx;
  const xs: Candidate[] = [];

  if (g.snapEnabled) {
    addRowXCandidates(xs, g, row);
    addFamilyXCandidates(xs, g);
  }

  const initSnap = g.initSnap;
  if (initSnap) addCandidate(xs, initSnap.x, initSnap.x - init.x, Math.abs(rawPnX - initSnap.x));
  return xs;
}

/** Y candidates from the partner: their target row, or their row while they move with the group. */
function addPartnerYCandidates(ys: Candidate[], g: DragGeometry): void {
  const init = g.primaryInit;
  const rawPnY = init.y + g.dy;
  for (const edge of g.coupleEdges) {
    if (edge.sourceId !== g.primaryId && edge.targetId !== g.primaryId) continue;
    const partnerId = edge.sourceId === g.primaryId ? edge.targetId : edge.sourceId;
    const partnerTarget = g.targets[partnerId];
    const movingPartner = g.initialPositions[partnerId];
    const py = partnerTarget ? partnerTarget.y : (movingPartner ? movingPartner.y + g.dy : undefined);
    if (py !== undefined) addCandidate(ys, py, py - init.y, Math.abs(rawPnY - py));
  }
}

/** Snap candidates for the y position: the partner's row, nearby targets, and the starting row. */
function collectYCandidates(g: DragGeometry): Candidate[] {
  const init = g.primaryInit;
  const rawPnX = init.x + g.dx;
  const rawPnY = init.y + g.dy;
  const ys: Candidate[] = [];

  addPartnerYCandidates(ys, g);

  for (const tpos of Object.values(g.targets)) {
    if (Math.abs(rawPnX - tpos.x) < SNAP_THRESHOLD) addCandidate(ys, tpos.y, tpos.y - init.y, Math.abs(rawPnY - tpos.y));
  }

  const initSnap = g.initSnap;
  if (initSnap) addCandidate(ys, initSnap.y, initSnap.y - init.y, Math.abs(rawPnY - initSnap.y));
  return ys;
}

/**
 * Picks the offset for one axis. The closest snap wins. With no snap, the
 * fallback offset is used and every near target adds a guide line.
 */
function chooseOffset(candidates: Candidate[], axis: "x" | "y", fallbackOffset: number, guides: AlignGuide[]): number {
  const snaps = candidates.filter(c => c.strength === "snap");
  if (snaps.length > 0) {
    snaps.sort((a, b) => a.dist - b.dist);
    const best = snaps[0]!;
    guides.push({ axis, pos: best.target, strength: "snap" });
    return best.offset;
  }
  for (const c of candidates) {
    if (c.strength !== "near") continue;
    if (!guides.some(g => g.axis === axis && Math.abs(g.pos - c.target) < 1)) {
      guides.push({ axis, pos: c.target, strength: "near" });
    }
  }
  return fallbackOffset;
}

/** Works out where the dragged group should be drawn this frame, and which guide lines to show. */
export function snapDragPositions(g: DragGeometry): { nodes: PedigreeNode[]; guides: AlignGuide[] } {
  const guides: AlignGuide[] = [];
  const row = rowContext(g);
  const effectiveDx = chooseOffset(collectXCandidates(g, row), "x", g.dx, guides);

  const rawPnY = g.primaryInit.y + g.dy;
  const baseY = g.snapEnabled ? snapToNearestRow(rawPnY, g.snapRows) : rawPnY;
  const effectiveDy = chooseOffset(collectYCandidates(g), "y", baseY - g.primaryInit.y, guides);

  const nodes = g.prev.nodes.map(n => {
    const init = g.initialPositions[n.id];
    if (!init) return n;
    return { ...n, x: init.x + effectiveDx, y: init.y + effectiveDy };
  });
  return { nodes, guides };
}

/** Drops guide lines that sit on the same spot as an earlier one on the same axis. */
export function dedupeGuides(guides: AlignGuide[]): AlignGuide[] {
  return guides.filter((g, i, arr) =>
    !arr.some((g2, j) => j < i && g2.axis === g.axis && Math.abs(g2.pos - g.pos) < 1),
  );
}
