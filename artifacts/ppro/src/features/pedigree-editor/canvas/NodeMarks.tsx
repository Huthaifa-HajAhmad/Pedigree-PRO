import type { PedigreeNode } from "./types";
import type { NodeLook } from "./node-look";
import { UnknownStatusMark } from "./UnknownStatusMark";

// The marks drawn on or beside a symbol: carrier dot, deceased or stillbirth strike, "SB", proband arrow
// and the "?" for a person not examined.
export function NodeMarks({ node, look }: { node: PedigreeNode; look: NodeLook }) {
  const { S, stroke, isStillbirth, carrierR } = look;
  return (
    <>
      {node.carrier && !node.affected && <circle cx={0} cy={0} r={carrierR} fill={"hsl(var(--primary))"} opacity={0.85} />}
      {node.deceased && !isStillbirth && (
        <line x1={-S / 2 - 8} y1={S / 2 + 8} x2={S / 2 + 8} y2={-S / 2 - 8} stroke="hsl(var(--foreground) / 0.6)" strokeWidth={1.5} />
      )}
      {isStillbirth && (
        <>
          <line x1={-S / 2 - 4} y1={S / 2 + 4} x2={S / 2 + 4} y2={-S / 2 - 4} stroke={stroke} strokeWidth={1.5} />
          <text x={S / 2 + 3} y={S / 2 + 4} textAnchor="start" fontSize={10} fill={stroke} style={{ userSelect: "none", fontFamily: "Inter, sans-serif", fontWeight: 600 }}>
            SB
          </text>
        </>
      )}
      {node.proband && (
        <g>
          <line x1={-S / 2 - 16} y1={S / 2 + 16} x2={-S / 2 - 5} y2={S / 2 + 5} stroke="hsl(var(--foreground))" strokeWidth={2} strokeLinecap="round" />
          <polygon points={`${-S / 2},${S / 2} ${-S / 2 - 2.8},${S / 2 + 8.5} ${-S / 2 - 8.5},${S / 2 + 2.8}`} fill="hsl(var(--foreground))" />
        </g>
      )}
      {node.phenotypeStatus === "unknown" && <UnknownStatusMark symbolHalfSize={S / 2} />}
    </>
  );
}
