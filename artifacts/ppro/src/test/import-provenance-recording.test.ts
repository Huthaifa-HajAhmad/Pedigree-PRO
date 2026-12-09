import { describe, it, expect, beforeAll } from "vitest";
import {
  create_pedigree,
  delete_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { export_pedigree_ppro } from "../../../../lib/browser-backend/src/commands/export-pedigree";
import { import_pedigree_native } from "../../../../lib/browser-backend/src/commands/import-pedigree-native";
import { import_shared } from "../../../../lib/browser-backend/src/commands/sharing/import-shared";
import { get_recent_activity } from "../../../../lib/browser-backend/src/commands/auditCommands";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import {
  bytesToBase64url,
  computeHash,
  encryptAesGcm,
  generateEd25519Keypair,
  generateSymmetricKey,
  signData,
} from "../../../../lib/crypto/src/index";

const IMPORTER_KEY = "local-profile-public-key";
const SHORT_CODE = "Pv3Kd8Qz";

/**
 * Builds a signed .ppro export from a pedigree that is then deleted, so the
 * import is not mistaken for a duplicate of the source pedigree.
 */
async function signedExport(title: string) {
  const creator = await generateEd25519Keypair();
  // Every field the exporter keeps is present, so the canvas is stored exactly as signed.
  const canvas = JSON.stringify({
    nodes: [{
      id: "n1", type: "male", affected: false, carrier: false, deceased: false, proband: true,
      label: `${title}-${Math.random()}`, age: "34", x: 100, y: 100,
    }],
    edges: [],
    annotations: [],
  });
  const source = create_pedigree({
    title,
    canvas_data: canvas,
    creator_key: creator.publicKey,
    creator_signature: await signData(computeHash(canvas), creator.privateKey),
  });
  const text = export_pedigree_ppro({ pedigree_id: source.id, exporter_key: creator.publicKey });
  delete_pedigree({ id: source.id });
  return { creatorKey: creator.publicKey, text };
}

describe("checked .ppro import records the file's creator and the importer separately", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("keeps the file's creator and logs the importer as the actor of an 'imported' entry", async () => {
    const exported = await signedExport("Import recording");

    const imported = await import_pedigree_native({ path: exported.text, importer_key: IMPORTER_KEY });

    expect(imported.creator_key).toBe(exported.creatorKey);
    expect(imported.creator_key).not.toBe(IMPORTER_KEY);
    expect(imported.creator_signature).not.toBeNull();
    const entry = get_recent_activity({ limit: 100 }).find(
      (a) => a.action === "imported" && a.subject === "Import recording (from .ppro)"
    );
    expect(entry?.actor_key).toBe(IMPORTER_KEY);
  });

  it("does the same for a share link: the file's creator is kept and the importer is logged", async () => {
    const exported = await signedExport("Shared recording");
    const symKey = generateSymmetricKey();
    const { ciphertext, nonce } = await encryptAesGcm(exported.text, symKey);
    const token = bytesToBase64url(
      new TextEncoder().encode(JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext }))
    );

    const imported = await import_shared({
      share_token: SHORT_CODE,
      fallback_token: `token=${token}&key=${bytesToBase64url(symKey)}`,
      importer_key: IMPORTER_KEY,
    });

    expect(imported.creator_key).toBe(exported.creatorKey);
    const entry = get_recent_activity({ limit: 100 }).find(
      (a) => a.action === "imported" && a.subject === "Shared recording (from .ppro)"
    );
    expect(entry?.actor_key).toBe(IMPORTER_KEY);
  });
});
