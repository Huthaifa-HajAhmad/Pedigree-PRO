import { Stethoscope } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { BulkGenotypeRows } from "./BulkGenotypeRows";
import { commonValue } from "./bulk-helpers";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Condition text and genotype rows that apply to every selected node. */
export function BulkConditionGenotypeSection({
  selectedNodes,
  genotypeRowsCount,
  setGenotypeRowsCount,
  onBulkUpdate,
}: {
  selectedNodes: PedigreeNode[];
  genotypeRowsCount: number;
  setGenotypeRowsCount: Dispatch<SetStateAction<number>>;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
}) {
  const commonCondition = commonValue(selectedNodes.map((n) => n.condition).filter(Boolean));

  return (
    <PanelSection title="Condition & Genotype" icon={<Stethoscope className="w-3.5 h-3.5" />}>
      <div className="space-y-3">
        <div>
          <label htmlFor="bulk-condition" className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Condition (all)</label>
          <input
            id="bulk-condition"
            placeholder="e.g. BRCA1, Lynch"
            aria-label="Condition"
            defaultValue={commonCondition}
            key={`cond-${commonCondition}`}
            className="w-full bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none transition-all duration-200"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onBulkUpdate({ condition: (e.target as HTMLInputElement).value || undefined });
              }
            }}
          />
          <div className="text-[9px] text-muted-foreground mt-1 opacity-60">Press Enter to apply</div>
        </div>

        <div className="space-y-3.5 pt-1">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-medium">Genotypes (all)</span>
          <BulkGenotypeRows
            selectedNodes={selectedNodes}
            rowsCount={genotypeRowsCount}
            setRowsCount={setGenotypeRowsCount}
            onBulkUpdate={onBulkUpdate}
          />
        </div>
      </div>
    </PanelSection>
  );
}
