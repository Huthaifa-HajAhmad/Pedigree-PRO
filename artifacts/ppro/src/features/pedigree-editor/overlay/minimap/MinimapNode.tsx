import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { SHAPE_R } from "./minimap-geometry";

/** One person on the minimap: their shape, plus the carrier dot, death slash and proband arrow. */
export function MinimapNode({ node }: { node: PedigreeNode }) {
  const fill = node.affected
    ? "hsl(var(--foreground))"
    : node.carrier
    ? "hsl(var(--primary) / 0.15)"
    : "hsl(var(--card))";
  const stroke = node.affected
    ? "hsl(var(--foreground))"
    : "hsl(var(--foreground) / 0.5)";
  const sw = 1.5;

  return (
    <g>
      <MinimapShape node={node} fill={fill} stroke={stroke} />
      {node.carrier && !node.affected && (
        <circle cx={node.x} cy={node.y} r={2.5} fill="hsl(var(--primary))" />
      )}
      {node.deceased && (
        <line
          x1={node.x - SHAPE_R} y1={node.y - SHAPE_R}
          x2={node.x + SHAPE_R} y2={node.y + SHAPE_R}
          stroke={stroke} strokeWidth={sw}
        />
      )}
      {node.proband && (
        <polygon
          points={`${node.x + SHAPE_R + 3},${node.y} ${node.x + SHAPE_R + 7},${node.y - 3} ${node.x + SHAPE_R + 7},${node.y + 3}`}
          fill="hsl(var(--primary))"
        />
      )}
    </g>
  );
}

/** The outline shape: a square for males, a circle for females, a triangle for pregnancies and sab, and a diamond for everything else. */
function MinimapShape({ node, fill, stroke }: { node: PedigreeNode; fill: string; stroke: string }) {
  const sw = 1.5;
  switch (node.type) {
    case "male":
      return <rect x={node.x - SHAPE_R} y={node.y - SHAPE_R} width={SHAPE_R * 2} height={SHAPE_R * 2} fill={fill} stroke={stroke} strokeWidth={sw} rx={1} />;
    case "female":
      return <circle cx={node.x} cy={node.y} r={SHAPE_R} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case "sab":
      return <polygon points={`${node.x},${node.y - SHAPE_R} ${node.x + SHAPE_R},${node.y + SHAPE_R} ${node.x - SHAPE_R},${node.y + SHAPE_R}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
    default:
      return <polygon points={`${node.x},${node.y - SHAPE_R} ${node.x + SHAPE_R},${node.y} ${node.x},${node.y + SHAPE_R} ${node.x - SHAPE_R},${node.y}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }
}
