import type { ReactNode } from "react";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";

interface ShadingProps {
  /** Unique prefix for the SVG pattern ids, so several legends on one page do not clash. */
  uid: string;
  /** Stroke colour of the circle and the pattern lines. */
  color: string;
  /** Fill colour of the shaded quadrant wedges. */
  fillCol: string;
}

// The legend is drawn in standalone <svg> elements, so each pattern defines its own <defs>.
function StripedSymbol({ uid, color }: { uid: string; color: string }) {
  return (
    <svg width={14} height={14} viewBox="-7 -7 14 14" style={{ color }}>
      <defs>
        <pattern id={`${uid}-striped`} width="4" height="4" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" strokeWidth="1.6" />
        </pattern>
      </defs>
      <circle r={5} fill={`url(#${uid}-striped)`} stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

function CrossHatchedSymbol({ uid, color }: { uid: string; color: string }) {
  return (
    <svg width={14} height={14} viewBox="-7 -7 14 14" style={{ color }}>
      <defs>
        <pattern id={`${uid}-cross-hatched`} width="4" height="4" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" strokeWidth="1.3" />
          <line x1="0" y1="0" x2="4" y2="0" stroke="currentColor" strokeWidth="1.3" />
        </pattern>
      </defs>
      <circle r={5} fill={`url(#${uid}-cross-hatched)`} stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

function DotsSymbol({ uid, color }: { uid: string; color: string }) {
  return (
    <svg width={14} height={14} viewBox="-7 -7 14 14" style={{ color }}>
      <defs>
        <pattern id={`${uid}-dots`} width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="0.9" fill="currentColor" />
        </pattern>
      </defs>
      <circle r={5} fill={`url(#${uid}-dots)`} stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

const PATTERN_SYMBOLS = new Map<string, (props: { uid: string; color: string }) => ReactNode>([
  ["striped", StripedSymbol],
  ["cross-hatched", CrossHatchedSymbol],
  ["dots", DotsSymbol],
]);

/** A circle with the chosen quadrants filled in. */
function QuadrantSymbol({ quadrants, color, fillCol }: Omit<ShadingProps, "uid"> & { quadrants: [boolean, boolean, boolean, boolean] }) {
  const R = 5;
  const [q1, q2, q3, q4] = quadrants;
  return (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <circle r={R} fill="none" stroke={color} strokeWidth={1.5} />
      {q1 && <path d={`M 0 0 L 0 ${-R} A ${R} ${R} 0 0 1 ${R} 0 Z`} fill={fillCol} />}
      {q2 && <path d={`M 0 0 L ${-R} 0 A ${R} ${R} 0 0 1 0 ${-R} Z`} fill={fillCol} />}
      {q3 && <path d={`M 0 0 L 0 ${R} A ${R} ${R} 0 0 1 ${-R} 0 Z`} fill={fillCol} />}
      {q4 && <path d={`M 0 0 L ${R} 0 A ${R} ${R} 0 0 1 0 ${R} Z`} fill={fillCol} />}
    </svg>
  );
}

/** Icon for a "shading-*" key. Returns null when the style is not recognised. */
export function ShadingSymbol({ k, uid, color, fillCol }: ShadingProps & { k: string }) {
  const style = k.replace("shading-", "");
  const Pattern = PATTERN_SYMBOLS.get(style);
  if (Pattern) return <Pattern uid={uid} color={color} />;

  const quadrants = getQuadrantsForStyle(style);
  if (quadrants.some(Boolean)) return <QuadrantSymbol quadrants={quadrants} color={color} fillCol={fillCol} />;

  if (style === "solid") {
    return (
      <svg width={14} height={14} viewBox="-7 -7 14 14">
        <circle r={5} fill={fillCol} stroke={color} strokeWidth={1.5} />
      </svg>
    );
  }
  return null;
}
