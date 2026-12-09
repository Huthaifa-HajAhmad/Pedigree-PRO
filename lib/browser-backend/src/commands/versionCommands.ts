import { exec, query, queryOne, lastInsertRowId } from "../db/sql";
import { computeHash } from "@workspace/crypto";
import { get_pedigree, creatorSignatureAfterUpdate } from "./pedigreeCommands";
import type { PedigreeVersion, PedigreeVersionSummary, SaveVersionInput, Pedigree } from "./types";
import { countNodesAndCouples } from "../version-counts";

/** Every version column except `canvas_data`, so list rows stay small. */
const SUMMARY_COLUMNS =
  "id, pedigree_id, version_number, label, canvas_hash, thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at";

export function list_versions(args: { pedigree_id: number }): PedigreeVersionSummary[] {
  return query<PedigreeVersionSummary>(
    `SELECT ${SUMMARY_COLUMNS} FROM pedigree_versions WHERE pedigree_id = ? ORDER BY version_number DESC`,
    [args.pedigree_id]
  );
}

export function get_version(args: { pedigree_id: number; version_id: number }): PedigreeVersion {
  const version = queryOne<PedigreeVersion>(
    "SELECT id, pedigree_id, version_number, label, canvas_data, canvas_hash, thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at FROM pedigree_versions WHERE id = ? AND pedigree_id = ?",
    [args.version_id, args.pedigree_id]
  );
  if (!version) throw new Error("Version not found");
  return version;
}

export function save_version(args: {
  pedigree_id: number;
  input: SaveVersionInput;
}): PedigreeVersion {
  const lastVersion = queryOne<{ max_version: number }>(
    "SELECT MAX(version_number) as max_version FROM pedigree_versions WHERE pedigree_id = ?",
    [args.pedigree_id]
  );
  const nextVersion = (lastVersion?.max_version ?? 0) + 1;
  const canvas_hash = computeHash(args.input.canvas_data);

  const { nodes: nodes_count, couples: couple_count } = countNodesAndCouples(args.input.canvas_data);

  exec(
    "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data, canvas_hash, thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))",
    [
      args.pedigree_id,
      nextVersion,
      args.input.label ?? null,
      args.input.canvas_data,
      canvas_hash,
      args.input.thumbnail ?? null,
      args.input.saver_key,
      args.input.saver_signature ?? null,
      nodes_count,
      couple_count,
    ]
  );

  const id = lastInsertRowId();
  const version = queryOne<PedigreeVersion>(
    "SELECT id, pedigree_id, version_number, label, canvas_data, canvas_hash, thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at FROM pedigree_versions WHERE id = ?",
    [id]
  );
  if (!version) throw new Error("Failed to retrieve saved version");
  return version;
}

/**
 * Puts a saved canvas back into the pedigree.
 * The creator signature follows the same rule as update_pedigree: the old one is
 * kept when the canvas is unchanged. A changed canvas keeps the `creator_signature`
 * the caller supplies only if it verifies for the restored canvas. Otherwise it is cleared.
 */
export async function restore_version(args: {
  pedigree_id: number;
  version_id: number;
  creator_signature?: string | null;
}): Promise<Pedigree> {
  const version = get_version(args);
  const existing = get_pedigree({ id: args.pedigree_id });
  const canvas_hash = computeHash(version.canvas_data);
  // Verification is async, so it runs before the write.
  const creator_signature = await creatorSignatureAfterUpdate(existing, canvas_hash, args.creator_signature);
  exec(
    "UPDATE pedigrees SET canvas_data = ?, canvas_hash = ?, creator_signature = ?, updated_at = datetime('now') WHERE id = ?",
    [version.canvas_data, canvas_hash, creator_signature, args.pedigree_id]
  );

  return get_pedigree({ id: args.pedigree_id });
}

export function delete_version(args: {
  pedigree_id: number;
  version_id: number;
}): { deleted: boolean } {
  exec(
    "DELETE FROM pedigree_versions WHERE id = ? AND pedigree_id = ?",
    [args.version_id, args.pedigree_id]
  );
  // `changes()` is the number of rows the last DELETE removed, the same count the desktop build uses.
  const removed = queryOne<{ changed: number }>("SELECT changes() AS changed");
  return { deleted: (removed?.changed ?? 0) > 0 };
}
