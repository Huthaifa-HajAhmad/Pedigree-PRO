import { PhenotypeStatusControl } from "../PhenotypeStatusControl";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { affectedFromStatus, type PhenotypeStatus } from "@/lib/risk-phenotype";

/** Phenotype status picker. Choosing a status also sets the node's affected flag. */
export function PhenotypeField({
  node,
  onUpdateSelectedNode,
}: {
  node: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  const applyPhenotype = (phenotypeStatus: PhenotypeStatus | undefined) => {
    // Clearing the status leaves the older affected flag alone; only a chosen status sets it.
    if (phenotypeStatus === undefined) {
      onUpdateSelectedNode({ phenotypeStatus: undefined });
      return;
    }
    const upd: Partial<PedigreeNode> = { phenotypeStatus, affected: affectedFromStatus(phenotypeStatus) };
    if (phenotypeStatus !== "affected") {
      upd.shading = undefined;
    }
    onUpdateSelectedNode(upd);
  };

  return <PhenotypeStatusControl value={node.phenotypeStatus} onChange={applyPhenotype} />;
}
