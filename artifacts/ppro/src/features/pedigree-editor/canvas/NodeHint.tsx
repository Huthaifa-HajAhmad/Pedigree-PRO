// A small tip above a person that explains how to draw a line from them. Drawn only while visible.
export function NodeHint({ visible, S }: { visible: boolean; S: number }) {
  if (!visible) return null;
  return (
    <>
      <rect x={-66} y={-S / 2 - 32} width={132} height={26} rx={6}
        fill="hsl(var(--popover))" stroke="hsl(var(--border))" strokeWidth={0.5} opacity={0.98}
        style={{ pointerEvents: "none", filter: "drop-shadow(0 2px 4px hsl(var(--foreground) / 0.12))" }} />
      <text x={0} y={-S / 2 - 15} textAnchor="middle" fontSize={10} fill="hsl(var(--foreground) / 0.9)"
        style={{ userSelect: "none", fontFamily: "Inter, system-ui, sans-serif", pointerEvents: "none", fontWeight: 600, letterSpacing: "0.02em" }}>
        Ctrl+drag → extend line
      </text>
    </>
  );
}
