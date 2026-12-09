// Height of the row the "?" mark takes under a symbol. Labels start below this row, so they never overlap the mark.
export const UNKNOWN_MARK_ROW = 12;

// A small "?" drawn directly under a symbol whose phenotype is recorded as not examined.
// It uses the label colour and a size close to the other symbol marks, such as the "P" in a pregnancy.
export function UnknownStatusMark({ symbolHalfSize }: { symbolHalfSize: number }) {
  return (
    <text
      x={0}
      y={symbolHalfSize + 10}
      textAnchor="middle"
      fontSize={10}
      fill="hsl(var(--foreground))"
      style={{ userSelect: "none", fontFamily: "Inter, sans-serif", fontWeight: 600 }}
    >
      ?
    </text>
  );
}
