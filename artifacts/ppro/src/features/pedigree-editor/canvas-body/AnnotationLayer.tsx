import React, { useMemo } from "react";
import { annotationStackIndexes } from "./annotation-stack";
import { AnnotationShape } from "@/features/pedigree-editor/canvas/AnnotationShape";
import { computeLabelBelowHeight } from "@/features/pedigree-editor/canvas/canvasUtils";
import type { PedigreeNode, PedigreeAnnotation, CanvasData } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

interface AnnotationLayerProps {
  annotations: CanvasData["annotations"];
  nodes: PedigreeNode[];
  selectedAnnotationId: string | null;
  onAnnotationClick: (annId: string, nodeId: string) => void;
  onAnnotationDragStart: (annId: string, e: React.MouseEvent) => void;
  onAnnotationDoubleClick?: (annId: string) => void;
  autoLabels: Map<string, string>;
  showAutoLabels: boolean;
  familyYOffsetMap: Map<string, number>;
}

/** Where a note is drawn: beside its person, moved by that person's family offset. A free note keeps its own spot. */
function noteAnchor(ann: PedigreeAnnotation, node: PedigreeNode | undefined, familyYOffsetMap: Map<string, number>) {
  if (!node) return { x: ann.x ?? 0, y: ann.y ?? 0 };
  return { x: node.x, y: node.y + (familyYOffsetMap.get(ann.nodeId) ?? 0) };
}

/** Every note on the canvas, drawn above the people and the edges. */
export function AnnotationLayer({
  annotations, nodes, selectedAnnotationId, onAnnotationClick, onAnnotationDragStart,
  onAnnotationDoubleClick, autoLabels, showAutoLabels, familyYOffsetMap,
}: AnnotationLayerProps) {
  const { config } = useCanvasConfig();
  const nodeById = useMemo(() => {
    const map = new Map<string, PedigreeNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);
  const stackIndexById = useMemo(() => annotationStackIndexes(annotations), [annotations]);

  return (
    <g>
      {annotations.map((ann) => {
        const node = ann.nodeId ? nodeById.get(ann.nodeId) : undefined;
        if (ann.nodeId && !node) return null;
        const anchor = noteAnchor(ann, node, familyYOffsetMap);
        const autoLabel = node && showAutoLabels ? autoLabels.get(node.id) : undefined;
        return (
          <AnnotationShape key={ann.id} ann={ann}
            nodeX={anchor.x} nodeY={anchor.y} stackIndex={stackIndexById.get(ann.id) ?? 0}
            isSelected={selectedAnnotationId === ann.id}
            onClick={() => onAnnotationClick(ann.id, ann.nodeId)}
            onDragStart={(e) => onAnnotationDragStart(ann.id, e)}
            onDoubleClick={() => onAnnotationDoubleClick?.(ann.id)}
            labelBelowHeight={node ? computeLabelBelowHeight(node, autoLabel, config) : 0}
          />
        );
      })}
    </g>
  );
}
