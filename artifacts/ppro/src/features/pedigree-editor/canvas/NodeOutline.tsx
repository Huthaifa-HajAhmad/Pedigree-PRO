import type { ReactElement } from "react";
import type { NodeLook } from "./node-look";
import type { PedigreeNode } from "./types";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";

// Draws one quarter of a shaded symbol. Quarters are listed in order: q1, q2, q3, q4.
type QuarterBuilder = (R: number, fill: string) => ReactElement;

const SQUARE_QUARTERS: QuarterBuilder[] = [
  (R, fill) => <rect key="q1" x={0} y={-R} width={R} height={R} fill={fill} pointerEvents="none" />,
  (R, fill) => <rect key="q2" x={-R} y={-R} width={R} height={R} fill={fill} pointerEvents="none" />,
  (R, fill) => <rect key="q3" x={-R} y={0} width={R} height={R} fill={fill} pointerEvents="none" />,
  (R, fill) => <rect key="q4" x={0} y={0} width={R} height={R} fill={fill} pointerEvents="none" />,
];

const CIRCLE_QUARTERS: QuarterBuilder[] = [
  (R, fill) => <path key="q1" d={`M 0 0 L 0 ${-R} A ${R} ${R} 0 0 1 ${R} 0 Z`} fill={fill} pointerEvents="none" />,
  (R, fill) => <path key="q2" d={`M 0 0 L ${-R} 0 A ${R} ${R} 0 0 1 0 ${-R} Z`} fill={fill} pointerEvents="none" />,
  (R, fill) => <path key="q3" d={`M 0 0 L 0 ${R} A ${R} ${R} 0 0 1 ${-R} 0 Z`} fill={fill} pointerEvents="none" />,
  (R, fill) => <path key="q4" d={`M 0 0 L ${R} 0 A ${R} ${R} 0 0 1 0 ${R} Z`} fill={fill} pointerEvents="none" />,
];

const DIAMOND_QUARTERS: QuarterBuilder[] = [
  (R, fill) => <polygon key="q1" points={`0,0 0,${-R} ${R},0`} fill={fill} pointerEvents="none" />,
  (R, fill) => <polygon key="q2" points={`0,0 ${-R},0 0,${-R}`} fill={fill} pointerEvents="none" />,
  (R, fill) => <polygon key="q3" points={`0,0 0,${R} ${-R},0`} fill={fill} pointerEvents="none" />,
  (R, fill) => <polygon key="q4" points={`0,0 ${R},0 0,${R}`} fill={fill} pointerEvents="none" />,
];

// The quarter shapes for each symbol type. Other types, such as a stillbirth symbol, are never shaded by quarter.
const QUARTERS_BY_TYPE: Partial<Record<PedigreeNode["type"], QuarterBuilder[]>> = {
  male: SQUARE_QUARTERS,
  female: CIRCLE_QUARTERS,
  unknown: DIAMOND_QUARTERS,
  pregnancy: DIAMOND_QUARTERS,
};

// Shading styles that fill the whole symbol, or use a pattern, rather than single quarters.
const WHOLE_SYMBOL_STYLES = new Set(["none", "solid", "striped", "cross-hatched", "dots"]);

// The quarters of a shaded symbol. A style such as "left-half" fills some quarters with the person's
// own colours. Nothing is drawn for styles that fill the whole symbol or have no quarters.
function ShadingOverlay({ node, look }: { node: PedigreeNode; look: NodeLook }) {
  const { S, sStyle, fillShadingColor } = look;
  const builders = QUARTERS_BY_TYPE[node.type];
  if (WHOLE_SYMBOL_STYLES.has(sStyle) || !builders) return null;
  const quarters = getQuadrantsForStyle(sStyle);
  if (!quarters.some(Boolean)) return null;

  const R = S / 2;
  const colours = [node.colorQ1, node.colorQ2, node.colorQ3, node.colorQ4];
  return <>{builders.flatMap((build, i) => (quarters[i] ? [build(R, colours[i] || fillShadingColor)] : []))}</>;
}

// The outline shape of a symbol: a square, a circle, or a polygon given by its points.
type SymbolShape = { kind: "square" } | { kind: "circle" } | { kind: "polygon"; points: string };

// A symbol in three layers: its filled body, the shading overlay, then its outline on top.
function SymbolLayers({ node, look, shape }: { node: PedigreeNode; look: NodeLook; shape: SymbolShape }) {
  const { S, fill, stroke, strokeWidth, strokeDash, glow, fillShadingColor } = look;
  const bodyStyle = { ...glow, color: fillShadingColor };
  const overlay = <ShadingOverlay node={node} look={look} />;

  if (shape.kind === "square") {
    return (
      <>
        <rect x={-S / 2} y={-S / 2} width={S} height={S} fill={fill} rx={0} style={bodyStyle} />
        {overlay}
        <rect x={-S / 2} y={-S / 2} width={S} height={S} fill="none" stroke={stroke} strokeWidth={strokeWidth} rx={0} strokeDasharray={strokeDash} style={glow} />
      </>
    );
  }
  if (shape.kind === "circle") {
    return (
      <>
        <circle cx={0} cy={0} r={S / 2} fill={fill} style={bodyStyle} />
        {overlay}
        <circle cx={0} cy={0} r={S / 2} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={strokeDash} style={glow} />
      </>
    );
  }
  return (
    <>
      <polygon points={shape.points} fill={fill} style={bodyStyle} />
      {overlay}
      <polygon points={shape.points} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={strokeDash} style={glow} />
    </>
  );
}

// The symbol of the person's type, with the text written inside it.
export function NodeOutline({ node, look }: { node: PedigreeNode; look: NodeLook }) {
  const { S } = look;
  const diamond = `0,${-S / 2} ${S / 2},0 0,${S / 2} ${-S / 2},0`;
  return (
    <>
      {node.type === "male" && <SymbolLayers node={node} look={look} shape={{ kind: "square" }} />}
      {node.type === "female" && <SymbolLayers node={node} look={look} shape={{ kind: "circle" }} />}
      {node.type === "unknown" && <SymbolLayers node={node} look={look} shape={{ kind: "polygon", points: diamond }} />}
      {node.type === "pregnancy" && (
        <>
          <SymbolLayers node={node} look={look} shape={{ kind: "polygon", points: diamond }} />
          {!node.insideText && <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={9} fill={look.stroke} style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}>P</text>}
        </>
      )}
      {node.type === "sab" && (
        <SymbolLayers node={node} look={look} shape={{ kind: "polygon", points: `0,${-S * 0.36} ${-S * 0.38},${S * 0.26} ${S * 0.38},${S * 0.26}` }} />
      )}
      {node.insideText && (
        <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={S * 0.38} fill={node.affected ? (node.color ? "white" : "hsl(var(--card))") : "hsl(var(--foreground))"} style={{ userSelect: "none", fontFamily: "Inter, sans-serif", fontWeight: 600 }}>
          {node.insideText}
        </text>
      )}
    </>
  );
}
