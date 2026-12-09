import { Dna } from "lucide-react";
import { NodeQuadrantShadingSection } from "../NodeQuadrantShadingSection";
import { ConditionField } from "./ConditionField";
import { GenotypeFields } from "./GenotypeFields";
import { NodeColorField, SecondaryColorField } from "./NodeColorFields";
import { PhenotypeField } from "./PhenotypeField";
import { SexButtons } from "./SexButtons";
import { ShadingFields } from "./ShadingFields";
import { StatusFlags } from "./StatusFlags";
import type { GenotypeRowsState } from "./use-genotype-rows";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Sex, phenotype, status, colours, shading, phenotype label and genotype rows of the selected node. */
export function TypeStatusSection({
  node,
  onUpdateSelectedNode,
  genotypeRows,
}: {
  node: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  genotypeRows: GenotypeRowsState;
}) {
  const isDualShading = ["left-half", "right-half", "top-half", "bottom-half"].includes(node.shading ?? "");
  const isQuadrantShading = node.shading === "quadrant" || Boolean(node.shading?.startsWith("q") || node.shading?.includes(","));
  return (
    <PanelSection title="Type & Status" icon={<Dna className="w-3 h-3" />}>
      <div className="space-y-4">
        <SexButtons type={node.type} onUpdateSelectedNode={onUpdateSelectedNode} />

        <PhenotypeField node={node} onUpdateSelectedNode={onUpdateSelectedNode} />

        <StatusFlags node={node} onUpdateSelectedNode={onUpdateSelectedNode} />

        <NodeColorField node={node} onUpdateSelectedNode={onUpdateSelectedNode} />

        {isDualShading && <SecondaryColorField node={node} onUpdateSelectedNode={onUpdateSelectedNode} />}

        <ShadingFields node={node} onUpdateSelectedNode={onUpdateSelectedNode} />

        {isQuadrantShading && <NodeQuadrantShadingSection singleSelected={node} onUpdateSelectedNode={onUpdateSelectedNode} />}

        {(node.shading || node.affected) && <ConditionField node={node} onUpdateSelectedNode={onUpdateSelectedNode} />}

        <GenotypeFields
          node={node}
          rowsCount={genotypeRows.rowsCount}
          setRowsCount={genotypeRows.setRowsCount}
          pendingFocus={genotypeRows.pendingFocus}
          onUpdateSelectedNode={onUpdateSelectedNode}
        />
      </div>
    </PanelSection>
  );
}
