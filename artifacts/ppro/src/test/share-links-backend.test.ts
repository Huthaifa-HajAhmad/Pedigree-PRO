import {
  create_pedigree,
  decode_shared_pedigree,
  delete_pedigree,
  export_pedigree_ppro,
  import_pedigree_native,
  import_shared,
  initDb,
  log_share_event,
  save_version,
  share_pedigree,
  compressString,
} from "@workspace/browser-backend";
import {
  bytesToBase64url,
  computeHash,
  encryptAesGcm,
  generateEd25519Keypair,
  generateSymmetricKey,
  signData,
} from "@workspace/crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "../../../../lib/browser-backend/src/db";

function canvasWith(label: string): string {
  return JSON.stringify({
    nodes: [
      {
        id: "n1",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label,
        age: "30",
        x: 100,
        y: 100,
      },
    ],
    edges: [],
    annotations: [],
  });
}

function makePedigree(title: string) {
  const ped = create_pedigree({ title, canvas_data: canvasWith(title), creator_key: "creator" });
  save_version({
    pedigree_id: ped.id,
    input: { label: "Old draft", canvas_data: canvasWith(`${title} old`), saver_key: "creator" },
  });
  return ped;
}

const sender = { exporter_key: "sender-key", sender_name: "Dr. Ada Example" };

beforeAll(async () => {
  await initDb();
});

describe("what a share contains", () => {
  it("leaves out earlier versions unless the sender asks for them", () => {
    const ped = makePedigree("Versions");
    const plain = JSON.parse(share_pedigree({ pedigree_id: ped.id, ...sender }));
    const full = JSON.parse(share_pedigree({ pedigree_id: ped.id, ...sender, include_versions: true }));

    expect(plain.pedigree.version_history).toEqual([]);
    expect(JSON.stringify(plain)).not.toContain("Versions old");
    expect(full.pedigree.version_history).toHaveLength(1);
  });

  it("names the sender and puts the sender's key in exported_by_key", () => {
    const ped = makePedigree("Sender");
    const { provenance } = JSON.parse(share_pedigree({ pedigree_id: ped.id, ...sender }));
    expect(provenance.exported_by_key).toBe("sender-key");
    expect(provenance.exported_by_name).toBe("Dr. Ada Example");
  });

  it("does not change a normal .ppro export", () => {
    const ped = makePedigree("File");
    const file = JSON.parse(export_pedigree_ppro({ pedigree_id: ped.id, exporter_key: "me" }));
    expect(file.pedigree.version_history).toHaveLength(1);
    expect(file.provenance).not.toHaveProperty("exported_by_name");
  });
});

describe("the share log", () => {
  it("records a share and a revocation", async () => {
    const ped = makePedigree("Logged");
    await log_share_event({
      pedigree_id: ped.id,
      action: "shared",
      recipient_public_key: "recipient-key",
      encrypted_by_key: "sender-key",
    });
    await log_share_event({ pedigree_id: ped.id, action: "revoked", encrypted_by_key: "sender-key" });

    const rows = query(
      "SELECT action, recipient_public_key, encrypted_by_key FROM share_log WHERE pedigree_id = ? ORDER BY id",
      [ped.id],
    );
    expect(rows).toEqual([
      { action: "shared", recipient_public_key: "recipient-key", encrypted_by_key: "sender-key" },
      { action: "revoked", recipient_public_key: null, encrypted_by_key: "sender-key" },
    ]);
  });
});

describe("links that carry the whole pedigree, made by older versions", () => {
  async function selfContainedLink(title: string) {
    const ped = makePedigree(title);
    const json = share_pedigree({ pedigree_id: ped.id, ...sender });
    delete_pedigree({ id: ped.id });
    const key = generateSymmetricKey();
    const sealed = await encryptAesGcm(json, key);
    const token = bytesToBase64url(await compressString(JSON.stringify({ v: "symmetric-gcm", ...sealed })));
    return { token, key: bytesToBase64url(key) };
  }

  it("open on another device when the pedigree is after the # sign", async () => {
    const { token, key } = await selfContainedLink("Old web link");
    const link = { share_token: "Ab3dEf7h", fallback_token: `token=${token}&key=${key}` };

    const view = await decode_shared_pedigree(link);
    expect(view.decryptError).toBeUndefined();
    expect(view.title).toBe("Old web link");
    expect((await import_shared({ ...link, importer_key: "me" })).title).toBe("Old web link");
  });

  it("open when the pedigree is in the path", async () => {
    const { token, key } = await selfContainedLink("Old desktop link");
    const view = await decode_shared_pedigree({ share_token: token, fallback_token: `key=${key}` });
    expect(view.title).toBe("Old desktop link");
    expect(view.sender_name).toBe("Dr. Ada Example");
  });
});

describe("saving a shared pedigree", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the signature valid, so the saved copy can be shared again", async () => {
    const author = await generateEd25519Keypair();
    const canvas = canvasWith("Signed chart");
    const original = create_pedigree({
      title: "Signed",
      canvas_data: canvas,
      creator_key: author.publicKey,
      creator_signature: await signData(computeHash(canvas), author.privateKey),
    });
    const firstShare = share_pedigree({ pedigree_id: original.id, ...sender });
    delete_pedigree({ id: original.id });

    const saved = await import_pedigree_native({ path: firstShare, importer_key: "recipient-key" });
    expect(saved.creator_signature).not.toBeNull();
    const secondShare = share_pedigree({ pedigree_id: saved.id, ...sender });
    delete_pedigree({ id: saved.id });

    await expect(import_pedigree_native({ path: secondShare, importer_key: "third-key" })).resolves.toMatchObject({
      title: "Signed",
    });
  });
});
