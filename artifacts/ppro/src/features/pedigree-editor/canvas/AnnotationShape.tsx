import React, { type CSSProperties } from "react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig, type CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

// Empty space between an annotation's text and the edge of its box, in canvas units.
export const ANNOTATION_PAD_X = 7;
export const ANNOTATION_PAD_Y = 4;

export function getAnnotationBaseOffset(
  position: PedigreeAnnotation["position"],
  boxW: number,
  boxH: number,
  nodeSize: number,
  stackIndex: number,
  labelBelowHeight: number = 0,
): { dx: number; dy: number } {
  const stackGap = 5;
  const slot = stackIndex * (boxH + stackGap);
  const slotX = stackIndex * (boxW + stackGap);

  const baseOffsets: Record<string, { dx: number; dy: number }> = {
    above: { dx: -boxW / 2,           dy: -(nodeSize / 2 + boxH + 4) - slot },
    below: { dx: -boxW / 2,           dy:  (nodeSize / 2 + labelBelowHeight + 4) + slot },
    left:  { dx: -(nodeSize / 2 + boxW + 4) - slotX, dy: -boxH / 2 },
    right: { dx:  (nodeSize / 2 + 4) + slotX,        dy: -boxH / 2 },
  };
  return baseOffsets[position] ?? baseOffsets.above ?? { dx: 0, dy: 0 };
}

// The width and height of the box that holds an annotation's text.
export function annotationBoxSize(ann: PedigreeAnnotation): { boxW: number; boxH: number } {
  const textW = Math.max(24, ann.text.length * (ann.fontSize * 0.62));
  return { boxW: textW + ANNOTATION_PAD_X * 2, boxH: ann.fontSize + ANNOTATION_PAD_Y * 2 };
}

// The text to show and the CSS that draws it. An annotation's own bold, uppercase and italic settings
// win over the canvas defaults.
export function annotationText(ann: PedigreeAnnotation, config: CanvasConfig): { text: string; style: CSSProperties } {
  const isBold = ann.bold !== undefined ? ann.bold : config.annBold;
  const isUppercase = ann.uppercase !== undefined ? ann.uppercase : config.annUppercase;
  const isItalic = ann.italic ?? false;
  return {
    text: isUppercase ? ann.text.toUpperCase() : ann.text,
    style: {
      fontFamily: config.annFontFamily,
      userSelect: "none",
      pointerEvents: "none",
      fontWeight: isBold ? 600 : 400,
      fontStyle: isItalic ? "italic" : "normal",
      textTransform: isUppercase ? "uppercase" : "none",
    },
  };
}

// Where an annotation's box sits, in canvas units. A free annotation is centred on its own point;
// an attached one is placed beside its person, with any user offset added.
function annotationBox(
  ann: PedigreeAnnotation,
  nodeX: number,
  nodeY: number,
  nodeSize: number,
  stackIndex: number,
  labelBelowHeight: number | undefined,
): { bx: number; by: number; boxW: number; boxH: number } {
  const { boxW, boxH } = annotationBoxSize(ann);
  const { dx, dy } = ann.nodeId
    ? getAnnotationBaseOffset(ann.position, boxW, boxH, nodeSize, stackIndex, labelBelowHeight)
    : { dx: -boxW / 2, dy: -boxH / 2 };
  return { bx: nodeX + dx + (ann.offsetX ?? 0), by: nodeY + dy + (ann.offsetY ?? 0), boxW, boxH };
}

export function AnnotationShape({
  ann, nodeX, nodeY, isSelected, stackIndex = 0, onClick, onDragStart, onDoubleClick, snapPreview, labelBelowHeight,
}: {
  ann: PedigreeAnnotation;
  nodeX: number;
  nodeY: number;
  isSelected: boolean;
  stackIndex?: number;
  onClick: () => void;
  onDragStart: (e: React.MouseEvent) => void;
  onDoubleClick?: () => void;
  snapPreview?: { dx: number; dy: number } | null;
  labelBelowHeight?: number;
}) {
  const cfg = useCanvasConfig();
  if (ann.hidden) return null;

  const { bx, by, boxW, boxH } = annotationBox(ann, nodeX, nodeY, cfg.config.nodeSize, stackIndex, labelBelowHeight);
  const isFree = !ann.nodeId;
  const { text, style } = annotationText(ann, cfg.config);

  return (
    <g
      id={`ann-element-${ann.id}`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      onMouseDown={(e) => { e.stopPropagation(); onDragStart(e); }}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick?.(); }}
      style={{ cursor: isSelected ? "grabbing" : "grab" }}
    >
      {snapPreview && (
        <rect x={nodeX + snapPreview.dx} y={nodeY + snapPreview.dy} width={boxW} height={boxH} rx={3}
          fill="none" stroke={ann.color} strokeWidth={0.8} strokeDasharray="4 3" opacity={0.4} />
      )}
      {isSelected && !isFree && (
        <line x1={bx + boxW / 2} y1={by + boxH / 2} x2={nodeX} y2={nodeY} stroke={`${ann.color}45`} strokeWidth={1} strokeDasharray="3 2" />
      )}
      <rect x={bx} y={by} width={boxW} height={boxH} rx={3}
        fill="transparent" stroke="none" />
      {isSelected && (
        <rect x={bx - 1} y={by - 1} width={boxW + 2} height={boxH + 2} rx={4}
          fill="none" stroke={ann.color} strokeWidth={0.8} strokeDasharray="3 2" opacity={0.6} />
      )}
      <text x={bx + ANNOTATION_PAD_X} y={by + ANNOTATION_PAD_Y + ann.fontSize * 0.78} fontSize={ann.fontSize} fill={ann.color} style={style}>
        {text}
      </text>
    </g>
  );
}
