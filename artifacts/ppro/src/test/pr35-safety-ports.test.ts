import { describe, expect, it, beforeEach } from "vitest";
import {
  clearKeyStoreForTesting,
  compressString,
  decompressBytes,
  getOrCreateDbKey,
  MAX_SHARE_INFLATED_BYTES,
} from "@workspace/browser-backend";

describe("PR #35 ported data-safety & share decompression guards", () => {
  beforeEach(async () => {
    await clearKeyStoreForTesting();
  });

  it("caps inflated share payload size to prevent gzip memory exhaustion", async () => {
    const smallPayload = JSON.stringify({ ok: true, pedigree: "clinical-sample" });
    const compressedSmall = await compressString(smallPayload);
    await expect(decompressBytes(compressedSmall)).resolves.toBe(smallPayload);

    // Highly compressible payload exceeding a custom tight cap verifies streaming enforcement
    const oversized = "A".repeat(256 * 1024);
    const compressedOversized = await compressString(oversized);
    expect(compressedOversized.byteLength).toBeLessThan(2048);
    await expect(decompressBytes(compressedOversized, 64 * 1024)).rejects.toThrow(/maximum allowed size/i);
    expect(MAX_SHARE_INFLATED_BYTES).toBe(10 * 1024 * 1024);
  });

  it("refuses to mint a new database key when allowCreate is false and key is missing", async () => {
    await expect(getOrCreateDbKey(undefined, { allowCreate: false })).rejects.toThrow(
      /encryption key is missing while encrypted data exists/i,
    );
  });

  it("creates and reuses a valid database key when allowCreate is true", async () => {
    const first = await getOrCreateDbKey(undefined, { allowCreate: true });
    const second = await getOrCreateDbKey(undefined, { allowCreate: false });
    expect(first.type).toBe("secret");
    expect(second.type).toBe("secret");
  });
});
