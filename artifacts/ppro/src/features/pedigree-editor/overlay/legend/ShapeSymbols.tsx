import type { ReactNode } from "react";

export interface SymbolColors {
  /** Accent colour for the affected fill, carrier dot, proband arrow and couple-type marks. */
  G: string;
  /** Outline colour for shapes and lines. */
  W: string;
  /** Solid fill colour, used for the "?" and the shaded quadrant wedges. */
  fillCol: string;
}

type ShapeSymbol = (c: SymbolColors) => ReactNode;

// Legend icons for sex, status, phenotype and relationship keys. Each one fits a 14 x 14 box.
const SHAPE_SYMBOLS = new Map<string, ShapeSymbol>([
  ["male", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <rect x={-5} y={-5} width={10} height={10} fill="none" stroke={W} strokeWidth={1.5} rx={1} />
    </svg>
  )],
  ["female", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <circle r={5} fill="none" stroke={W} strokeWidth={1.5} />
    </svg>
  )],
  ["unknown", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <polygon points="0,-5.5 5.5,0 0,5.5 -5.5,0" fill="none" stroke={W} strokeWidth={1.5} />
    </svg>
  )],
  ["pregnancy", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <polygon points="0,-5.5 5.5,0 0,5.5 -5.5,0" fill="none" stroke={W} strokeWidth={1.5} />
      <text x={0} y={0.5} textAnchor="middle" dominantBaseline="central" fontSize={5} fontWeight="bold" fill={W} style={{ fontFamily: "JetBrains Mono, monospace" }}>P</text>
    </svg>
  )],
  ["sab", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <polygon points="0,-5.5 -5.5,3 5.5,3" fill="none" stroke={W} strokeWidth={1.5} />
    </svg>
  )],
  ["stillbirth", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <rect x={-3.5} y={-3.5} width={7} height={7} fill="none" stroke={W} strokeWidth={1.2} />
      <line x1={-4.5} y1={4.5} x2={4.5} y2={-4.5} stroke={W} strokeWidth={1.0} />
      <text x={2} y={3.5} fontSize={5} fill={W} style={{ fontWeight: "bold", fontFamily: "sans-serif" }}>SB</text>
    </svg>
  )],
  ["affected", ({ G }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <circle r={5} fill={G} opacity={0.5} stroke={G} strokeWidth={1.5} />
    </svg>
  )],
  ["carrier", ({ G, W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <circle r={5} fill="none" stroke={W} strokeWidth={1.5} />
      <circle r={2.5} fill={G} opacity={0.9} />
    </svg>
  )],
  ["phenotype-unknown", ({ fillCol }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <text x={0} y={4} textAnchor="middle" fontSize={10} fontWeight={600} fill={fillCol}>?</text>
    </svg>
  )],
  ["deceased", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <rect x={-5} y={-5} width={10} height={10} fill="none" stroke={W} strokeWidth={1.5} rx={1} />
      <line x1={-6} y1={6} x2={6} y2={-6} stroke={W} strokeWidth={1.2} />
    </svg>
  )],
  ["proband", ({ G }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <path d="M5,0 L-3,0 M0,-3 L-4,0 L0,3" fill="none" stroke={G} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  )],
  ["couple", ({ W }) => (
    <svg width={22} height={14} viewBox="-11 -7 22 14">
      <line x1={-7} y1={0} x2={7} y2={0} stroke={W} strokeWidth={1.5} />
      <circle cx={-7} cy={0} r={1.5} fill={W} />
      <circle cx={7} cy={0} r={1.5} fill={W} />
    </svg>
  )],
  ["consanguinity", ({ W }) => (
    <svg width={22} height={14} viewBox="-11 -7 22 14">
      <line x1={-7} y1={-2.5} x2={7} y2={-2.5} stroke={W} strokeWidth={1.5} />
      <line x1={-7} y1={2.5} x2={7} y2={2.5} stroke={W} strokeWidth={1.5} />
    </svg>
  )],
  ["parent-child", ({ W }) => (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <line x1={0} y1={-5} x2={0} y2={1} stroke={W} strokeWidth={1.5} />
      <line x1={-4} y1={1} x2={4} y2={1} stroke={W} strokeWidth={1.5} />
      <line x1={0} y1={1} x2={0} y2={5} stroke={W} strokeWidth={1.5} />
    </svg>
  )],
]);

/** The icon for a shape, status, relationship or phenotype key. Returns null for an unknown key. */
export function shapeSymbol(key: string, colors: SymbolColors): ReactNode {
  return SHAPE_SYMBOLS.get(key)?.(colors) ?? null;
}
