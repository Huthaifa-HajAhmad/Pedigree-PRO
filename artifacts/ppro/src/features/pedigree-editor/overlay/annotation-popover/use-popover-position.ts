import { useCallback, useEffect, useState } from "react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

export interface PopoverPlacement {
  x: number;
  y: number;
  placement: "left" | "right";
}

const POPOVER_WIDTH = 300;

/**
 * Where to put the popover next to its anchor box.
 * It goes to the right by default and flips to the left when there is no room.
 * It is kept at least 8 pixels from the top and bottom of the window.
 */
export function computePopoverPlacement(
  anchor: { left: number; right: number; top: number; height: number },
  popoverHeight: number,
  viewport: { width: number; height: number },
): PopoverPlacement {
  let placement: "left" | "right" = "right";
  let x = anchor.right + 12;
  let y = anchor.top + anchor.height / 2 - popoverHeight / 2;

  if (x + POPOVER_WIDTH > viewport.width - 8) {
    x = Math.max(8, anchor.left - POPOVER_WIDTH - 12);
    placement = "left";
  }
  if (y < 8) y = 8;
  if (y + popoverHeight > viewport.height - 8) y = viewport.height - popoverHeight - 8;
  return { x, y, placement };
}

/**
 * Tracks where the popover should sit beside its annotation.
 * It is recalculated when the window is resized. Returns null until the annotation is on screen.
 */
export function usePopoverPosition(annotation: Pick<PedigreeAnnotation, "id" | "nodeId">) {
  const [pos, setPos] = useState<PopoverPlacement | null>(null);

  const updatePosition = useCallback(() => {
    const el = document.getElementById(`ann-element-${annotation.id}`);
    if (!el) return;
    // Node-attached annotations have the position selector row, so their popover is taller.
    const popoverHeight = annotation.nodeId ? 385 : 325;
    setPos(computePopoverPlacement(el.getBoundingClientRect(), popoverHeight, {
      width: window.innerWidth,
      height: window.innerHeight,
    }));
  }, [annotation.id, annotation.nodeId]);

  useEffect(() => {
    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [updatePosition]);

  return pos;
}
