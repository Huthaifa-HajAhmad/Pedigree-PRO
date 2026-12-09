import type { Dispatch, SetStateAction } from "react";
import { GenotypeField } from "../GenotypeControls";
import { commonValue } from "./bulk-helpers";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The genotype rows of one node: the first row, the second row, then any extra rows. */
function rowsOf(node: PedigreeNode): string[] {
  return [node.genotype ?? "", node.genotype2 ?? "", ...(node.additionalGenotypes ?? [])];
}

/** Turns genotype rows back into the three stored fields. Extra rows are kept as a whole unless every one of them is blank. */
function fieldsFromRows(rows: string[]) {
  const genotype = rows[0] || undefined;
  const genotype2 = rows[1] || undefined;
  const additionalGenotypes = rows.slice(2).filter(Boolean).length > 0 ? rows.slice(2) : undefined;
  return { genotype, genotype2, additionalGenotypes };
}

/** The genotype text shared by every selected node at this row, or "" when they differ. */
function commonGenotypeAt(nodes: PedigreeNode[], rowIdx: number): string {
  return commonValue(nodes.map((n) => {
    const value = rowIdx === 0 ? n.genotype : rowIdx === 1 ? n.genotype2 : n.additionalGenotypes?.[rowIdx - 2];
    return value || "";
  }));
}

/** Genotype rows that edit the same row on every selected node at once. */
export function BulkGenotypeRows({
  selectedNodes,
  rowsCount,
  setRowsCount,
  onBulkUpdate,
}: {
  selectedNodes: PedigreeNode[];
  rowsCount: number;
  setRowsCount: Dispatch<SetStateAction<number>>;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
}) {
  const handleChange = (rowIdx: number, val: string) => {
    onBulkUpdate((node) => {
      const rows = rowsOf(node);
      while (rows.length <= rowIdx) {
        rows.push("");
      }
      rows[rowIdx] = val;
      return fieldsFromRows(rows);
    });
  };

  const handleRemove = (rowIdx: number) => {
    onBulkUpdate((node) => {
      const rows = rowsOf(node);
      rows.splice(rowIdx, 1);
      return fieldsFromRows(rows);
    });
    setRowsCount((prev) => Math.max(1, prev - 1));
  };

  return (
    <div className="space-y-3">
      {Array.from({ length: rowsCount }).map((_, idx) => (
        <div key={idx} className="animate-in fade-in slide-in-from-top-1 duration-200">
          <GenotypeField
            inputId={`bulk-genotype-${idx}`}
            label={idx === 0 ? "Genotype" : `Row ${idx + 1}`}
            value={commonGenotypeAt(selectedNodes, idx)}
            mode="commit"
            onChange={(next) => handleChange(idx, next)}
            onAdd={idx === 0 ? () => setRowsCount((prev) => prev + 1) : undefined}
            onRemove={idx > 0 ? () => handleRemove(idx) : undefined}
          />
        </div>
      ))}
    </div>
  );
}
