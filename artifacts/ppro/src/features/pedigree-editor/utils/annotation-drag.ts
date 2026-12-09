import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

const FREE_NOTE_SNAP_SIZE = 20;
const ATTACHED_OFFSET_SNAP = 6;

/**
 * Moves one annotation to a new position. A free note snaps to a 20-unit grid
 * when snapping is on. An attached label snaps back to its node when it is
 * very close to it.
 */
export function moveAnnotation(
  prev: CanvasData,
  annId: string,
  newX: number,
  newY: number,
  snapEnabled: boolean,
): CanvasData {
  const ann = prev.annotations.find(a => a.id === annId);
  if (!ann) return prev;

  if (!ann.nodeId) {
    const finalX = snapEnabled ? Math.round(newX / FREE_NOTE_SNAP_SIZE) * FREE_NOTE_SNAP_SIZE : newX;
    const finalY = snapEnabled ? Math.round(newY / FREE_NOTE_SNAP_SIZE) * FREE_NOTE_SNAP_SIZE : newY;
    return {
      ...prev,
      annotations: prev.annotations.map(a => a.id === annId ? { ...a, x: finalX, y: finalY } : a),
    };
  }

  if (!prev.nodes.some(n => n.id === ann.nodeId)) return prev;
  const isNearZero = Math.abs(newX) < ATTACHED_OFFSET_SNAP && Math.abs(newY) < ATTACHED_OFFSET_SNAP;
  const offsetX = isNearZero ? 0 : newX;
  const offsetY = isNearZero ? 0 : newY;
  return {
    ...prev,
    annotations: prev.annotations.map(a => a.id === annId ? { ...a, offsetX, offsetY } : a),
  };
}
