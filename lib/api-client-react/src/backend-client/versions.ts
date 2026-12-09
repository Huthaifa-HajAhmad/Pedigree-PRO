/** Saved versions of a pedigree: list, read, save, restore and delete. */

import { apiCall } from "../adapter";
import type { Pedigree } from "./pedigrees";

/** A saved version without its canvas. Lists return these. */
export interface PedigreeVersionSummary {
  id: number;
  pedigree_id: number;
  version_number: number;
  label: string | null;
  canvas_hash: string | null;
  thumbnail: string | null;
  saver_key: string | null;
  saver_signature: string | null;
  nodes_count?: number | null;
  couple_count?: number | null;
  created_at: string;
}

/** A saved version with its canvas. Fetch one with `getVersion` when it is needed. */
export interface PedigreeVersion extends PedigreeVersionSummary {
  canvas_data: string;
}

export interface SaveVersionInput {
  label?: string | null;
  canvas_data: string;
  canvas_hash?: string | null;
  thumbnail?: string | null;
  saver_key: string;
  saver_signature?: string | null;
}

export function listVersions(pedigreeId: number): Promise<PedigreeVersionSummary[]> {
  return apiCall<PedigreeVersionSummary[]>("list_versions", { pedigree_id: pedigreeId });
}

export function getVersion(pedigreeId: number, versionId: number): Promise<PedigreeVersion> {
  return apiCall<PedigreeVersion>("get_version", { pedigree_id: pedigreeId, version_id: versionId });
}

export function saveVersion(pedigreeId: number, input: SaveVersionInput): Promise<PedigreeVersion> {
  return apiCall<PedigreeVersion>("save_version", { pedigree_id: pedigreeId, input } as unknown as Record<string, unknown>);
}

/** Restores a saved canvas. Pass a fresh creator signature for the restored canvas to keep one. */
export function restoreVersion(
  pedigreeId: number,
  versionId: number,
  creatorSignature?: string | null
): Promise<Pedigree> {
  return apiCall<Pedigree>("restore_version", {
    pedigree_id: pedigreeId,
    version_id: versionId,
    creator_signature: creatorSignature ?? null,
  });
}

export function deleteVersion(pedigreeId: number, versionId: number): Promise<{ deleted: boolean }> {
  return apiCall<{ deleted: boolean }>("delete_version", { pedigree_id: pedigreeId, version_id: versionId });
}
