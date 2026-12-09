/** Byte, base64 and gzip helpers that pack a share payload into a link and unpack it again. */

export function toBase64url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64urlToBase64(base64url: string): string {
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";
  return base64;
}

export async function compressString(str: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const stream = new CompressionStream("gzip");
  const writer = stream.writable.getWriter();
  writer.write(encoder.encode(str) as unknown as ArrayBufferView<ArrayBuffer>);
  writer.close();
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const totalLength = chunks.reduce((a, b) => a + b.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/** Largest unpacked size accepted for a shared link. Bigger output is refused so a small link cannot fill memory. */
const MAX_DECOMPRESSED_BYTES = 10 * 1024 * 1024;

export async function decompressBytes(bytes: Uint8Array): Promise<string> {
  const stream = new DecompressionStream("gzip");
  const writer = stream.writable.getWriter();
  // Errors from the input or from a cancelled read come out of the reader below, so the writer's result is not awaited.
  writer.write(bytes as unknown as ArrayBufferView<ArrayBuffer>).then(() => writer.close()).catch(() => {});
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let unpackedBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    unpackedBytes += value.length;
    if (unpackedBytes > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel();
      throw new Error(
        `The shared data is larger than ${MAX_DECOMPRESSED_BYTES / (1024 * 1024)} MB when unpacked, so it was not opened.`,
      );
    }
    chunks.push(value);
  }
  const totalLength = chunks.reduce((a, b) => a + b.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(result);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isGzipCompressed(data: Uint8Array): boolean {
  return data.length >= 2 && data[0] === 0x1f && data[1] === 0x8b;
}

/** Decodes a token that is stored in the link itself. Returns null when it is not valid. */
export async function decodeLocalToken(token: string): Promise<string | null> {
  try {
    const bytes = base64ToBytes(fromBase64urlToBase64(token));
    return isGzipCompressed(bytes) ? await decompressBytes(bytes) : new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}
