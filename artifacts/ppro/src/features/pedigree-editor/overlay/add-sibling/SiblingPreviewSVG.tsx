import type { SiblingEntry } from "./types";

export interface SiblingPreviewSVGProps {
  siblings: SiblingEntry[];
  displayName: string;
}

const W_SVG = 260;
const H_SVG = 140;
const LINE_Y = 55;
const NODE_Y = 85;
const NODE_R = 11;

/** One drawn node: the current node, or a sibling with its traits. */
type PreviewNode = {
  type: string;
  affected?: boolean;
  carrier?: boolean;
  deceased?: boolean;
  proband?: boolean;
  isSource: boolean;
  label: string;
};

/** Turns the list rows into drawable nodes. Sab and pregnancy show as unknown sex on the current node. */
function buildPreviewNodes(siblings: SiblingEntry[], displayName: string): PreviewNode[] {
  return siblings.map((sb, idx): PreviewNode => {
    if (sb.isSource) {
      return {
        type: sb.type === "sab" || sb.type === "pregnancy" ? "unknown" : sb.type,
        affected: sb.affected,
        carrier: sb.carrier,
        deceased: sb.deceased,
        proband: sb.proband,
        isSource: true,
        label: displayName,
      };
    }
    const sibNum = siblings.filter((s, i) => !s.isSource && i <= idx).length;
    return {
      type: sb.type,
      affected: sb.affected,
      carrier: sb.carrier,
      deceased: sb.deceased,
      proband: sb.proband,
      isSource: false,
      label: `S${sibNum}`,
    };
  });
}

/** Horizontal position of the node at `idx`, spread evenly across the preview width. */
function siblingX(idx: number, total: number): number {
  if (total === 1) return W_SVG / 2;
  const padding = 30;
  const step = (W_SVG - padding * 2) / (total - 1);
  return padding + idx * step;
}

export function SiblingPreviewSVG({ siblings, displayName }: SiblingPreviewSVGProps) {
  const allNodes = buildPreviewNodes(siblings, displayName);

  return (
    <div className="rounded-xl border border-border bg-card/45 p-4 flex flex-col items-center justify-center shadow-inner">
      <span className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wider mb-2.5">Live Pedigree Preview</span>
      <svg width={W_SVG} height={H_SVG} className="overflow-visible bg-transparent">
        <defs>
          <radialGradient id="svgGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(var(--primary) / 0.12)" stopOpacity="1" />
            <stop offset="100%" stopColor="hsl(var(--primary) / 0)" stopOpacity="0" />
          </radialGradient>
          <pattern id="dotPattern" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="hsl(var(--foreground) / 0.04)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dotPattern)" rx={6} />
        <rect width="100%" height="100%" fill="url(#svgGlow)" rx={6} />
        {allNodes.length > 0 && (
          <>
            {allNodes.length > 1 && <SibshipConnector count={allNodes.length} />}

            {allNodes.map((node, idx) => (
              <PreviewNodeGroup key={idx} node={node} cx={siblingX(idx, allNodes.length)} multiple={allNodes.length > 1} />
            ))}
          </>
        )}
      </svg>
    </div>
  );
}

/** The horizontal bar that joins the siblings, with a short stem up to the parents. */
function SibshipConnector({ count }: { count: number }) {
  return (
    <>
      <line
        x1={siblingX(0, count)}
        y1={LINE_Y}
        x2={siblingX(count - 1, count)}
        y2={LINE_Y}
        stroke="hsl(var(--foreground) / 0.25)"
        strokeWidth={1.5}
      />
      <line
        x1={W_SVG / 2}
        y1={LINE_Y}
        x2={W_SVG / 2}
        y2={LINE_Y - 15}
        stroke="hsl(var(--foreground) / 0.25)"
        strokeWidth={1.5}
      />
    </>
  );
}

/** Fill, outline colour and outline width for a node. The current node uses the primary colour. */
function nodeStyle(node: PreviewNode) {
  const isSource = node.isSource;
  const fill = node.affected ? (isSource ? "hsl(var(--primary))" : "hsl(var(--foreground))") : "hsl(var(--card))";
  const stroke = isSource ? "hsl(var(--primary))" : (node.affected ? "hsl(var(--foreground))" : "currentColor");
  const sw = isSource ? 2.5 : 1.5;
  return { fill, stroke, sw };
}

/** One node with its drop line, ring, symbol, marks and caption. */
function PreviewNodeGroup({ node, cx, multiple }: { node: PreviewNode; cx: number; multiple: boolean }) {
  const isSource = node.isSource;
  const { fill, stroke, sw } = nodeStyle(node);

  return (
    <g className="text-foreground cursor-default">
      <DropLine cx={cx} multiple={multiple} />
      {isSource && (
        <circle cx={cx} cy={NODE_Y} r={NODE_R + 4} fill="none" stroke="hsl(var(--primary) / 0.3)" strokeWidth={1} strokeDasharray="3,3" />
      )}
      <NodeGlyph type={node.type} cx={cx} fill={fill} stroke={stroke} sw={sw} />
      <NodeMarks node={node} cx={cx} />
      <text
        x={cx}
        y={NODE_Y + NODE_R + 13}
        fontSize={8}
        fontWeight={isSource ? "bold" : "medium"}
        textAnchor="middle"
        fill={isSource ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
        className="font-mono"
      >
        {isSource ? "Current" : node.label}
      </text>
    </g>
  );
}

/** The line from the sibship bar down to a node. A single node gets a line above it instead. */
function DropLine({ cx, multiple }: { cx: number; multiple: boolean }) {
  const dropLineY2 = NODE_Y - NODE_R;
  return multiple ? (
    <line x1={cx} y1={LINE_Y} x2={cx} y2={dropLineY2} stroke="hsl(var(--foreground) / 0.25)" strokeWidth={1.5} />
  ) : (
    <line x1={cx} y1={dropLineY2} x2={cx} y2={dropLineY2 - 20} stroke="hsl(var(--foreground) / 0.25)" strokeWidth={1.5} />
  );
}

/** The outline symbol: a square for male, a circle for female, and a diamond for everything else. */
function NodeGlyph({ type, cx, fill, stroke, sw }: { type: string; cx: number; fill: string; stroke: string; sw: number }) {
  const cy = NODE_Y;
  const r = NODE_R;
  if (type === "male") {
    return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={fill} stroke={stroke} strokeWidth={sw} rx={0.5} className="transition-all duration-300" />;
  }
  if (type === "female") {
    return <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={sw} className="transition-all duration-300" />;
  }
  return <polygon points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`} fill={fill} stroke={stroke} strokeWidth={sw} className="transition-all duration-300" />;
}

/** Marks on a node: the carrier dot, the deceased slash and the proband arrow. */
function NodeMarks({ node, cx }: { node: PreviewNode; cx: number }) {
  const cy = NODE_Y;
  const r = NODE_R;
  const isSource = node.isSource;
  return (
    <>
      {node.carrier && !node.affected && (
        <circle cx={cx} cy={cy} r={2.5} fill={isSource ? "hsl(var(--primary-foreground))" : "hsl(var(--primary))"} />
      )}
      {node.deceased && (
        <line x1={cx - r - 3} y1={cy + r + 3} x2={cx + r + 3} y2={cy - r - 3} stroke={isSource ? "hsl(var(--primary-foreground))" : "currentColor"} strokeWidth={1.5} />
      )}
      {node.proband && (
        <g className={isSource ? "text-primary-foreground" : "text-foreground"}>
          <line x1={cx - r - 6} y1={cy + r + 6} x2={cx - r - 2} y2={cy + r + 2} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
          <polygon points={`${cx - r},${cy + r} ${cx - r - 2},${cy + r + 4} ${cx - r - 4},${cy + r + 2}`} fill="currentColor" />
        </g>
      )}
    </>
  );
}
