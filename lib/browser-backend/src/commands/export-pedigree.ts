import { query } from "../db/sql";
import { get_pedigree } from "./pedigreeCommands";
import type { PproExport, PproVersionEntry } from "./types";

export function export_pedigree_ppro(args: {
  pedigree_id: number;
  exporter_key: string;
}): string {
  const ped = get_pedigree({ id: args.pedigree_id });

  const canvas_data = ped.canvas_data ? JSON.parse(ped.canvas_data) : null;

  const versions = query<PproVersionEntry>(
    "SELECT version_number, label, canvas_data, canvas_hash, saver_key, saver_signature, created_at FROM pedigree_versions WHERE pedigree_id = ? ORDER BY version_number ASC",
    [args.pedigree_id]
  );

  const nodeAnnotations = query<Record<string, unknown>>(
    "SELECT node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes, affected_status, carrier_status FROM pedigree_node_annotations WHERE pedigree_id = ?",
    [args.pedigree_id]
  );

  const phenotypes = query<Record<string, unknown>>(
    "SELECT condition_name, omim_id, hpo_terms, inheritance_mode, notes FROM pedigree_phenotypes WHERE pedigree_id = ?",
    [args.pedigree_id]
  );

  const exportDoc: PproExport = {
    format_version: "1.0",
    export_type: "pedigree",
    pedigree: {
      title: ped.title,
      canvas_data,
      canvas_hash: ped.canvas_hash,
      notes: ped.notes,
      node_annotations: nodeAnnotations,
      phenotypes,
      version_history: versions,
    },
    provenance: {
      creator_key: ped.creator_key ?? "",
      creator_signature: ped.creator_signature ?? null,
      exported_at: new Date().toISOString(),
      exported_by_key: args.exporter_key,
      export_signature: null,
    },
  };

  return JSON.stringify(exportDoc, null, 2);
}
