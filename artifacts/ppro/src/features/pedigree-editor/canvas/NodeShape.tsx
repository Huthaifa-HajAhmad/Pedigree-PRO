import { memo } from "react";
import type { PedigreeNode } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { nodeLook } from "./node-look";
import { NodeHint } from "./NodeHint";
import { NodeLabels } from "./NodeLabels";
import { NodeMarks } from "./NodeMarks";
import { NodeOutline } from "./NodeOutline";
import { useNodeHint } from "./use-node-hint";

interface NodeShapeProps {
  node: PedigreeNode;
  selected: boolean;
  isLinkSource: boolean;
  isTwinCandidate?: boolean;
  invalid: boolean;
  autoLabel?: string;
  hasEdges?: boolean;
  renderOffsetY?: number;
  onClick: (e: React.MouseEvent) => void;
  onDragStart: (e: React.MouseEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  diffStatus?: "added" | "deleted" | "modified" | null;
  /** Sideways move of the label stack, so a line leaving the bottom of the symbol does not cross the text. */
  labelDx?: number;
}

export const NodeShape = memo(function NodeShape({
  node, selected, isLinkSource, isTwinCandidate, invalid, autoLabel, hasEdges = true, renderOffsetY = 0, onClick, onDragStart, onContextMenu, onDoubleClick, diffStatus, labelDx = 0,
}: NodeShapeProps) {
  const cfg = useCanvasConfig();
  const { showHint, onMouseEnter, hideHint } = useNodeHint();
  const look = nodeLook({ node, selected, isLinkSource, invalid, diffStatus, config: cfg.config });
  const { S } = look;

  return (
    <g
      role="img"
      aria-label={`${node.type}${node.label ? `: ${node.label}` : ""}${node.affected ? " (affected)" : ""}${node.carrier ? " (carrier)" : ""}${node.phenotypeStatus === "unknown" ? " (not examined)" : ""}`}
      transform={`translate(${node.x}, ${node.y + renderOffsetY})`}
      style={{ cursor: "grab" }}
      onClick={(e) => { e.stopPropagation(); onClick(e); }}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(e); }}
      onMouseDown={(e) => { e.stopPropagation(); hideHint(); onDragStart(e); }}
      onContextMenu={(e) => { e.stopPropagation(); onContextMenu(e); }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={hideHint}
    >
      {selected && (
        <rect x={-S / 2 - 5} y={-S / 2 - 5} width={S + 10} height={S + 10}
          fill="none" stroke={look.highlight} strokeWidth={1} strokeDasharray="3 3" opacity={0.5} rx={4} />
      )}
      {isTwinCandidate && (
        <rect x={-S / 2 - 6} y={-S / 2 - 6} width={S + 12} height={S + 12}
          fill="none" stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="4 3" opacity={0.85} rx={4} />
      )}
      {node.pinned && (
        <circle cx={S / 2 + 4} cy={-S / 2 - 4} r={3} fill="hsl(var(--muted-foreground))" opacity={0.6} />
      )}
      <NodeOutline node={node} look={look} />
      <NodeMarks node={node} look={look} />
      <NodeLabels node={node} look={look} config={cfg.config} autoLabel={autoLabel} labelDx={labelDx} />
      <NodeHint visible={showHint && hasEdges} S={S} />
    </g>
  );
});
