/** Pedigrees: list, read, create, update and delete, plus importing and exporting .ppro files. */

import { apiCall, detectApiMode } from "../adapter";

export interface PedigreeSummary {
  id: number;
  title: string;
  patient_id: number | null;
  node_count: number;
  version_count: number;
  creator_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pedigree {
  id: number;
  title: string;
  patient_id: number | null;
  canvas_data: string | null;
  canvas_hash: string | null;
  notes: string | null;
  creator_key: string | null;
  creator_signature: string | null;
  created_at: string;
  updated_at: string;
}

/** A pedigree returned by an import. `duplicate` is true when it was already in the library. */
export interface PedigreeImportResult extends Pedigree {
  duplicate: boolean;
}

export interface CreatePedigreeInput {
  title: string;
  patient_id?: number | null;
  canvas_data?: string | null;
  canvas_hash?: string | null;
  notes?: string | null;
  creator_key: string;
  creator_signature?: string | null;
}

export function listPedigrees(patientId?: number, search?: string): Promise<PedigreeSummary[]> {
  return apiCall<PedigreeSummary[]>("list_pedigrees", {
    patient_id: patientId,
    search,
  });
}

export function getPedigree(id: number): Promise<Pedigree> {
  return apiCall<Pedigree>("get_pedigree", { id });
}

export function createPedigree(input: CreatePedigreeInput): Promise<Pedigree> {
  const mode = detectApiMode();
  if (mode === "tauri") {
    return apiCall<Pedigree>("create_pedigree", { input } as unknown as Record<string, unknown>);
  }
  return apiCall<Pedigree>("create_pedigree", input as unknown as Record<string, unknown>);
}

export function updatePedigree(id: number, input: Partial<CreatePedigreeInput>): Promise<Pedigree> {
  return apiCall<Pedigree>("update_pedigree", { id, input } as unknown as Record<string, unknown>);
}

export function deletePedigree(id: number): Promise<void> {
  return apiCall<void>("delete_pedigree", { id });
}

export function importPedigreeFromJson(jsonContent: string, importerKey: string): Promise<PedigreeImportResult> {
  return apiCall<PedigreeImportResult>("import_pedigree_from_json", { json_content: jsonContent, importer_key: importerKey });
}

/**
 * Exports a pedigree in .ppro format (JSON with provenance, version history, annotations).
 * Returns the JSON string suitable for saving to a .ppro file.
 */
export function exportPedigreePpro(pedigreeId: number, exporterKey: string): Promise<string> {
  return apiCall<string>("export_pedigree_ppro", { pedigree_id: pedigreeId, exporter_key: exporterKey });
}

/**
 * Imports a pedigree from a native .ppro JSON file.
 * Path A: Current program files produced by Pedigree PRO export.
 *
 * @param path Filesystem path to the .ppro file
 * @param importerKey The importer's Ed25519 public key
 */
export function importPedigreeNative(path: string, importerKey: string): Promise<PedigreeImportResult> {
  return apiCall<PedigreeImportResult>("import_pedigree_native", { path, importer_key: importerKey });
}
