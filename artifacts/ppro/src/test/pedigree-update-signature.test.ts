import { describe, it, expect, beforeAll } from "vitest";
import {
  create_pedigree,
  get_pedigree,
  update_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { export_pedigree_ppro } from "../../../../lib/browser-backend/src/commands/export-pedigree";
import { import_pedigree_native } from "../../../../lib/browser-backend/src/commands/import-pedigree-native";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import {
  computeHash,
  generateEd25519Keypair,
  signData,
  verifySignature,
} from "../../../../lib/crypto/src/index";

/**
 * Builds a canvas whose content depends on `tag`. Each test uses its own tag, so the
 * importer's duplicate lookup (by canvas hash) never matches a pedigree from another test.
 */
function canvasFor(tag: string, nodeType: "male" | "female" = "male"): string {
  return JSON.stringify({
    nodes: [{ id: "n1", type: nodeType, x: 100, y: 100, label: tag }],
    edges: [],
    annotations: [],
  });
}

/**
 * A pedigree's creator signature signs the canvas hash. Once the canvas changes,
 * the old signature describes a different canvas, so it must not be kept.
 */
describe("update_pedigree keeps the creator signature honest", () => {
  let creator: { publicKey: string; privateKey: string };
  let stranger: { publicKey: string; privateKey: string };

  beforeAll(async () => {
    await initDb();
    creator = await generateEd25519Keypair();
    stranger = await generateEd25519Keypair();
  });

  async function createSigned(tag: string): Promise<{ id: number; canvas: string; signature: string }> {
    const canvas = canvasFor(tag);
    const signature = await signData(computeHash(canvas), creator.privateKey);
    const pedigree = create_pedigree({
      title: tag,
      canvas_data: canvas,
      creator_key: creator.publicKey,
      creator_signature: signature,
    });
    return { id: pedigree.id, canvas, signature };
  }

  it("stores a fresh signature from the creator when the canvas changes", async () => {
    const { id } = await createSigned("fresh");
    const edited = canvasFor("fresh", "female");
    const freshSignature = await signData(computeHash(edited), creator.privateKey);

    const updated = await update_pedigree({
      id,
      input: { canvas_data: edited, creator_signature: freshSignature },
    });

    expect(updated.canvas_hash).toBe(computeHash(edited));
    expect(updated.creator_signature).toBe(freshSignature);
  });

  it("clears the old signature when the canvas changes without a fresh one", async () => {
    const { id } = await createSigned("no-fresh");

    const updated = await update_pedigree({ id, input: { canvas_data: canvasFor("no-fresh", "female") } });

    expect(updated.creator_signature).toBeNull();
  });

  it("drops a supplied signature that does not verify for the creator key", async () => {
    const { id } = await createSigned("wrong-signer");
    const edited = canvasFor("wrong-signer", "female");
    const strangerSignature = await signData(computeHash(edited), stranger.privateKey);

    const updated = await update_pedigree({
      id,
      input: { canvas_data: edited, creator_signature: strangerSignature },
    });

    expect(updated.creator_signature).toBeNull();
  });

  it("keeps the existing signature when only the title changes", async () => {
    const { id, canvas, signature } = await createSigned("rename-only");

    const updated = await update_pedigree({ id, input: { title: "Renamed" } });

    expect(updated.title).toBe("Renamed");
    expect(updated.canvas_data).toBe(canvas);
    expect(updated.creator_signature).toBe(signature);
  });

  it("exports an edited, re-signed pedigree whose signature verifies on import", async () => {
    const { id } = await createSigned("re-signed");
    const edited = canvasFor("re-signed", "female");
    const freshSignature = await signData(computeHash(edited), creator.privateKey);
    await update_pedigree({
      id,
      input: { canvas_data: edited, creator_signature: freshSignature },
    });

    const file = JSON.parse(export_pedigree_ppro({ pedigree_id: id, exporter_key: creator.publicKey }));
    expect(file.provenance.creator_signature).toBe(freshSignature);
    expect(await verifySignature(file.pedigree.canvas_hash, freshSignature, creator.publicKey)).toBe(true);

    const imported = await import_pedigree_native({ path: JSON.stringify(file) });
    expect(imported.creator_signature).toBe(freshSignature);
  });

  it("exports an edited pedigree without a fresh signature as unsigned, not tampered", async () => {
    const { id } = await createSigned("unsigned-edit");
    await update_pedigree({ id, input: { canvas_data: canvasFor("unsigned-edit", "female") } });

    const file = JSON.parse(export_pedigree_ppro({ pedigree_id: id, exporter_key: creator.publicKey }));
    expect(file.provenance.creator_signature).toBeNull();

    const imported = await import_pedigree_native({ path: JSON.stringify(file) });
    expect(imported.creator_signature).toBeNull();
    expect(get_pedigree({ id }).creator_signature).toBeNull();
  });
});
