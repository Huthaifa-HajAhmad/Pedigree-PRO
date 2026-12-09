import { useRef, useState, type DragEvent } from "react";

/** Drag-and-drop reordering for the tab rail. */
export function useTabDrag(onReorderTab: ((fromIndex: number, toIndex: number) => void) | undefined) {
  const dragIndexRef = useRef<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);

  const reset = () => {
    dragIndexRef.current = null;
    setDropIndex(null);
    setDraggingId(null);
  };

  // The drag handlers for the tab at `index`. Dropping on another tab moves the dragged tab there.
  const dragProps = (index: number, tabId: number) => ({
    onDragStart: (e: DragEvent<HTMLDivElement>) => {
      dragIndexRef.current = index;
      setDraggingId(tabId);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    },
    onDragOver: (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropIndex(index);
    },
    onDragLeave: () => setDropIndex(null),
    onDrop: (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const fromIdx = dragIndexRef.current;
      if (fromIdx !== null && fromIdx !== index && onReorderTab) {
        onReorderTab(fromIdx, index);
      }
      reset();
    },
    onDragEnd: reset,
  });

  return { dropIndex, draggingId, dragProps };
}

export type TabDragState = ReturnType<typeof useTabDrag>;
