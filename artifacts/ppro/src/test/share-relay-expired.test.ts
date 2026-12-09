import { afterEach, describe, expect, it, vi } from "vitest";
import { bytesToBase64, compressString, toBase64url } from "../../../../lib/browser-backend/src/commands/sharing/encoding";
import { decode_shared_pedigree } from "../../../../lib/browser-backend/src/commands/sharing/decode-shared";
import { import_shared } from "../../../../lib/browser-backend/src/commands/sharing/import-shared";
import { encryptAesGcm, generateSymmetricKey } from "../../../../lib/crypto/src/index";

/** A token shaped like a relay token (9 to 40 letters and digits). */
const RELAY_TOKEN = "RelayTok1234567890";
const EXPIRED_VIEW_MESSAGE = "This share link has expired or was not found. Ask the sender for a new link.";
const CONSUMED_VIEW_MESSAGE = "This share link has already been opened and can't be used again. Ask the sender for a new link.";
const UNREACHABLE_MESSAGE = "Couldn't reach the sharing service. Check your connection and try again.";
const DAMAGED_MESSAGE = "This share link is damaged or incomplete. Ask the sender for a new link.";

/** Makes every relay request answer with `status` and a raw `text` body, which may not be JSON. */
function relayAnswersText(status: number, text: string): void {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(text, { status })));
}

/** Packs text the way the relay and share links do: gzip, then base64url. */
async function packedPayload(text: string): Promise<string> {
  return toBase64url(bytesToBase64(await compressString(text)));
}

/** A link token that holds `text` directly, as an offline share link does. Short, so it is not a relay token. */
function offlineToken(text: string): string {
  return toBase64url(bytesToBase64(new TextEncoder().encode(text)));
}

/** Makes every relay request answer with `status` and a JSON `body`. */
function relayAnswers(status: number, body: unknown): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })),
  );
}

/** Makes every relay request fail before any reply arrives, such as when offline. */
function relayCannotBeReached(error: Error): void {
  vi.stubGlobal("fetch", vi.fn(async () => { throw error; }));
}

/** A relay reply with a real payload, encrypted with a key this test does not hold. */
async function relayHoldsEncryptedPayload(): Promise<void> {
  const { ciphertext, nonce } = await encryptAesGcm('{"format_version":"1.0"}', generateSymmetricKey());
  const compressed = await compressString(JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext }));
  relayAnswers(200, { ciphertext: toBase64url(bytesToBase64(compressed)), encrypted_key: "" });
}

describe("relay share links the relay no longer holds", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the expired message in the share view, not the wrong-key message", async () => {
    relayAnswers(404, { error: "not found" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(EXPIRED_VIEW_MESSAGE);
    expect(view.encrypted).toBe(false);
  });

  it("refuses to import with the relay's expired reason", async () => {
    relayAnswers(404, { error: "not found" });

    await expect(import_shared({ share_token: RELAY_TOKEN })).rejects.toThrow("Share token expired or not found");
  });

  it("shows the already-opened message when the relay says the share was used up (410)", async () => {
    relayAnswers(410, { error: "gone" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(CONSUMED_VIEW_MESSAGE);
    expect(view.encrypted).toBe(false);
  });

  it("refuses to import a share that was already used up, with the relay's reason", async () => {
    relayAnswers(410, { error: "gone" });

    await expect(import_shared({ share_token: RELAY_TOKEN })).rejects.toThrow("Share token already consumed");
  });

  it("keeps the wrong-key message when the relay holds a payload this key cannot open", async () => {
    await relayHoldsEncryptedPayload();

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toMatch(/key is wrong or missing/);
  });
});

describe("relay share links when the sharing service cannot be reached", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the unreachable message when the relay answers with a server error", async () => {
    relayAnswers(503, { error: "unavailable" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(UNREACHABLE_MESSAGE);
    expect(view.decryptError).not.toMatch(/key is wrong or missing/);
  });

  it("shows the unreachable message when the relay is busy (too many requests)", async () => {
    relayAnswers(429, { error: "rate limited" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(UNREACHABLE_MESSAGE);
  });

  it("shows the unreachable message when the connection fails (offline)", async () => {
    relayCannotBeReached(new TypeError("Failed to fetch"));

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(UNREACHABLE_MESSAGE);
  });

  it("shows the unreachable message when the relay request times out", async () => {
    relayCannotBeReached(Object.assign(new Error("The operation was aborted."), { name: "AbortError" }));

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(UNREACHABLE_MESSAGE);
  });

  it("refuses to import with the unreachable message", async () => {
    relayCannotBeReached(new TypeError("Failed to fetch"));

    await expect(import_shared({ share_token: RELAY_TOKEN })).rejects.toThrow(UNREACHABLE_MESSAGE);
  });
});

describe("share links whose payload is damaged or incomplete", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the damaged message when the relay reply is not JSON", async () => {
    relayAnswersText(200, "<html>proxy error</html>");

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
    expect(view.encrypted).toBe(false);
  });

  it("shows the damaged message when the relay reply has no ciphertext", async () => {
    relayAnswers(200, { encrypted_key: "" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
  });

  it("shows the damaged message when the relay ciphertext is not base64", async () => {
    relayAnswers(200, { ciphertext: "not*base64*", encrypted_key: "" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
  });

  it("shows the damaged message when the relay payload is not a share", async () => {
    relayAnswers(200, { ciphertext: await packedPayload("this is not json"), encrypted_key: "" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
  });

  it("shows the damaged message when a symmetric envelope has a nonce that is not base64", async () => {
    const payload = JSON.stringify({ v: "symmetric-gcm", nonce: "***", ciphertext: "AAAA" });
    relayAnswers(200, { ciphertext: await packedPayload(payload), encrypted_key: "" });

    const view = await decode_shared_pedigree({ share_token: RELAY_TOKEN });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
  });

  it("shows the damaged message for an offline link whose JSON is cut short", async () => {
    const view = await decode_shared_pedigree({ share_token: offlineToken('{"v":') });

    expect(view.decryptError).toBe(DAMAGED_MESSAGE);
    expect(view.encrypted).toBe(false);
  });

  it("refuses to import a relay link with a damaged reply, using the damaged message", async () => {
    relayAnswersText(200, "not json at all");

    await expect(import_shared({ share_token: RELAY_TOKEN })).rejects.toThrow(DAMAGED_MESSAGE);
  });

  it("refuses to import an offline link whose JSON is cut short, using the damaged message", async () => {
    await expect(import_shared({ share_token: offlineToken('{"v":') })).rejects.toThrow(DAMAGED_MESSAGE);
  });
});
