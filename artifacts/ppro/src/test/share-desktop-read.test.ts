import { compressString, readSharedPedigree, viewSharedPedigree, type ShareAccess } from "@workspace/browser-backend";
import { bytesToBase64url, generateEd25519Keypair, sodiumSealBox } from "@workspace/crypto";
import { describe, expect, it, vi } from "vitest";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";
const PPRO = JSON.stringify({
  format_version: "1.0",
  export_type: "pedigree",
  pedigree: { title: "Sealed chart", canvas_data: { nodes: [] }, notes: null },
  provenance: { exported_at: "2026-01-01T00:00:00Z" },
});

// The desktop app uses this code with Rust behind `receive` and the OS keychain behind `privateKeys`.
async function desktopWith(privateKey: string, recipientKey: string): Promise<ShareAccess> {
  const ciphertext = bytesToBase64url(await compressString(await sodiumSealBox(PPRO, recipientKey)));
  return { receive: async () => ({ ciphertext }), privateKeys: async () => [{ privateKey }] };
}

describe("opening a link in the desktop app", () => {
  it("opens a link locked to a key from the keychain", async () => {
    const me = await generateEd25519Keypair();
    const access = await desktopWith(me.privateKey, me.publicKey);
    expect(await readSharedPedigree({ token: TOKEN }, access)).toBe(PPRO);
    const view = await viewSharedPedigree({ token: TOKEN }, access);
    expect(view.title).toBe("Sealed chart");
    expect(view.sender_name).toBeUndefined();
  });

  it("says so when the link is locked to someone else", async () => {
    const [me, other] = [await generateEd25519Keypair(), await generateEd25519Keypair()];
    const view = await viewSharedPedigree({ token: TOKEN }, await desktopWith(me.privateKey, other.publicKey));
    expect(view).toMatchObject({ encrypted: true, canvas_data: null });
  });

  it("explains the messages that Rust sends as text", async () => {
    const view = (message: string) =>
      viewSharedPedigree(
        { token: TOKEN },
        { receive: vi.fn().mockRejectedValue(message), privateKeys: async () => [] },
      );
    expect((await view("Share token expired or not found")).decryptError).toMatch(/expired or was revoked/);
    expect((await view("Unable to connect to sharing relay service.")).decryptError).toMatch(/Check your connection/);
  });
});
