import { Trash2, User } from "lucide-react";
import { AnnotationsSection } from "./single-node/AnnotationsSection";
import { BasicInfoSection } from "./single-node/BasicInfoSection";
import { ClinicalNotesSection } from "./single-node/ClinicalNotesSection";
import { TypeStatusSection } from "./single-node/TypeStatusSection";
import { useGenotypeRows } from "./single-node/use-genotype-rows";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import type { PedigreeNode, PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

type SingleNodeSectionProps = {
  singleSelected: PedigreeNode;
  canvasAnnotations: PedigreeAnnotation[];
  selectedAnnotationId: string | null;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onDeleteSelected: () => void;
  onAddAnnotation: (nodeId: string) => void;
  onUpdateAnnotation: (annId: string, updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: (annId: string) => void;
  onSelectAnnotation: (annId: string | null) => void;
  onReorderAnnotations?: (annId: string, direction: "up" | "down") => void;
};

export function SingleNodeSection({
  singleSelected,
  canvasAnnotations,
  selectedAnnotationId,
  onUpdateSelectedNode,
  onDeleteSelected,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onSelectAnnotation,
  onReorderAnnotations,
}: SingleNodeSectionProps) {
  const genotypeRows = useGenotypeRows(singleSelected);

  return (
    <PanelShell key={`single-${singleSelected.id}`} title={`${singleSelected.type}`} icon={<User className="w-3.5 h-3.5" />} width="w-full">
      <BasicInfoSection node={singleSelected} onUpdateSelectedNode={onUpdateSelectedNode} />

      <TypeStatusSection node={singleSelected} onUpdateSelectedNode={onUpdateSelectedNode} genotypeRows={genotypeRows} />

      <AnnotationsSection
        nodeId={singleSelected.id}
        canvasAnnotations={canvasAnnotations}
        selectedAnnotationId={selectedAnnotationId}
        onAddAnnotation={onAddAnnotation}
        onUpdateAnnotation={onUpdateAnnotation}
        onDeleteAnnotation={onDeleteAnnotation}
        onSelectAnnotation={onSelectAnnotation}
        onReorderAnnotations={onReorderAnnotations}
      />

      <ClinicalNotesSection notes={singleSelected.notes} onChange={(notes) => onUpdateSelectedNode({ notes })} />

      {/* Delete */}
      <button type="button" data-testid="button-delete-node" onClick={onDeleteSelected}
        className="w-full py-1.5 text-xs border border-destructive/40 rounded-lg text-destructive/90 hover:bg-destructive/10 hover:border-destructive/60 transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
        <Trash2 className="w-3 h-3 inline mr-1" /> Delete Node
      </button>
    </PanelShell>
  );
}
