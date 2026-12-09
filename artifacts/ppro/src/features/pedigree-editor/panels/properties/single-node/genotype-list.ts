import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The text for each genotype row: the stored genotypes, padded with blank rows up to `rowsCount`. */
export function genotypeRowValues(node: PedigreeNode, rowsCount: number): string[] {
  const rows = [node.genotype ?? "", node.genotype2 ?? ""];
  if (node.additionalGenotypes) {
    rows.push(...node.additionalGenotypes);
  }
  while (rows.length < rowsCount) {
    rows.push("");
  }
  return rows;
}

/**
 * Turns the genotype rows shown in the panel into the three fields a node stores:
 * the first row, the second row, and any extra rows. Empty rows are saved as undefined.
 */
export function genotypeFieldsFrom(rows: string[]) {
  const genotype = rows[0] || undefined;
  const genotype2 = rows[1] || undefined;
  const additionalGenotypes = rows.slice(2).length > 0 ? rows.slice(2) : undefined;
  return { genotype, genotype2, additionalGenotypes };
}
