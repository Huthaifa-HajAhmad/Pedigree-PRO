import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

interface DevModeOverlayProps {
  visibleGenRows: number[];
  viewBox: { x: number; y: number; zoom: number };
  vbW: number;
  nodes: PedigreeNode[];
  nodeGap?: number;
}

/** A dashed line and a label for each generation row's Y position. */
function RowGuides({ visibleGenRows, viewBox, vbW }: Pick<DevModeOverlayProps, "visibleGenRows" | "viewBox" | "vbW">) {
  return (
    <>
      {visibleGenRows.map((rowY) => (
        <g key={`dev-row-${rowY}`}>
          <line
            x1={viewBox.x} y1={rowY}
            x2={viewBox.x + vbW} y2={rowY}
            stroke="#EF4444" strokeWidth={1} strokeDasharray="3 3" opacity={0.65}
          />
          <rect
            x={viewBox.x + 10} y={rowY - 18}
            width={90} height={16} rx={3}
            fill="#EF4444" opacity={0.8}
          />
          <text
            x={viewBox.x + 15} y={rowY - 6}
            fill="#FFFFFF" fontSize={10} fontWeight="bold"
            fontFamily="JetBrains Mono, monospace"
          >
            Row Y: {rowY}
          </text>
        </g>
      ))}
    </>
  );
}

/** A collision circle and an ID and coordinate label for each person. */
function NodeGuides({ nodes, nodeGapRadius }: { nodes: PedigreeNode[]; nodeGapRadius: number }) {
  return (
    <>
      {nodes.map((node) => (
        <g key={`dev-node-${node.id}`}>
          {/* Dashed outer collision boundary of radius NODE_GAP / 2 */}
          <circle
            cx={node.x} cy={node.y} r={nodeGapRadius}
            fill="none" stroke="#10B981" strokeWidth={1.5}
            strokeDasharray="4 4" opacity={0.7}
          />
          {/* Diagnostic text label displaying coordinates and ID */}
          <rect
            x={node.x - 70} y={node.y - 48}
            width={140} height={20} rx={4}
            fill="#1F2937" opacity={0.85}
          />
          <text
            x={node.x} y={node.y - 35}
            textAnchor="middle" fill="#10B981" fontSize={9} fontWeight="bold"
            fontFamily="JetBrains Mono, monospace"
          >
            {node.id} ({Math.round(node.x)}, {Math.round(node.y)})
          </text>
        </g>
      ))}
    </>
  );
}

/** Developer overlay: row guides and coordinate labels. Toggled with Ctrl/Cmd + Alt + D. */
export function DevModeOverlay({ visibleGenRows, viewBox, vbW, nodes, nodeGap }: DevModeOverlayProps) {
  const nodeGapRadius = (nodeGap ?? 96.8) / 2;
  return (
    <g id="dev-mode-overlay" style={{ pointerEvents: "none" }}>
      <RowGuides visibleGenRows={visibleGenRows} viewBox={viewBox} vbW={vbW} />
      <NodeGuides nodes={nodes} nodeGapRadius={nodeGapRadius} />
    </g>
  );
}
