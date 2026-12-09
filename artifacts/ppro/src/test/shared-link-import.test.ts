import { describe, it, expect, beforeAll } from "vitest";
import {
  create_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { export_pedigree_ppro } from "../../../../lib/browser-backend/src/commands/export-pedigree";
import { decode_shared_pedigree } from "../../../../lib/browser-backend/src/commands/sharing/decode-shared";
import { import_shared } from "../../../../lib/browser-backend/src/commands/sharing/import-shared";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import {
  bytesToBase64url,
  encryptAesGcm,
  generateSymmetricKey,
} from "../../../../lib/crypto/src/index";

/**
 * An offline share link carries its payload token and key in the URL fragment,
 * e.g. `/share/<short code>#token=<token>&key=<key>`. A recipient on another
 * device does not have the short code in their local database, so the fragment
 * is the only source of the token.
 */
describe("offline share links opened without the sender's local database", () => {
  const SHORT_CODE = "Xq7Lm2Pa";
  let pedigreeId: number;
  let symKey: Uint8Array;
  let token: string;
  let keyFragment: string;

  beforeAll(async () => {
    await initDb();
    pedigreeId = create_pedigree({
      title: "Offline Share Pedigree",
      canvas_data: JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 10, y: 10 }], edges: [], annotations: [] }),
      creator_key: "anonymous",
    }).id;

    symKey = generateSymmetricKey();
    const pproJson = export_pedigree_ppro({ pedigree_id: pedigreeId, exporter_key: "anonymous" });
    const { ciphertext, nonce } = await encryptAesGcm(pproJson, symKey);
    const payload = JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext });
    token = bytesToBase64url(new TextEncoder().encode(payload));
    keyFragment = bytesToBase64url(symKey);
  });

  it("decodes the pedigree from the token in the fragment when the short code is unknown", async () => {
    const view = await decode_shared_pedigree({
      share_token: SHORT_CODE,
      fallback_token: `token=${token}&key=${keyFragment}`,
    });

    expect(view.encrypted).toBe(false);
    expect(view.decryptError).toBeUndefined();
    expect(view.title).toBe("Offline Share Pedigree");
  });

  it("imports the pedigree from the token in the fragment when the short code is unknown", async () => {
    const imported = await import_shared({
      share_token: SHORT_CODE,
      fallback_token: `token=${token}&key=${keyFragment}`,
    });

    expect(imported.title).toBe("Offline Share Pedigree");
  });

  it("reports a clear wrong-key error when the fragment key does not match", async () => {
    const wrongKey = bytesToBase64url(generateSymmetricKey());
    const view = await decode_shared_pedigree({
      share_token: SHORT_CODE,
      fallback_token: `token=${token}&key=${wrongKey}`,
    });

    expect(view.encrypted).toBe(true);
    expect(view.decryptError).toMatch(/key is wrong or missing/);
    expect(view.decryptError).not.toMatch(/unable to decode/);
  });

  it("does not show the raw encrypted envelope when no key is given", async () => {
    const view = await decode_shared_pedigree({
      share_token: SHORT_CODE,
      fallback_token: `token=${token}`,
    });

    expect(view.encrypted).toBe(true);
    expect(view.title).toBe("");
    expect(view.decryptError).toMatch(/key is wrong or missing/);
  });

  it("import reports the wrong key, not an 'unable to decode' error", async () => {
    const wrongKey = bytesToBase64url(generateSymmetricKey());

    await expect(
      import_shared({ share_token: SHORT_CODE, fallback_token: `token=${token}&key=${wrongKey}` })
    ).rejects.toThrow(/key is wrong or missing/);
  });
});
