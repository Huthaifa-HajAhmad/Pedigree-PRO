import { ArrowUpDown } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { getSexShortLabel, type SiblingEntry } from "./types";

export interface SibshipStripProps {
  siblings: SiblingEntry[];
  displayName: string;
  onMove: (fromIdx: number, toIdx: number) => void;
  showSortByDob: boolean;
  onSortByDob: () => void;
}

/** Clinical pedigree symbol for one sibling, reflecting sex/type and status markers. */
function SibshipSymbol({ node, isSource }: { node: SiblingEntry; isSource: boolean }) {
  const r = 10;
  const ink = isSource ? "hsl(var(--primary))" : "hsl(var(--foreground))";
  const fill = node.affected ? ink : "hsl(var(--card))";
  const pregnancyLetter = node.affected ? "hsl(var(--card))" : ink;
  const sw = isSource ? 2 : 1.5;
  const isSab = node.type === "sab";

  return (
    <svg aria-hidden="true" width={30} height={30} viewBox="-15 -15 30 30" className="relative block overflow-visible">
      {isSource && (
        <circle
          cx={0}
          cy={0}
          r={r + 4}
          fill="none"
          stroke="hsl(var(--primary) / 0.4)"
          strokeWidth={1.2}
          strokeDasharray="2.5,2"
        />
      )}

      {node.type === "male" ? (
        <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={fill} stroke={ink} strokeWidth={sw} />
      ) : node.type === "female" ? (
        <circle cx={0} cy={0} r={r} fill={fill} stroke={ink} strokeWidth={sw} />
      ) : isSab ? (
        <polygon points={`0,${-r} ${-r},${r} ${r},${r}`} fill={fill} stroke={ink} strokeWidth={sw} />
      ) : (
        <>
          <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} fill={fill} stroke={ink} strokeWidth={sw} />
          {node.type === "pregnancy" && (
            <text
              x={0}
              y={0.5}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={8.5}
              fontWeight={700}
              fill={pregnancyLetter}
            >
              P
            </text>
          )}
        </>
      )}

      {node.carrier && !node.affected && !isSab && <circle cx={0} cy={0} r={2.4} fill={ink} />}

      {node.deceased && !isSab && (
        <line x1={-r - 3} y1={r + 3} x2={r + 3} y2={-r - 3} stroke={ink} strokeWidth={1.45} strokeLinecap="round" />
      )}

      {node.proband && !isSab && (
        <g>
          <line
            x1={-r - 5.5}
            y1={r + 5.5}
            x2={-r - 0.5}
            y2={r + 0.5}
            stroke={ink}
            strokeWidth={1.45}
            strokeLinecap="round"
          />
          <polygon points={`${-r},${r} ${-r - 1.5},${r + 4} ${-r - 4},${r + 1.5}`} fill={ink} />
        </g>
      )}
    </svg>
  );
}

/**
 * The sibship line doubles as the single birth-order control: drag a symbol,
 * or focus it and press ← / → to move it. Rows below stay free of order chrome.
 */
export function SibshipStrip({ siblings, displayName, onMove, showSortByDob, onSortByDob }: SibshipStripProps) {
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pendingFocusId = useRef<string | null>(null);

  useEffect(() => {
    const id = pendingFocusId.current;
    if (!id) return;
    pendingFocusId.current = null;
    nodeRefs.current.get(id)?.focus();
  }, [siblings]);

  const total = siblings.length;
  const hasLine = total > 1;

  const resetDrag = () => {
    setDraggedIdx(null);
    setOverIdx(null);
  };

  return (
    <div className="rounded-xl border border-border/60 bg-muted/40 px-3 pt-2 pb-1.5">
      <div className="flex items-center justify-between gap-2 min-h-5">
        <span className="text-[11px] font-medium text-muted-foreground">Birth order</span>
        {showSortByDob && (
          <button
            type="button"
            onClick={onSortByDob}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors duration-150 cursor-pointer"
          >
            <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
            Sort by date of birth
          </button>
        )}
      </div>

      <div className="overflow-x-auto no-scrollbar">
        <div className="relative mx-auto w-max pt-3">
          {hasLine && (
            <>
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-3 bg-foreground/25 pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="absolute top-3 left-7 right-7 h-[1.5px] bg-foreground/25 pointer-events-none"
              />
            </>
          )}

          <ol aria-label="Birth order" className="relative flex items-start gap-1.5">
            {siblings.map((sb, idx) => {
              const isSource = Boolean(sb.isSource);
              const sibNum = siblings.filter((s, i) => !s.isSource && i <= idx).length;
              const name = isSource ? displayName : `Sibling ${sibNum}`;
              const shortLabel = isSource
                ? displayName.length > 9
                  ? `${displayName.slice(0, 8)}…`
                  : displayName
                : `#${sibNum}`;
              const isOver = overIdx === idx && draggedIdx !== null && draggedIdx !== idx;

              return (
                <li key={sb.id} className="list-none">
                  <button
                    type="button"
                    ref={(el) => {
                      if (el) nodeRefs.current.set(sb.id, el);
                      else nodeRefs.current.delete(sb.id);
                    }}
                    data-testid={isSource ? "sibship-node-source" : `sibship-node-${sibNum}`}
                    aria-label={`${name}, ${getSexShortLabel(sb.type)}, position ${idx + 1} of ${total}. Press left or right arrow to move.`}
                    title={`${name} — drag or use ← → to reorder`}
                    draggable
                    onDragStart={(e) => {
                      setDraggedIdx(idx);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(idx));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overIdx !== idx) setOverIdx(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedIdx !== null && draggedIdx !== idx) onMove(draggedIdx, idx);
                      resetDrag();
                    }}
                    onDragEnd={resetDrag}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" && idx > 0) {
                        e.preventDefault();
                        pendingFocusId.current = sb.id;
                        onMove(idx, idx - 1);
                      } else if (e.key === "ArrowRight" && idx < total - 1) {
                        e.preventDefault();
                        pendingFocusId.current = sb.id;
                        onMove(idx, idx + 1);
                      }
                    }}
                    className={`relative w-14 flex flex-col items-center gap-0.5 pt-3 pb-1 rounded-lg select-none cursor-grab active:cursor-grabbing outline-none transition-[background-color,opacity,box-shadow] duration-150 hover:bg-background/70 focus-visible:ring-2 focus-visible:ring-ring ${
                      draggedIdx === idx ? "opacity-40" : ""
                    } ${isOver ? "bg-primary/[0.06] ring-2 ring-primary/50" : ""}`}
                  >
                    {hasLine && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-[17px] bg-foreground/25"
                      />
                    )}
                    <SibshipSymbol node={sb} isSource={isSource} />
                    <span
                      className={`text-[10.5px] leading-tight truncate max-w-full tabular-nums ${
                        isSource ? "font-semibold text-primary" : "font-medium text-muted-foreground"
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
