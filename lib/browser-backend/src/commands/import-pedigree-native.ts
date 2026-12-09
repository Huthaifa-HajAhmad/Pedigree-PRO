import { exec, queryOne } from "../db/sql";
import { computeHash } from "@workspace/crypto";
import { canonicalJson, canvasHashCandidates } from "./canvas-hash";
import { get_pedigree, create_pedigree } from "./pedigreeCommands";
import { validatePproExport } from "./ppro-validate";
import { withTransaction } from "./types";
import type { PedigreeImportResult, PproPedigreeData, PproProvenance } from "./types";

function parseImportJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid .ppro import data: not valid JSON");
  }
}

/**
 * Returns the canvas JSON to store. When sanitising changed nothing, the original
 * bytes are kept, so `canvas_hash` and the creator signature still cover the
 * exact bytes on disk. A payload that was normalised instead (unknown fields,
 * wrong types) is stored sanitised and loses the signature.
 */
function canvasToStore(rawCanvas: unknown, sanitizedCanvas: unknown): string | null {
  if (!sanitizedCanvas) return null;
  const payloadIsUnchanged =
    rawCanvas !== undefined &&
    rawCanvas !== null &&
    canonicalJson(rawCanvas) === canonicalJson(sanitizedCanvas);
  return JSON.stringify(payloadIsUnchanged ? rawCanvas : sanitizedCanvas);
}

/**
 * Checks that the signed canvas hash describes the payload, then returns the hash
 * the creator signature covers. Throws when the file was tampered with.
 */
async function verifyCanvasProvenance(
  provenance: PproProvenance,
  claimed: string | null,
  candidates: string[]
): Promise<string> {
  const signature = provenance.creator_signature;
  const creatorKey = provenance.creator_key;

  if (claimed && signature && creatorKey) {
    // A signature makes the recorded hash authoritative, so it must be proven
    // to describe the payload before it is trusted. This is what detects a
    // canvas swapped underneath a valid signature.
    if (!candidates.includes(claimed)) {
      throw new Error(
        "Export integrity check failed: the pedigree canvas does not match its recorded hash"
      );
    }
    const { verifySignature } = await import("@workspace/crypto");
    const valid = await verifySignature(claimed, signature, creatorKey);
    if (!valid) {
      throw new Error("Export signature verification failed: the .ppro file may have been tampered with");
    }
    return claimed;
  }
  // No signature to verify: keep the recorded hash when present (provenance
  // display, duplicate detection), otherwise derive the canonical one.
  return claimed ?? candidates[0]!;
}

/** Returns the already-stored pedigree that has the same canvas, if there is one. */
function findDuplicatePedigree(candidates: string[]): PedigreeImportResult | null {
  const existing = queryOne<{ id: number }>(
    `SELECT id FROM pedigrees WHERE canvas_hash IN (${candidates.map(() => "?").join(", ")}) LIMIT 1`,
    candidates
  );
  return existing ? { ...get_pedigree({ id: existing.id }), duplicate: true } : null;
}

/**
 * The creator signature is carried over only when the stored canvas still hashes
 * to the signed value. The stored canvas is the sanitised one, which may not be
 * byte-identical to the signed payload; keeping the signature then would advertise
 * provenance that no longer covers the stored bytes.
 */
function isSignatureStillValid(
  provenance: PproProvenance,
  canvasStr: string | null,
  provenanceHash: string | null
): boolean {
  const sanitizedHash = canvasStr ? computeHash(canvasStr) : null;
  return !!provenance.creator_signature && !!sanitizedHash && sanitizedHash === provenanceHash;
}

function insertNodeAnnotations(pedigreeId: number, rows: PproPedigreeData["node_annotations"]): void {
  for (const ann of rows) {
    exec(
      "INSERT INTO pedigree_node_annotations (pedigree_id, node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes, affected_status, carrier_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))",
      [
        pedigreeId,
        ann.node_id ?? "",
        ann.hpo_terms ?? null,
        ann.omim_ids ?? null,
        ann.variant_hgvs ?? null,
        ann.test_results ?? null,
        ann.clinical_notes ?? null,
        ann.affected_status ?? "unknown",
        ann.carrier_status ?? "unknown",
      ]
    );
  }
}

function insertPhenotypes(pedigreeId: number, rows: PproPedigreeData["phenotypes"]): void {
  for (const ph of rows) {
    exec(
      "INSERT INTO pedigree_phenotypes (pedigree_id, condition_name, omim_id, hpo_terms, inheritance_mode, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))",
      [
        pedigreeId,
        ph.condition_name ?? "",
        ph.omim_id ?? null,
        ph.hpo_terms ?? null,
        ph.inheritance_mode ?? null,
        ph.notes ?? null,
      ]
    );
  }
}

function insertVersions(pedigreeId: number, rows: PproPedigreeData["version_history"]): void {
  for (const v of rows) {
    exec(
      "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data, canvas_hash, saver_key, saver_signature, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        pedigreeId,
        v.version_number,
        v.label ?? null,
        v.canvas_data,
        v.canvas_hash ?? null,
        v.saver_key ?? null,
        v.saver_signature ?? null,
        v.created_at ?? new Date().toISOString(),
      ]
    );
  }
}

/** Stores the pedigree and its child rows in one transaction. */
function storeImportedPedigree(
  ped: PproPedigreeData,
  provenance: PproProvenance,
  canvasStr: string | null,
  keepSignature: boolean,
  importerKey: string | null
): PedigreeImportResult {
  return withTransaction(() => {
    // The pedigree keeps the file's creator. The importer is recorded only in the activity log.
    const created = create_pedigree({
      title: ped.title,
      patient_id: null,
      canvas_data: canvasStr,
      notes: ped.notes ?? null,
      creator_key: provenance.creator_key,
      creator_signature: keepSignature ? provenance.creator_signature : null,
    });
    insertNodeAnnotations(created.id, ped.node_annotations ?? []);
    insertPhenotypes(created.id, ped.phenotypes ?? []);
    insertVersions(created.id, ped.version_history ?? []);
    exec(
      "INSERT INTO activity_log (action, subject, actor_key, timestamp) VALUES ('imported', ?, ?, datetime('now'))",
      [`${ped.title} (from .ppro)`, importerKey]
    );
    return { ...created, duplicate: false };
  });
}

export async function import_pedigree_native(args: {
  path: string;
  importer_key?: string;
}): Promise<PedigreeImportResult> {
  const parsedJson = parseImportJson(args.path);

  // Capture the payload exactly as the exporter serialised it. Hashes cover this
  // form, not the sanitised form we store, so integrity must be checked first.
  const rawCanvas = (parsedJson as { pedigree?: { canvas_data?: unknown } } | null)?.pedigree
    ?.canvas_data;

  const data = validatePproExport(parsedJson);
  const ped = data.pedigree!;
  const canvasStr = canvasToStore(rawCanvas, ped.canvas_data);

  let provenanceHash: string | null = null;
  if (canvasStr && rawCanvas !== undefined && rawCanvas !== null) {
    const candidates = canvasHashCandidates(rawCanvas);
    provenanceHash = await verifyCanvasProvenance(data.provenance, ped.canvas_hash, candidates);
    const duplicate = findDuplicatePedigree(candidates);
    if (duplicate) return duplicate;
  }

  const signatureStillValid = isSignatureStillValid(data.provenance, canvasStr, provenanceHash);
  return storeImportedPedigree(
    ped,
    data.provenance,
    canvasStr,
    signatureStillValid,
    args.importer_key ?? null
  );
}
