import { compressString, decode_shared_pedigree, import_shared } from "@workspace/browser-backend";
import {
  bytesToBase64url,
  encryptAesGcm,
  generateEd25519Keypair,
  generateSymmetricKey,
  sodiumSealBox,
} from "@workspace/crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

const keyStore = vi.hoisted(() => ({ privateKeys: [] as Array<{ profileId: string; privateKey: string }> }));

vi.mock("../../../../lib/browser-backend/src/crypto-store", async (original) => ({
  ...(await original<object>()),
  listProfilePrivateKeys: async () => keyStore.privateKeys,
}));

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";

function relayAnswers(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

async function relayReturns(payload: string) {
  relayAnswers(200, { ciphertext: bytesToBase64url(await compressString(payload)), encrypted_key: "" });
}

describe("opening a shared link that cannot be read", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    keyStore.privateKeys = [];
  });

  it("says the link has expired when the relay no longer has it", async () => {
    relayAnswers(404, { error: "Share token not found or expired" });
    const view = await decode_shared_pedigree({ share_token: TOKEN });
    expect(view.decryptError).toMatch(/expired or was revoked/);
    await expect(import_shared({ share_token: TOKEN })).rejects.toThrow(/expired or was revoked/);
  });

  it("says the relay cannot be reached when there is no connection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const view = await decode_shared_pedigree({ share_token: TOKEN });
    expect(view.decryptError).toMatch(/Check your connection/);
  });

  it("never shows an empty chart when the link is sealed for another person", async () => {
    const recipient = await generateEd25519Keypair();
    const visitor = await generateEd25519Keypair();
    keyStore.privateKeys = [{ profileId: "visitor", privateKey: visitor.privateKey }];
    await relayReturns(await sodiumSealBox("{}", recipient.publicKey));

    const view = await decode_shared_pedigree({ share_token: TOKEN });
    expect(view.encrypted).toBe(true);
    expect(view.decryptError).toMatch(/locked for another person, or part of it is missing/);
  });

  it("gives the same plain message when the key in the link is wrong", async () => {
    const { ciphertext, nonce } = await encryptAesGcm("{}", generateSymmetricKey());
    await relayReturns(JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext }));

    const view = await decode_shared_pedigree({
      share_token: TOKEN,
      fallback_token: `key=${bytesToBase64url(generateSymmetricKey())}`,
    });
    expect(view.decryptError).toMatch(/locked for another person, or part of it is missing/);
  });
});
