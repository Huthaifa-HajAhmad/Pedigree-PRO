import type { Dispatch, RefObject, SetStateAction } from "react";
import { GenotypeField } from "../GenotypeControls";
import { genotypeFieldsFrom, genotypeRowValues } from "./genotype-list";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The genotype rows: the first row, the optional second row, and any extra rows. */
export function GenotypeFields({
  node,
  rowsCount,
  setRowsCount,
  pendingFocus,
  onUpdateSelectedNode,
}: {
  node: PedigreeNode;
  rowsCount: number;
  setRowsCount: Dispatch<SetStateAction<number>>;
  pendingFocus: RefObject<number | null>;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  const rows = genotypeRowValues(node, rowsCount);
  const saveRows = (next: string[]) => onUpdateSelectedNode(genotypeFieldsFrom(next));

  return (
    <div className="space-y-4 pt-1">
      <div className="space-y-3">
        {rows.slice(0, rowsCount).map((gVal, idx) => (
          <div key={idx} className="animate-in fade-in slide-in-from-top-1 duration-200">
            <GenotypeField
              inputId={`prop-node-genotype-${idx}`}
              label={idx === 0 ? "Genotype" : `Row ${idx + 1}`}
              value={gVal}
              onChange={(next) => saveRows(rows.map((v, i) => (i === idx ? next : v)))}
              onAdd={idx === 0 ? () => {
                pendingFocus.current = rowsCount;
                setRowsCount(prev => prev + 1);
              } : undefined}
              onRemove={idx > 0 ? () => {
                saveRows(rows.filter((_, i) => i !== idx));
                setRowsCount(prev => Math.max(1, prev - 1));
              } : undefined}
              showHemizygous={node.type !== "female"}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
