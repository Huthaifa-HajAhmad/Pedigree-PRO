import React from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type SexOption = "male" | "female" | "unknown" | "pregnancy" | "sab";

/** Small outline drawing for each sex option. */
function SexIcon({ sex }: { sex: SexOption }) {
  const sw = 1.8;
  if (sex === "male") return <rect x={-7} y={-7} width={14} height={14} strokeWidth={sw} rx={0.5} />;
  if (sex === "female") return <circle cx={0} cy={0} r={7} strokeWidth={sw} />;
  // Apex up, matching NodeShape, the legend, and the PDF/thumbnail exporters.
  if (sex === "sab") return <polygon points="0,-7 -7,7 7,7" strokeWidth={sw} />;
  if (sex === "pregnancy") return (
    <>
      <rect x={-7} y={-7} width={14} height={14} strokeWidth={sw} rx={0.5} transform="rotate(45)" />
      <text x={0} y={0.5} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight="bold" fill="currentColor" style={{ fontFamily: "JetBrains Mono, monospace" }}>P</text>
    </>
  );
  return <rect x={-7} y={-7} width={14} height={14} strokeWidth={sw} rx={0.5} transform="rotate(45)" />;
}

/** Row of icon buttons for the node's sex (square, circle, diamond, pregnancy, SAB). */
export function SexButtons({
  type,
  onUpdateSelectedNode,
}: {
  type: PedigreeNode["type"];
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  return (
    <div>
      <span id="prop-node-sex-label" className="text-xs text-muted-foreground uppercase tracking-wider block mb-1.5">Sex</span>
      <div role="group" aria-labelledby="prop-node-sex-label" className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
        {(["male", "female", "unknown", "pregnancy", "sab"] as const).map((t, idx) => {
          const isActive = type === t;
          const labelText = t === "sab" ? "SAB" : t.charAt(0).toUpperCase() + t.slice(1);
          return (
            <React.Fragment key={t}>
              {idx > 0 && <div className="w-[1px] h-4 bg-border/50 shrink-0 self-center" />}
              <button
                type="button"
                key={t}
                data-testid={`button-sex-${t}`}
                aria-label={`Set sex to ${labelText}`}
                aria-pressed={isActive}
                onClick={() => onUpdateSelectedNode({ type: t })}
                title={labelText}
                className={`flex-1 py-1.5 rounded-md transition-all duration-200 border flex items-center justify-center min-w-0 ${
                  isActive
                    ? "bg-card text-primary border-border/75 shadow-sm"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25"
                }`}
              >
                <svg aria-hidden="true" className="w-4.5 h-4.5 flex-shrink-0" viewBox="-10 -10 20 20" fill="none" stroke="currentColor">
                  <SexIcon sex={t} />
                </svg>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
