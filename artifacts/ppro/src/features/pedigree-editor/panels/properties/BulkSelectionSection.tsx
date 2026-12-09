import { Users } from "lucide-react";
import { useState } from "react";
import { BulkAlignSection } from "./bulk-selection/BulkAlignSection";
import { BulkConditionGenotypeSection } from "./bulk-selection/BulkConditionGenotypeSection";
import { BulkStatusSection } from "./bulk-selection/BulkStatusSection";
import { RelationshipSections, type RelationshipSectionsProps } from "./bulk-selection/RelationshipSections";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type BulkSelectionSectionProps = RelationshipSectionsProps & {
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
  onDeleteSelected: () => void;
  onAlignSelected: (axis: "x" | "y") => void;
  onDistributeSelected: (axis: "x" | "y") => void;
};

export function BulkSelectionSection(props: BulkSelectionSectionProps) {
  const { selectedIds, canvasNodes, onUpdateSelectedNode, onBulkUpdate, onDeleteSelected, onAlignSelected, onDistributeSelected } = props;
  // Kept here, outside the panel shell, so the row count survives a change of selection as before.
  const [genotypeRowsCount, setGenotypeRowsCount] = useState(1);

  const selectedNodes = Array.from(selectedIds).map(id => canvasNodes.find(n => n.id === id)).filter(Boolean) as PedigreeNode[];

  return (
    <PanelShell key={`bulk-${Array.from(selectedIds).sort().join(",")}`} title={`${selectedIds.size} Nodes`} icon={<Users className="w-3.5 h-3.5" />} width="w-full">
      <BulkStatusSection
        selectedIds={selectedIds}
        selectedNodes={selectedNodes}
        onUpdateSelectedNode={onUpdateSelectedNode}
        onBulkUpdate={onBulkUpdate}
      />

      <BulkAlignSection selectedIds={selectedIds} onAlignSelected={onAlignSelected} onDistributeSelected={onDistributeSelected} />

      <BulkConditionGenotypeSection
        selectedNodes={selectedNodes}
        genotypeRowsCount={genotypeRowsCount}
        setGenotypeRowsCount={setGenotypeRowsCount}
        onBulkUpdate={onBulkUpdate}
      />

      <RelationshipSections {...props} />

      {/* Bulk delete */}
      <button type="button" data-testid="button-bulk-delete" onClick={onDeleteSelected}
        className="w-full py-1.5 text-xs border border-destructive/40 rounded-lg text-destructive/90 hover:bg-destructive/10 hover:border-destructive/60 transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
        Delete {selectedIds.size} Nodes
      </button>
    </PanelShell>
  );
}
