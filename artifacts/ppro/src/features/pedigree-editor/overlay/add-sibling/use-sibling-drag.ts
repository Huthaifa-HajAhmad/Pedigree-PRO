import { useState } from "react";
import type { DragEvent } from "react";
import type { SiblingEntry } from "./types";

/** Drag-to-reorder for the sibling rows. Dropping a row moves it to the new position. */
export function useSiblingDrag(
  siblings: SiblingEntry[],
  setSiblings: (next: SiblingEntry[]) => void,
  markReordered: () => void,
) {
  const [isDraggable, setIsDraggable] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const handleDragStart = (e: DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const items = [...siblings];
    const draggedItem = items[draggedIdx]!;
    items.splice(draggedIdx, 1);
    items.splice(index, 0, draggedItem);
    setSiblings(items);
    setDraggedIdx(null);
    markReordered();
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
    setIsDraggable(false);
  };

  return { isDraggable, setIsDraggable, draggedIdx, handleDragStart, handleDragOver, handleDrop, handleDragEnd };
}
