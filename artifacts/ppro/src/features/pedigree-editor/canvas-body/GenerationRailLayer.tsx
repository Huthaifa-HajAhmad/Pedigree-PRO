import type { useGenerationRailDrag } from "./use-generation-rail-drag";
import { railLineX, RAIL_NUMERAL_DX } from "@/features/pedigree-editor/context/use-generation-rail";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/** Width of the invisible strip that catches pointer drags on the rail. */
const RAIL_HIT_W = 30;

/** Pushes the roman numerals of one rail down, so that no two are closer than 24 pixels. */
function spaceNumerals(entries: { roman: string; y: number }[]): { roman: string; y: number }[] {
  return entries.reduce<{ roman: string; y: number }[]>((acc, entry) => {
    if (acc.length === 0) return [{ roman: entry.roman, y: entry.y }];
    const last = acc[acc.length - 1]!;
    const minGap = 24;
    acc.push({ roman: entry.roman, y: Math.max(entry.y, last.y + minGap) });
    return acc;
  }, []);
}

/** The generation rail: a vertical line per family with roman numerals for each generation. Drag it sideways to move it. */
export function GenerationRailLayer({ railHandlers }: { railHandlers: ReturnType<typeof useGenerationRailDrag> }) {
  const { state, memo } = usePedigreeEditor();
  const { viewBox, railX, generationRailMode, showGenerationRail } = state;
  const { generationRailEntries, vbH } = memo;
  const { handleRailPointerDown, handleRailPointerMove, handleRailPointerUp } = railHandlers;
  if (!showGenerationRail || generationRailEntries.length === 0) return null;

  return (
    <>
      {generationRailEntries.map((rail) => {
        if (rail.entries.length === 0) return null;

        const spacedEntries = spaceNumerals(rail.entries);
        const x = railLineX(rail.minX, railX);
        const ys = rail.entries.map(e => e.y);
        const isGlobal = generationRailMode === "global";
        const minY = isGlobal ? viewBox.y + 30 : Math.min(...ys) - 40;
        const maxY = isGlobal ? viewBox.y + vbH - 30 : Math.max(...ys) + 40;

        return (
          <g key={rail.id} data-generation-rail="true">
            <rect
              x={x - RAIL_HIT_W / 2} y={minY}
              width={RAIL_HIT_W} height={Math.max(40, maxY - minY)}
              fill="transparent" style={{ cursor: "ew-resize" }}
              onPointerDown={handleRailPointerDown}
              onPointerMove={handleRailPointerMove}
              onPointerUp={handleRailPointerUp}
            />
            <line
              x1={x} y1={minY} x2={x} y2={maxY}
              stroke={"hsl(var(--primary))"} strokeWidth={0.75} opacity={0.12}
              style={{ pointerEvents: "none" }}
            />
            {spacedEntries.map(({ roman, y }) => (
              <text key={roman} x={x - RAIL_NUMERAL_DX} y={y} fontSize={14} fontWeight="700"
                fontFamily="JetBrains Mono, monospace" fill="hsl(var(--foreground) / 0.35)"
                dominantBaseline="central"
                style={{ userSelect: "none", letterSpacing: "0.05em", pointerEvents: "none" }}
              >{roman}</text>
            ))}
          </g>
        );
      })}
    </>
  );
}
