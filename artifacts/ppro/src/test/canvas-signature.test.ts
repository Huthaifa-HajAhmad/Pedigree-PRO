import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initDb,
  sign_canvas_hash,
  storeProfilePrivateKey,
} from "@workspace/browser-backend";
import { computeHash, generateEd25519Keypair, verifySignature } from "@workspace/crypto";

/**
 * Cross-build fixture. The browser build signs a canvas hash with a throwaway key and
 * stores the result here. The desktop build checks its own signature against it
 * (src-tauri/src/signatures.rs). Run once with WRITE_CANVAS_SIGNATURE_FIXTURE=1 to
 * regenerate the committed file.
 */
const FIXTURE_PATH = resolve(__dirname, "fixtures/canvas-signatures.json");
const CANVAS = JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 10, y: 10 }], edges: [] });
const CANVAS_HASH = computeHash(CANVAS);
const FIXTURE_PROFILE = "fixture-signer";

interface CanvasSignatureFixture {
  privateKey: string;
  publicKey: string;
  canvasHash: string;
  signature: string;
}

describe("sign_canvas_hash (browser build)", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("writes the committed fixture when WRITE_CANVAS_SIGNATURE_FIXTURE is set", async () => {
    if (!process.env.WRITE_CANVAS_SIGNATURE_FIXTURE) return;
    const signer = await generateEd25519Keypair();
    await storeProfilePrivateKey(FIXTURE_PROFILE, signer.privateKey);
    const signed = await sign_canvas_hash({ profile_id: FIXTURE_PROFILE, canvas_hash: CANVAS_HASH });
    const fixture: CanvasSignatureFixture = {
      privateKey: signer.privateKey,
      publicKey: signed!.public_key,
      canvasHash: CANVAS_HASH,
      signature: signed!.signature,
    };
    writeFileSync(FIXTURE_PATH, `${JSON.stringify(fixture, null, 2)}\n`);
  });

  it("returns null for a profile that has no key", async () => {
    expect(await sign_canvas_hash({ profile_id: "no-such-profile", canvas_hash: CANVAS_HASH })).toBeNull();
  });

  it("signs with the stored key, reports the matching public key and returns nothing else", async () => {
    const signer = await generateEd25519Keypair();
    await storeProfilePrivateKey("signing-profile", signer.privateKey);

    const signed = await sign_canvas_hash({ profile_id: "signing-profile", canvas_hash: CANVAS_HASH });

    expect(signed).not.toBeNull();
    expect(signed!.public_key).toBe(signer.publicKey);
    expect(Object.keys(signed!).sort()).toEqual(["public_key", "signature"]);
    expect(await verifySignature(CANVAS_HASH, signed!.signature, signer.publicKey)).toBe(true);
  });

  it("makes the same signature bytes as the committed fixture", async () => {
    const fixture = JSON.parse(readFileSync(FIXTURE_PATH, "utf8")) as CanvasSignatureFixture;
    await storeProfilePrivateKey(`${FIXTURE_PROFILE}-replay`, fixture.privateKey);

    const signed = await sign_canvas_hash({ profile_id: `${FIXTURE_PROFILE}-replay`, canvas_hash: fixture.canvasHash });

    expect(signed).toEqual({ public_key: fixture.publicKey, signature: fixture.signature });
  });

  it("refuses to sign anything that is not a canvas hash", async () => {
    await storeProfilePrivateKey("strict-signer", (await generateEd25519Keypair()).privateKey);

    for (const notAHash of ["", "hello", CANVAS_HASH.toUpperCase(), CANVAS_HASH.slice(0, 63)]) {
      await expect(sign_canvas_hash({ profile_id: "strict-signer", canvas_hash: notAHash })).rejects.toThrow(/canvas_hash/);
    }
  });
});
