import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/** Dashed or solid guide lines and diamond markers shown while a dragged group lines up with others. */
export function AlignGuidesLayer() {
  const { state, memo } = usePedigreeEditor();
  const { alignGuides, viewBox } = state;
  const { vbW, vbH } = memo;
  if (alignGuides.length === 0) return null;

  return (
    <g style={{ pointerEvents: "none" }}>
      {alignGuides.map((g, i) => {
        const isSnap = g.strength === "snap";
        const sw = isSnap ? 1.5 : 0.75;
        const opacity = isSnap ? 0.85 : 0.5;
        const dash = isSnap ? undefined : "4 4";
        return g.axis === "x" ? (
          <line key={i} x1={g.pos} y1={viewBox.y} x2={g.pos} y2={viewBox.y + vbH}
            stroke="hsl(var(--primary))" strokeWidth={sw} strokeDasharray={dash} opacity={opacity} />
        ) : (
          <line key={i} x1={viewBox.x} y1={g.pos} x2={viewBox.x + vbW} y2={g.pos}
            stroke="hsl(var(--primary))" strokeWidth={sw} strokeDasharray={dash} opacity={opacity} />
        );
      })}
      {alignGuides.filter(g => g.strength === "snap").map((g, i) =>
        g.axis === "x" ? (
          <polygon key={`d${i}`} points={`${g.pos},${viewBox.y + 10} ${g.pos + 4},${viewBox.y + 16} ${g.pos},${viewBox.y + 22} ${g.pos - 4},${viewBox.y + 16}`}
            fill="hsl(var(--primary))" opacity={0.6} />
        ) : (
          <polygon key={`d${i}`} points={`${viewBox.x + 10},${g.pos} ${viewBox.x + 16},${g.pos - 4} ${viewBox.x + 22},${g.pos} ${viewBox.x + 16},${g.pos + 4}`}
            fill="hsl(var(--primary))" opacity={0.6} />
        )
      )}
    </g>
  );
}
