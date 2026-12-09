import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { RiskEntry, RiskResult } from "@/lib/risk-calculator";
import { pct, tier } from "@/lib/risk-shared";
import { penetrancePercent } from "@/lib/risk-penetrance";
import { PanelSection } from "@/components/shared/panels/PanelSection";

// The figure a member's row shows: the person's own figure only (never a child's figure).
// A penetrance-adjusted disease figure comes first, then a posterior figure, then the first own figure.
// Several disease figures, or figures marked as alternatives, are alternative scenarios (such as a mother who is
// homozygous or a heterozygote), so they show as a range.
export interface MemberFigure {
  percent: string;
  tier: RiskEntry["tier"];
  value: number;   // the higher figure, used for sorting
}

export function memberFigure(result: RiskResult): MemberFigure | null {
  const own = result.entries.filter((e) => e.subject === "self");
  const alternatives = own.filter((e) => e.kind === "disease" || e.alternative === true);
  if (alternatives.length > 0) return rangeOf(alternatives);
  const posterior = own.find((e) => e.kind === "posterior");
  if (posterior) return rangeOf([posterior]);
  const first = own[0];
  return first ? rangeOf([first]) : null;
}

// One figure, or the range from the lowest to the highest of several alternatives, such as "50–100%".
function rangeOf(figures: RiskEntry[]): MemberFigure {
  const values = figures.map((f) => f.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const percent = low === high ? pct(high) : `${pct(low).replace(/%$/, "")}–${pct(high)}`;
  return { percent, tier: tier(high), value: high };
}

export interface MemberRow {
  node: PedigreeNode;
  figure: MemberFigure | null;
}

export function MemberRiskList({
  title, rows, penetrance, selectedId, displayName, textColor, onSelect,
}: {
  title: string;
  rows: MemberRow[];
  penetrance: number | undefined;
  selectedId: string | null;
  displayName: (node: PedigreeNode) => string;
  textColor: (tier: RiskEntry["tier"]) => string;
  onSelect: (id: string) => void;
}) {
  return (
    <PanelSection title={title}>
      {penetrance !== undefined && (
        <p className="text-[10px] text-muted-foreground mb-1.5">
          Disease risk at {penetrancePercent(penetrance)} penetrance
        </p>
      )}
      <div className="space-y-1">
        {rows.map(({ node, figure }) => (
          <button
            type="button"
            key={node.id}
            onClick={() => onSelect(node.id)}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-left ${
              node.id === selectedId
                ? "border-primary/60 bg-primary/5 text-primary hover:bg-primary/10"
                : "border-border/80 hover:border-muted-foreground/30 hover:bg-accent/20"
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs text-foreground truncate">
                {displayName(node)}{node.proband ? " ★" : ""}
              </div>
              {(node.affected || node.carrier) && (
                <div className="text-xs" style={{ color: node.affected ? "hsl(var(--destructive))" : "hsl(var(--warning))" }}>
                  {node.affected ? "affected" : "carrier"}
                </div>
              )}
            </div>
            <span className="text-xs font-semibold flex-shrink-0 ml-2"
              style={{ color: figure ? textColor(figure.tier) : "hsl(var(--muted-foreground))" }}>
              {figure?.percent ?? "—"}
            </span>
          </button>
        ))}
      </div>
    </PanelSection>
  );
}
