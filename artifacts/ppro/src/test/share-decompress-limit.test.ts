import { describe, it, expect } from "vitest";
import { gzipSync } from "node:zlib";
import { compressString, decompressBytes } from "../../../../lib/browser-backend/src/commands/sharing/encoding";

/** The unpacked size limit for shared links, in bytes. Kept in step with MAX_DECOMPRESSED_BYTES in encoding.ts. */
const LIMIT_BYTES = 10 * 1024 * 1024;

describe("unpacking a shared link", () => {
  it("returns the original text for a normal link", async () => {
    const packed = await compressString("shared pedigree text");

    expect(await decompressBytes(packed)).toBe("shared pedigree text");
  });

  it("accepts a payload that unpacks to exactly the limit", async () => {
    const packed = new Uint8Array(gzipSync(Buffer.alloc(LIMIT_BYTES)));

    expect((await decompressBytes(packed)).length).toBe(LIMIT_BYTES);
  });

  it("refuses a payload that unpacks to more than the limit", async () => {
    const bomb = new Uint8Array(gzipSync(Buffer.alloc(LIMIT_BYTES + 1)));

    await expect(decompressBytes(bomb)).rejects.toThrow(/larger than 10 MB/);
  });
});
